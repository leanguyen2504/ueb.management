-- Tin nhắn nội bộ (/tin-nhan và khung chat góc phải): ai có tài khoản đang hoạt động cũng nhắn được
-- cho nhau, 1-1 hoặc theo nhóm, có gửi tệp.
--   * Tệp gửi trong chat: bucket riêng tư chat-files, đường dẫn <thread_id>/<người gửi>/<uuid>/<tên>.
--   * Khung nhận tài liệu: người nhận chọn sẵn một không gian rồi gửi khung vào hội thoại; người kia thả
--     tệp là tệp vào thẳng mục Tài liệu của không gian đó (không cần là thành viên), rồi khung khóa lại.
-- Chỉ người trong hội thoại đọc được tin và tệp, quản trị cũng không.

create table public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'direct' check (kind in ('direct', 'group')),
  title text check (title is null or char_length(title) between 1 and 80),
  direct_key text unique, -- "<mã nhỏ>:<mã lớn>" của hai người trong hội thoại 1-1
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.chat_members (
  thread_id uuid not null references public.chat_threads (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  cleared_at timestamptz, -- "Xóa hội thoại" chỉ ẩn các tin trước mốc này với người bấm
  primary key (thread_id, user_id)
);
create index chat_members_user_idx on public.chat_members (user_id);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text check (char_length(btrim(body)) between 1 and 4000),
  file_path text unique check (char_length(file_path) <= 400 and file_path like thread_id::text || '/' || sender_id::text || '/%' and position('..' in file_path) = 0),
  file_name text check (char_length(file_name) between 1 and 255),
  file_size bigint check (file_size between 0 and 52428800),
  -- Khung nhận tài liệu: mo = đang chờ tệp, xong = đã nhận và khóa.
  req_status text check (req_status in ('mo', 'xong')),
  req_group uuid references public.groups (id) on delete set null,
  req_dest text check (char_length(req_dest) <= 500),
  req_files jsonb check (jsonb_typeof(req_files) = 'array'), -- tên các tệp đã nhận
  req_by uuid references public.profiles (id) on delete set null,
  req_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  recalled_at timestamptz,
  check ((file_path is null) = (file_name is null)),
  check (recalled_at is not null or body is not null or file_path is not null or req_status is not null)
);
create index chat_messages_thread_idx on public.chat_messages (thread_id, created_at desc);

-- 1. Quyền ---------------------------------------------------------------------------
create or replace function private.is_chat_member(p_thread uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_active_user()
     and exists (select 1 from public.chat_members m where m.thread_id = p_thread and m.user_id = auth.uid());
$$;
revoke all on function private.is_chat_member(uuid) from public, anon;
grant execute on function private.is_chat_member(uuid) to authenticated;

alter table public.chat_threads enable row level security;
alter table public.chat_members enable row level security;
alter table public.chat_messages enable row level security;
revoke all on public.chat_threads, public.chat_members, public.chat_messages from public, anon, authenticated;
grant select on public.chat_threads, public.chat_members, public.chat_messages to authenticated;
grant insert (thread_id, body, file_path, file_name, file_size) on public.chat_messages to authenticated;

create policy chat_threads_read on public.chat_threads for select to authenticated using (private.is_chat_member(id));
create policy chat_members_read on public.chat_members for select to authenticated using (private.is_chat_member(thread_id));
create policy chat_messages_read on public.chat_messages for select to authenticated
  using ((select private.is_active_user()) and exists (select 1 from public.chat_members m
    where m.thread_id = chat_messages.thread_id and m.user_id = (select auth.uid())
      and (m.cleared_at is null or chat_messages.created_at > m.cleared_at)));
create policy chat_messages_send on public.chat_messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and private.is_chat_member(thread_id));

-- Người gửi coi như đã đọc tới tin của mình.
create or replace function private.chat_after_message()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.chat_members set last_read_at = greatest(last_read_at, new.created_at)
   where thread_id = new.thread_id and user_id = new.sender_id;
  return null;
end $$;
revoke all on function private.chat_after_message() from public, anon, authenticated;
create trigger chat_after_message after insert on public.chat_messages
  for each row execute function private.chat_after_message();

-- 2. Hội thoại -------------------------------------------------------------------------
create or replace function public.chat_open_direct(p_user uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  k text := least(me::text, p_user::text) || ':' || greatest(me::text, p_user::text);
  t uuid;
begin
  if not private.is_active_user() then raise exception 'Cần đăng nhập.' using errcode = '42501'; end if;
  if p_user is null or p_user = me then raise exception 'Chọn một người khác để nhắn.' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_user and p.is_active) then
    raise exception 'Người này không còn dùng hệ thống.' using errcode = '22023';
  end if;
  insert into public.chat_threads (kind, direct_key, created_by) values ('direct', k, me) on conflict (direct_key) do nothing;
  select id into t from public.chat_threads where direct_key = k;
  insert into public.chat_members (thread_id, user_id) values (t, me), (t, p_user) on conflict do nothing;
  return t;
end $$;

create or replace function public.chat_create_group(p_title text, p_users uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  t uuid;
  ds uuid[];
begin
  if not private.is_active_user() then raise exception 'Cần đăng nhập.' using errcode = '42501'; end if;
  if btrim(coalesce(p_title, '')) = '' then raise exception 'Đặt tên nhóm chat.' using errcode = '22023'; end if;
  select array_agg(p.id) into ds from public.profiles p where p.id = any (p_users) and p.id <> me and p.is_active;
  if coalesce(cardinality(ds), 0) not between 2 and 50 then
    raise exception 'Nhóm chat cần từ 2 đến 50 người ngoài bạn.' using errcode = '22023';
  end if;
  insert into public.chat_threads (kind, title, created_by) values ('group', left(btrim(p_title), 80), me) returning id into t;
  insert into public.chat_members (thread_id, user_id) select t, u from unnest(ds || me) u;
  return t;
end $$;

create or replace function public.chat_inbox()
returns table (thread_id uuid, kind text, title text, other_id uuid, other_name text, other_avatar text, members int,
  last_text text, last_sender uuid, last_at timestamptz, unread int)
language sql stable security definer set search_path = '' as $$
  select t.id, t.kind, t.title, op.id, coalesce(nullif(op.full_name, ''), op.email), op.avatar_path,
    (select count(*)::int from public.chat_members x where x.thread_id = t.id),
    case when lm.recalled_at is not null then 'Tin nhắn đã thu hồi'
      when lm.req_status = 'xong' then 'Đã nhận tài liệu vào ' || lm.req_dest
      when lm.req_status = 'mo' then 'Khung nhận tài liệu: ' || lm.req_dest
      when lm.file_name is not null then 'Tệp: ' || lm.file_name
      else left(lm.body, 200) end,
    lm.sender_id, coalesce(lm.created_at, t.created_at),
    (select count(*)::int from public.chat_messages c where c.thread_id = t.id and c.created_at > mm.last_read_at
      and c.sender_id <> mm.user_id and c.recalled_at is null)
  from public.chat_members mm
  join public.chat_threads t on t.id = mm.thread_id
  left join lateral (select p.* from public.chat_members x join public.profiles p on p.id = x.user_id
    where x.thread_id = t.id and x.user_id <> mm.user_id and t.kind = 'direct' limit 1) op on true
  left join lateral (select c.* from public.chat_messages c where c.thread_id = t.id
    and (mm.cleared_at is null or c.created_at > mm.cleared_at) order by c.created_at desc limit 1) lm on true
  where mm.user_id = auth.uid() and private.is_active_user()
    -- Hội thoại 1-1 chưa có tin (vừa mở, hoặc đã xóa) thì không hiện.
    and (lm.id is not null or (t.kind = 'group' and mm.cleared_at is null))
  order by coalesce(lm.created_at, t.created_at) desc;
$$;

create or replace function public.chat_unread_total()
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.chat_members mm
  join public.chat_messages c on c.thread_id = mm.thread_id and c.created_at > mm.last_read_at
   and c.sender_id <> mm.user_id and c.recalled_at is null
  where mm.user_id = auth.uid() and private.is_active_user();
$$;

create or replace function public.chat_mark_read(p_thread uuid)
returns void language sql security definer set search_path = '' as $$
  update public.chat_members m set last_read_at = greatest(m.last_read_at,
    (select max(c.created_at) from public.chat_messages c where c.thread_id = p_thread))
  where m.thread_id = p_thread and m.user_id = auth.uid();
$$;

create or replace function public.chat_clear(p_thread uuid)
returns void language sql security definer set search_path = '' as $$
  update public.chat_members set cleared_at = clock_timestamp(), last_read_at = clock_timestamp()
  where thread_id = p_thread and user_id = auth.uid();
$$;

create or replace function public.chat_leave(p_thread uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.chat_threads where id = p_thread and kind = 'group') then
    raise exception 'Chỉ rời được nhóm chat.' using errcode = '22023';
  end if;
  delete from public.chat_members where thread_id = p_thread and user_id = auth.uid();
end $$;

-- Thu hồi tin của mình: xóa nội dung, chỉ để lại dòng "đã thu hồi". Khung nhận tài liệu đang mở thì đóng luôn.
-- Trả về đường dẫn tệp cũ để trình duyệt xóa tệp trong kho.
create or replace function public.chat_recall(p_message uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare m public.chat_messages;
begin
  select * into m from public.chat_messages where id = p_message and sender_id = auth.uid() and recalled_at is null for update;
  if not found or not private.is_active_user() then
    raise exception 'Chỉ thu hồi được tin của chính bạn.' using errcode = '42501';
  end if;
  if m.req_status = 'xong' then
    raise exception 'Tài liệu đã được nhận, không thu hồi khung này được nữa.' using errcode = '22023';
  end if;
  update public.chat_messages set recalled_at = now(), body = null, file_path = null, file_name = null, file_size = null,
    req_status = null, req_group = null, req_dest = null where id = p_message;
  return m.file_path;
end $$;

-- 3. Không gian lưu được tài liệu, và khung nhận tài liệu ------------------------------------
create or replace function private.group_path(p_group uuid)
returns text language sql stable security definer set search_path = '' as $$
  with recursive up as (
    select g.id, g.parent_id, g.name, 0 as d from public.groups g where g.id = p_group
    union all
    select p.id, p.parent_id, p.name, up.d + 1 from public.groups p join up on p.id = up.parent_id where up.d < 10
  )
  select string_agg(name, ' › ' order by d desc) from up;
$$;
revoke all on function private.group_path(uuid) from public, anon, authenticated;

create or replace function public.chat_spaces()
returns table (id uuid, name text, path text)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name, private.group_path(g.id) from public.groups g
  where g.archived_at is null and g.id = any ((select private.group_ids_with_perm('upload'))::uuid[])
  order by 3;
$$;

create or replace function public.chat_request_files(p_thread uuid, p_group uuid, p_note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare mid uuid;
begin
  if not private.is_chat_member(p_thread) then raise exception 'Bạn không ở trong hội thoại này.' using errcode = '42501'; end if;
  if not private.has_group_perm(p_group, 'upload') or exists (select 1 from public.groups where id = p_group and archived_at is not null) then
    raise exception 'Bạn chưa có quyền "Tải/gắn tài liệu" ở không gian này.' using errcode = '42501';
  end if;
  insert into public.chat_messages (thread_id, sender_id, body, req_status, req_group, req_dest)
  -- Người gửi tệp chỉ thấy tên không gian nhận, không thấy các không gian cấp trên.
  select p_thread, auth.uid(), nullif(btrim(p_note), ''), 'mo', g.id, left(g.name, 500) from public.groups g where g.id = p_group
  returning id into mid;
  return mid;
end $$;

-- Tệp thả vào khung được ghi thẳng vào kho của không gian: <group_id>/<mã khung>/<uuid>/<tên>.
create or replace function private.chat_can_drop(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.chat_messages m
    where m.id::text = split_part(p_name, '/', 2) and m.req_group::text = split_part(p_name, '/', 1)
      and m.req_status = 'mo' and m.recalled_at is null and m.sender_id <> auth.uid() and private.is_chat_member(m.thread_id));
$$;
revoke all on function private.chat_can_drop(text) from public, anon;
grant execute on function private.chat_can_drop(text) to authenticated;

-- Ghi các tệp vừa thả vào mục Tài liệu của không gian rồi khóa khung. Tài liệu đứng tên người nhận
-- (người đã chọn chỗ lưu) để họ sửa tên, gỡ được; quyền của người nhận được kiểm tra lại ngay lúc này.
create or replace function public.chat_drop_files(p_message uuid, p_files jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  truoc text := coalesce(current_setting('request.jwt.claim.sub', true), '');
  m public.chat_messages;
  f jsonb;
  co boolean;
begin
  select * into m from public.chat_messages where id = p_message for update;
  if not found or not private.is_chat_member(m.thread_id) then raise exception 'Không tìm thấy khung nhận tài liệu.' using errcode = 'P0002'; end if;
  if m.recalled_at is not null or m.req_status is distinct from 'mo' then
    raise exception 'Khung nhận tài liệu này đã khóa.' using errcode = '42501';
  end if;
  if m.sender_id = me then raise exception 'Khung này để người khác gửi tài liệu cho bạn.' using errcode = '42501'; end if;
  if jsonb_typeof(p_files) is distinct from 'array' or jsonb_array_length(p_files) not between 1 and 20 then
    raise exception 'Mỗi khung nhận từ 1 đến 20 tệp.' using errcode = '22023';
  end if;
  for f in select * from jsonb_array_elements(p_files) loop
    if coalesce(f ->> 'path', '') not like m.req_group::text || '/' || m.id::text || '/%' or f ->> 'path' like '%..%'
       or coalesce(btrim(f ->> 'name'), '') = '' then
      raise exception 'Tệp không hợp lệ.' using errcode = '22023';
    end if;
    if to_regclass('storage.objects') is not null then
      execute 'select exists (select 1 from storage.objects where bucket_id = ''group-files'' and name = $1)' into co using f ->> 'path';
      if not co then raise exception 'Tệp chưa tải lên xong.' using errcode = '22023'; end if;
    end if;
  end loop;

  -- Ghi như người nhận tự thêm; auth.uid() trở lại như cũ ngay sau đó.
  perform set_config('request.jwt.claim.sub', m.sender_id::text, true);
  if not private.has_group_perm(m.req_group, 'upload') or exists (select 1 from public.groups where id = m.req_group and archived_at is not null) then
    raise exception 'Người nhận không còn quyền thêm tài liệu vào không gian này.' using errcode = '42501';
  end if;
  insert into public.group_files (group_id, label, file_path, file_name, file_size)
  select m.req_group, nullif(left(regexp_replace(x ->> 'name', '\.[A-Za-z0-9]{1,6}$', ''), 200), ''), x ->> 'path',
    left(x ->> 'name', 255), (x ->> 'size')::bigint from jsonb_array_elements(p_files) x;
  perform set_config('request.jwt.claim.sub', truoc, true);

  update public.chat_messages set req_status = 'xong', req_by = me, req_at = now(),
    req_files = (select jsonb_agg(left(x ->> 'name', 255)) from jsonb_array_elements(p_files) x) where id = m.id;
  perform private.notify(m.sender_id, 'chat',
    (select coalesce(nullif(p.full_name, ''), p.email) from public.profiles p where p.id = me) || ' đã gửi tài liệu vào ' || m.req_dest,
    left((select string_agg(x ->> 'name', ', ') from jsonb_array_elements(p_files) x), 300),
    '/nhom/' || m.req_group || '?tab=tai-lieu');
end $$;

revoke all on function public.chat_open_direct(uuid), public.chat_create_group(text, uuid[]), public.chat_inbox(), public.chat_unread_total(),
  public.chat_mark_read(uuid), public.chat_clear(uuid), public.chat_leave(uuid), public.chat_recall(uuid), public.chat_spaces(),
  public.chat_request_files(uuid, uuid, text), public.chat_drop_files(uuid, jsonb) from public, anon;
grant execute on function public.chat_open_direct(uuid), public.chat_create_group(text, uuid[]), public.chat_inbox(), public.chat_unread_total(),
  public.chat_mark_read(uuid), public.chat_clear(uuid), public.chat_leave(uuid), public.chat_recall(uuid), public.chat_spaces(),
  public.chat_request_files(uuid, uuid, text), public.chat_drop_files(uuid, jsonb) to authenticated;

-- 4. Kho tệp và tin đến tức thì (chỉ có trên Supabase thật) -----------------------------------
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    -- Cùng loại tệp và dung lượng với group-files, để tệp nào gửi được thì lưu vào không gian được.
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    select 'chat-files', 'chat-files', false, b.file_size_limit, b.allowed_mime_types from storage.buckets b where b.id = 'group-files'
    on conflict (id) do nothing;

    execute $p$create policy chat_files_read on storage.objects for select to authenticated
      using (bucket_id = 'chat-files' and (split_part(name, '/', 2) = (select auth.uid())::text
        or exists (select 1 from public.chat_messages m where m.file_path = name)))$p$;
    execute $p$create policy chat_files_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'chat-files' and split_part(name, '/', 2) = (select auth.uid())::text
        and private.is_chat_member(private.storage_first_uuid(name)))$p$;
    execute $p$create policy chat_files_delete on storage.objects for delete to authenticated
      using (bucket_id = 'chat-files' and split_part(name, '/', 2) = (select auth.uid())::text
        and not exists (select 1 from public.chat_messages m where m.file_path = name))$p$;
    execute $p$create policy group_files_chat_drop on storage.objects for insert to authenticated
      with check (bucket_id = 'group-files' and private.chat_can_drop(name))$p$;
  end if;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end;
$$;

notify pgrst, 'reload schema';

-- Gỡ bỏ (khi cần quay lại): drop các policy chat_files_*, group_files_chat_drop trên storage.objects; drop các hàm
-- public.chat_*, private.chat_*, private.is_chat_member, private.group_path; drop table chat_messages, chat_members, chat_threads.
