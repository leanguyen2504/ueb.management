-- Công cụ nghiên cứu và hồ sơ cho người chỉ dùng web UEB (không dùng Common Workspace).
--  * Chủ Common Workspace: dữ liệu chính nằm bên Common Workspace (schema cw), web UEB đọc, ghi thẳng vào đó.
--  * Mọi người khác: lưu ở các bảng public dưới đây.
-- CSDL kiểm thử không có đủ schema cw nên mọi chỗ đụng tới cw đều kiểm tra trước.

-- Tài khoản giữ hồ sơ chính bên Common Workspace; null nếu người này không phải chủ Common Workspace.
-- Một người có thể có nhiều email liên kết: lấy hồ sơ có nội dung.
create or replace function private.cw_main(p_user uuid)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare people uuid[];
begin
  if p_user is null or to_regclass('cw.workspace_members') is null then return null; end if;
  people := cw_private.person_user_ids(p_user);
  if not exists (select 1 from cw.workspace_members m where m.user_id = any (people) and m.role::text = 'owner') then return null; end if;
  return (select p.user_id from cw.member_profiles p where p.user_id = any (people)
           order by p.cv <> '{}'::jsonb desc, p.created_at limit 1);
end $$;
revoke all on function private.cw_main(uuid) from public, anon, authenticated;

create or replace function public.cw_la_chinh()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.cw_main(auth.uid()) is not null;
$$;
revoke all on function public.cw_la_chinh() from public, anon;
grant execute on function public.cw_la_chinh() to authenticated;

-- ---------------------------------------------------------------------------
-- Công trình nghiên cứu: cùng tên cột với cw.research_items, cw.research_sections để dùng chung mã.
-- Chỉ chủ công trình đọc, ghi được (quản trị cũng không). Không cấp quyền xóa.
-- ---------------------------------------------------------------------------
create table public.research_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  code text check (length(code) <= 40),
  title text not null check (length(btrim(title)) between 2 and 300),
  format text not null check (length(format) <= 40),
  status text not null default 'idea' check (status in ('idea', 'design', 'data', 'analysis', 'writing', 'submitted', 'revision', 'accepted', 'published', 'paused')),
  deadline date,
  target_venue text check (length(target_venue) <= 300),
  targets jsonb not null default '[]' check (jsonb_typeof(targets) = 'array' and pg_column_size(targets) <= 65536),
  research_question text check (length(research_question) <= 4000),
  notes text check (length(notes) <= 8000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index research_items_owner_idx on public.research_items (owner_id, updated_at desc);
create table public.research_sections (
  id uuid primary key default gen_random_uuid(),
  research_id uuid not null references public.research_items (id) on delete cascade,
  position int not null default 0,
  key text not null check (length(key) <= 60),
  title text not null check (length(title) <= 300),
  guide text check (length(guide) <= 4000),
  checklist jsonb not null default '[]' check (jsonb_typeof(checklist) = 'array' and pg_column_size(checklist) <= 65536),
  content text not null default '' check (length(content) <= 400000),
  status text not null default 'todo' check (status in ('todo', 'draft', 'done')),
  word_target int,
  created_by uuid default auth.uid(),
  updated_at timestamptz not null default now()
);
create index research_sections_item_idx on public.research_sections (research_id, position);

create or replace function private.research_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger research_items_touch before update on public.research_items for each row execute function private.research_touch();
create trigger research_sections_touch before update on public.research_sections for each row execute function private.research_touch();

alter table public.research_items enable row level security;
alter table public.research_sections enable row level security;
revoke all on public.research_items, public.research_sections from public, anon, authenticated;
grant select, insert on public.research_items, public.research_sections to authenticated;
grant update (title, status, deadline, target_venue, targets, research_question, notes) on public.research_items to authenticated;
grant update (content, status, checklist) on public.research_sections to authenticated;
create policy research_items_read on public.research_items for select to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_active_user()));
-- Chủ Common Workspace không lưu công trình ở đây, để dữ liệu chỉ có một nơi.
create policy research_items_add on public.research_items for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.is_active_user()) and not (select public.cw_la_chinh()));
create policy research_items_edit on public.research_items for update to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_active_user())) with check (owner_id = (select auth.uid()));
create policy research_sections_read on public.research_sections for select to authenticated
  using (exists (select 1 from public.research_items i where i.id = research_id));
create policy research_sections_add on public.research_sections for insert to authenticated
  with check (created_by = (select auth.uid()) and exists (select 1 from public.research_items i where i.id = research_id));
create policy research_sections_edit on public.research_sections for update to authenticated
  using (exists (select 1 from public.research_items i where i.id = research_id));

-- ---------------------------------------------------------------------------
-- Hồ sơ nghề nghiệp (kinh nghiệm, học vấn, chứng chỉ…): cùng cấu trúc jsonb với cw.member_profiles.cv.
-- Chỉ đọc, ghi qua ba hàm bên dưới.
-- ---------------------------------------------------------------------------
create table public.profile_cv (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  cv jsonb not null default '{}' check (jsonb_typeof(cv) = 'object' and pg_column_size(cv) <= 262144),
  updated_at timestamptz not null default now()
);
alter table public.profile_cv enable row level security;
revoke all on public.profile_cv from public, anon, authenticated;

-- nguon: 'ueb' (đồng nghiệp xem được), 'cw' (chính chủ xem hồ sơ bên Common Workspace), 'rieng' (hồ sơ bên
-- Common Workspace của người khác: không cho xem ở đây).
create or replace function public.ho_so_cv(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  main uuid := private.cw_main(p_user);
  c jsonb;
begin
  if not private.is_active_user() then raise exception 'Cần đăng nhập.' using errcode = '42501'; end if;
  if main is not null then
    if p_user <> auth.uid() then return jsonb_build_object('nguon', 'rieng', 'cv', '{}'::jsonb); end if;
    select p.cv into c from cw.member_profiles p where p.user_id = main;
  else
    select p.cv into c from public.profile_cv p where p.user_id = p_user;
  end if;
  return jsonb_build_object('nguon', case when main is null then 'ueb' else 'cw' end, 'cv', coalesce(c, '{}'::jsonb) - 'cover_path');
end $$;

-- p_gia_tri là object: thêm (chưa có id) hoặc sửa một mục, giữ nguyên các trường web này không biết (logo, tệp).
-- p_gia_tri là mảng chữ: thay cả danh sách nhãn (kỹ năng…).
create or replace function public.luu_ho_so_cv(p_muc text, p_gia_tri jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  main uuid := private.cw_main(uid);
  c jsonb;
  ds jsonb;
  mid text := p_gia_tri ->> 'id';
begin
  if not private.is_active_user() then raise exception 'Cần đăng nhập.' using errcode = '42501'; end if;
  if not coalesce(
       (jsonb_typeof(p_gia_tri) = 'object' and p_muc = any (array['experience', 'education', 'projects', 'certifications', 'awards', 'test_scores', 'languages']))
    or (jsonb_typeof(p_gia_tri) = 'array' and p_muc = 'skills'), false) then
    raise exception 'Mục hồ sơ không hợp lệ.' using errcode = '22023';
  end if;
  if main is null then
    insert into public.profile_cv (user_id) values (uid) on conflict do nothing;
    select p.cv into c from public.profile_cv p where p.user_id = uid for update;
  else
    select p.cv into c from cw.member_profiles p where p.user_id = main for update;
  end if;
  ds := case when jsonb_typeof(c -> p_muc) = 'array' then c -> p_muc else '[]'::jsonb end;
  if jsonb_typeof(p_gia_tri) = 'array' then
    ds := p_gia_tri;
  elsif mid is null then
    ds := ds || jsonb_build_array(jsonb_strip_nulls(p_gia_tri) || jsonb_build_object('id', gen_random_uuid()::text));
  else
    if not exists (select 1 from jsonb_array_elements(ds) e where e ->> 'id' = mid) then
      raise exception 'Mục này vừa bị xóa ở nơi khác. Hãy tải lại trang.' using errcode = 'P0002';
    end if;
    select jsonb_agg(case when e ->> 'id' = mid then jsonb_strip_nulls(e || p_gia_tri) else e end order by o) into ds
      from jsonb_array_elements(ds) with ordinality x (e, o);
  end if;
  if jsonb_array_length(ds) > 200 then raise exception 'Mỗi phần tối đa 200 mục.' using errcode = '22023'; end if;
  c := jsonb_set(c, array[p_muc], ds);
  if main is null then
    update public.profile_cv set cv = c, updated_at = now() where user_id = uid;
  else
    update cw.member_profiles set cv = c, updated_at = now() where user_id = main;
  end if;
end $$;

create or replace function public.xoa_muc_ho_so_cv(p_muc text, p_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active_user() then raise exception 'Cần đăng nhập.' using errcode = '42501'; end if;
  if private.cw_main(auth.uid()) is not null then
    raise exception 'Hồ sơ chính của bạn ở Common Workspace. Hãy xóa mục này bên đó.' using errcode = '42501';
  end if;
  update public.profile_cv p set updated_at = now(),
    cv = jsonb_set(p.cv, array[p_muc], coalesce((select jsonb_agg(e order by o)
      from jsonb_array_elements(p.cv -> p_muc) with ordinality x (e, o) where e ->> 'id' is distinct from p_id), '[]'::jsonb))
  where p.user_id = auth.uid() and jsonb_typeof(p.cv -> p_muc) = 'array';
end $$;
revoke all on function public.ho_so_cv(uuid), public.luu_ho_so_cv(text, jsonb), public.xoa_muc_ho_so_cv(text, text) from public, anon;
grant execute on function public.ho_so_cv(uuid), public.luu_ho_so_cv(text, jsonb), public.xoa_muc_ho_so_cv(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Họ tên, chức danh, điện thoại, giới thiệu của chủ Common Workspace: sửa ở đâu, bên kia đổi theo.
-- Chỉ chép ô vừa đổi, nên lúc bật không ghi đè giá trị đang khác nhau của hai bên.
-- ---------------------------------------------------------------------------
create or replace function private.ho_so_sang_cw()
returns trigger language plpgsql security definer set search_path = '' as $$
declare main uuid;
begin
  if pg_trigger_depth() > 1 then return null; end if;
  main := private.cw_main(new.id);
  if main is null then return null; end if;
  if length(new.bio) > 1500 then raise exception 'Giới thiệu tối đa 1500 ký tự (giới hạn của Common Workspace).' using errcode = '22023'; end if;
  update cw.member_profiles p set updated_at = now(),
    display_name = case when new.full_name is distinct from old.full_name then new.full_name else p.display_name end,
    job_title = case when new.position is distinct from old.position then left(new.position, 120) else p.job_title end,
    phone = case when new.phone is distinct from old.phone then new.phone else p.phone end,
    bio = case when new.bio is distinct from old.bio then new.bio else p.bio end
  where p.user_id = main;
  return null;
end $$;
revoke all on function private.ho_so_sang_cw() from public, anon, authenticated;
create trigger ho_so_sang_cw after update of full_name, position, phone, bio on public.profiles
  for each row when ((new.full_name, new.position, new.phone, new.bio) is distinct from (old.full_name, old.position, old.phone, old.bio))
  execute function private.ho_so_sang_cw();

create or replace function private.ho_so_tu_cw()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 or private.cw_main(new.user_id) is distinct from new.user_id then return null; end if;
  update public.profiles p set
    full_name = case when new.display_name is distinct from old.display_name then left(new.display_name, 120) else p.full_name end,
    position = case when new.job_title is distinct from old.job_title then new.job_title else p.position end,
    phone = case when new.phone is distinct from old.phone then left(new.phone, 30) else p.phone end,
    bio = case when new.bio is distinct from old.bio then new.bio else p.bio end
  where p.id = any (cw_private.person_user_ids(new.user_id));
  return null;
end $$;
revoke all on function private.ho_so_tu_cw() from public, anon, authenticated;

create or replace function private.noi_ho_so_cw()
returns void language plpgsql set search_path = '' as $$
begin
  if to_regclass('cw.workspace_members') is null then return; end if;
  drop trigger if exists ho_so_sang_ueb on cw.member_profiles;
  create trigger ho_so_sang_ueb after update of display_name, job_title, phone, bio on cw.member_profiles
    for each row when ((new.display_name, new.job_title, new.phone, new.bio) is distinct from (old.display_name, old.job_title, old.phone, old.bio))
    execute function private.ho_so_tu_cw();
end $$;
revoke all on function private.noi_ho_so_cw() from public, anon, authenticated;
select private.noi_ho_so_cw();

notify pgrst, 'reload schema';
