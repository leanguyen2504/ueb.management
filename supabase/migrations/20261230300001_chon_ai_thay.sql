-- Mỗi người tự chọn từng phần hồ sơ: đồng nghiệp xem được, hay chỉ mình họ thấy.
-- Ô điện thoại, phòng làm việc, giới thiệu đang để riêng thì giá trị rời khỏi public.profiles (bảng mọi
-- đồng nghiệp đọc được) sang profile_rieng, nên không chỗ nào khác trên web đọc được.

-- hien: {"phone": false, ...}; không có khóa nghĩa là theo mặc định. gia_tri: giá trị các ô đang để riêng.
create table public.profile_rieng (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  hien jsonb not null default '{}' check (jsonb_typeof(hien) = 'object'),
  gia_tri jsonb not null default '{}' check (jsonb_typeof(gia_tri) = 'object' and pg_column_size(gia_tri) <= 32768)
);
alter table public.profile_rieng enable row level security;
revoke all on public.profile_rieng from public, anon, authenticated;
grant select on public.profile_rieng to authenticated;
-- Quản trị cũng không đọc được.
create policy profile_rieng_read on public.profile_rieng for select to authenticated using (user_id = (select auth.uid()));

-- Mặc định là hiện, trừ hồ sơ nghề nghiệp lấy từ Common Workspace.
create or replace function private.ho_so_hien(p_user uuid, p_muc text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select (r.hien ->> p_muc)::boolean from public.profile_rieng r where r.user_id = p_user),
                  p_muc <> 'cv' or private.cw_main(p_user) is null);
$$;
revoke all on function private.ho_so_hien(uuid, text) from public, anon;
grant execute on function private.ho_so_hien(uuid, text) to authenticated;

create or replace function public.dat_ai_thay(p_muc text, p_hien boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  r public.profile_rieng;
  v text;
begin
  if not private.is_active_user() then raise exception 'Cần đăng nhập.' using errcode = '42501'; end if;
  if p_hien is null or p_muc is null or p_muc <> all (array['phone', 'office', 'bio', 'links', 'docs', 'cv']) then
    raise exception 'Phần hồ sơ không hợp lệ.' using errcode = '22023';
  end if;
  insert into public.profile_rieng (user_id) values (uid) on conflict do nothing;
  select * into r from public.profile_rieng x where x.user_id = uid for update;
  if p_muc in ('phone', 'office', 'bio') and private.ho_so_hien(uid, p_muc) <> p_hien then
    -- Chỉ chuyển chỗ cất, giá trị không đổi: không chép sang Common Workspace.
    perform set_config('ueb.chuyen_cho', '1', true);
    if p_hien then
      v := r.gia_tri ->> p_muc;
      update public.profile_rieng set hien = r.hien || jsonb_build_object(p_muc, true), gia_tri = r.gia_tri - p_muc where user_id = uid;
      execute format('update public.profiles set %I = $1 where id = $2', p_muc) using v, uid;
    else
      execute format('select %I from public.profiles where id = $1 for update', p_muc) into v using uid;
      execute format('update public.profiles set %I = null where id = $1', p_muc) using uid;
      update public.profile_rieng set hien = r.hien || jsonb_build_object(p_muc, false), gia_tri = r.gia_tri || jsonb_build_object(p_muc, v) where user_id = uid;
      -- Nhật ký thay đổi (quản trị xem được) cũng bỏ giá trị của ô này.
      update public.activity_log set old_data = old_data - p_muc, new_data = new_data - p_muc
       where entity_type = 'profiles' and entity_id = uid::text;
    end if;
    perform set_config('ueb.chuyen_cho', '', true);
  else
    update public.profile_rieng set hien = r.hien || jsonb_build_object(p_muc, p_hien) where user_id = uid;
  end if;
end $$;

-- Lưu ba ô liên hệ vào đúng chỗ theo lựa chọn của người dùng.
create or replace function public.luu_lien_he(p_phone text, p_office text, p_bio text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  o_phone boolean := private.ho_so_hien(uid, 'phone');
  o_office boolean := private.ho_so_hien(uid, 'office');
  o_bio boolean := private.ho_so_hien(uid, 'bio');
begin
  if not private.is_active_user() then raise exception 'Cần đăng nhập.' using errcode = '42501'; end if;
  if length(p_phone) > 30 or length(p_office) > 120 or length(p_bio) > 2000 then
    raise exception 'Nội dung quá dài.' using errcode = '22023';
  end if;
  update public.profiles set
    phone = case when o_phone then nullif(btrim(p_phone), '') else phone end,
    office = case when o_office then nullif(btrim(p_office), '') else office end,
    bio = case when o_bio then nullif(btrim(p_bio), '') else bio end
  where id = uid;
  update public.profile_rieng set gia_tri = gia_tri
    || case when o_phone then '{}' else jsonb_build_object('phone', nullif(btrim(p_phone), '')) end
    || case when o_office then '{}' else jsonb_build_object('office', nullif(btrim(p_office), '')) end
    || case when o_bio then '{}' else jsonb_build_object('bio', nullif(btrim(p_bio), '')) end
  where user_id = uid;
end $$;
revoke all on function public.dat_ai_thay(text, boolean), public.luu_lien_he(text, text, text) from public, anon;
grant execute on function public.dat_ai_thay(text, boolean), public.luu_lien_he(text, text, text) to authenticated;

-- Chốt chặn: ô đang để riêng thì không ghi được vào bảng mọi người đọc (ví dụ từ trang mở sẵn bản cũ).
create or replace function private.ho_so_giu_rieng()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.phone is not null and not private.ho_so_hien(new.id, 'phone'))
     or (new.office is not null and not private.ho_so_hien(new.id, 'office'))
     or (new.bio is not null and not private.ho_so_hien(new.id, 'bio')) then
    raise exception 'Ô này đang để "Chỉ mình bạn thấy". Hãy tải lại trang rồi sửa.' using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function private.ho_so_giu_rieng() from public, anon, authenticated;
create trigger ho_so_giu_rieng before update of phone, office, bio on public.profiles
  for each row execute function private.ho_so_giu_rieng();

-- Trang cá nhân, file hồ sơ.
alter policy profile_links_read on public.profile_links
  using (user_id = (select auth.uid())
    or ((select private.is_active_user()) and private.ho_so_hien(user_id, case kind when 'link' then 'links' else 'docs' end)));
do $$
begin
  if exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'profile_files_read') then
    -- Người khác chỉ mở được tệp mà họ thấy được dòng tương ứng trong profile_links (RLS ở trên lọc).
    execute $p$alter policy profile_files_read on storage.objects
      using (bucket_id = 'profile-files' and (select private.is_active_user())
        and ((storage.foldername(name))[1] = (select auth.uid())::text
          or exists (select 1 from public.profile_links l where l.file_path = objects.name)))$p$;
  end if;
end $$;

-- Hồ sơ nghề nghiệp. Người khác xem: 'ueb' nếu được xem, 'rieng' nếu không; chỉ gồm các mục web này hiện.
create or replace function public.ho_so_cv(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  main uuid := private.cw_main(p_user);
  toi boolean := p_user is not distinct from auth.uid();
  c jsonb;
begin
  if not private.is_active_user() then raise exception 'Cần đăng nhập.' using errcode = '42501'; end if;
  if not toi and not private.ho_so_hien(p_user, 'cv') then return jsonb_build_object('nguon', 'rieng', 'cv', '{}'::jsonb); end if;
  if main is not null then
    select p.cv into c from cw.member_profiles p where p.user_id = main;
  else
    select p.cv into c from public.profile_cv p where p.user_id = p_user;
  end if;
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into c from jsonb_each(coalesce(c, '{}'::jsonb)) e (k, v)
   where k = any (array['experience', 'education', 'projects', 'certifications', 'awards', 'test_scores', 'languages', 'skills']);
  return jsonb_build_object('nguon', case when main is not null and toi then 'cw' else 'ueb' end, 'cv', c);
end $$;

-- Đồng bộ hai chiều với Common Workspace: ô để riêng vẫn đồng bộ, nhưng cất ở profile_rieng.
create or replace function private.ho_so_sang_cw()
returns trigger language plpgsql security definer set search_path = '' as $$
declare main uuid;
begin
  if pg_trigger_depth() > 1 or current_setting('ueb.chuyen_cho', true) = '1' then return null; end if;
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

create or replace function private.ho_so_rieng_sang_cw()
returns trigger language plpgsql security definer set search_path = '' as $$
declare main uuid;
begin
  if pg_trigger_depth() > 1 or current_setting('ueb.chuyen_cho', true) = '1' then return null; end if;
  main := private.cw_main(new.user_id);
  if main is null then return null; end if;
  if length(new.gia_tri ->> 'bio') > 1500 then raise exception 'Giới thiệu tối đa 1500 ký tự (giới hạn của Common Workspace).' using errcode = '22023'; end if;
  update cw.member_profiles p set updated_at = now(),
    phone = case when new.gia_tri ->> 'phone' is distinct from old.gia_tri ->> 'phone' then new.gia_tri ->> 'phone' else p.phone end,
    bio = case when new.gia_tri ->> 'bio' is distinct from old.gia_tri ->> 'bio' then new.gia_tri ->> 'bio' else p.bio end
  where p.user_id = main;
  return null;
end $$;
revoke all on function private.ho_so_rieng_sang_cw() from public, anon, authenticated;
create trigger ho_so_rieng_sang_cw after update of gia_tri on public.profile_rieng
  for each row when (new.gia_tri is distinct from old.gia_tri) execute function private.ho_so_rieng_sang_cw();

create or replace function private.ho_so_tu_cw()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  people uuid[];
  d_phone boolean := new.phone is distinct from old.phone;
  d_bio boolean := new.bio is distinct from old.bio;
begin
  if pg_trigger_depth() > 1 or private.cw_main(new.user_id) is distinct from new.user_id then return null; end if;
  people := cw_private.person_user_ids(new.user_id);
  update public.profiles p set
    full_name = case when new.display_name is distinct from old.display_name then left(new.display_name, 120) else p.full_name end,
    position = case when new.job_title is distinct from old.job_title then new.job_title else p.position end,
    phone = case when d_phone and private.ho_so_hien(p.id, 'phone') then left(new.phone, 30) else p.phone end,
    bio = case when d_bio and private.ho_so_hien(p.id, 'bio') then new.bio else p.bio end
  where p.id = any (people);
  update public.profile_rieng r set gia_tri = r.gia_tri
    || case when d_phone and not private.ho_so_hien(r.user_id, 'phone') then jsonb_build_object('phone', left(new.phone, 30)) else '{}' end
    || case when d_bio and not private.ho_so_hien(r.user_id, 'bio') then jsonb_build_object('bio', new.bio) else '{}' end
  where r.user_id = any (people);
  return null;
end $$;

notify pgrst, 'reload schema';
