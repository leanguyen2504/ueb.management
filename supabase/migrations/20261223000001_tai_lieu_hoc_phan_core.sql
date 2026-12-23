-- Tài liệu học phần ở trang Đăng ký CORE giảng dạy (/jira/core): mỗi giảng viên tự gắn đề cương,
-- slide, giáo trình... cho từng học phần mình đăng ký, bằng link (Google Drive...) hoặc tải tệp lên.
-- Gắn theo mã học phần (course_key), nên một học phần đăng ký ở nhiều đợt dùng chung tài liệu.
-- Chỉ chủ tài khoản xem và sửa được tài liệu của mình.

create table if not exists public.core_course_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  course_key text not null check (length(course_key) between 1 and 200),
  kind text not null default 'khac' check (kind in ('de_cuong', 'slide', 'giao_trinh', 'bai_tap', 'de_thi', 'khac')),
  label text check (label is null or length(label) <= 300),
  url text check (url is null or (url ~* '^https://\S+$' and length(url) <= 1000)),
  file_path text unique check (file_path is null or length(file_path) <= 400),
  file_name text check (file_name is null or length(file_name) <= 255),
  file_size bigint check (file_size is null or file_size >= 0),
  created_at timestamptz not null default now(),
  check ((url is null) <> (file_path is null))
);
create index if not exists core_course_files_user_course on public.core_course_files (user_id, course_key);

alter table public.core_course_files enable row level security;
revoke all on public.core_course_files from anon, authenticated;
grant select, insert, update (kind, label), delete on public.core_course_files to authenticated;

drop policy if exists core_course_files_own_read on public.core_course_files;
drop policy if exists core_course_files_own_insert on public.core_course_files;
drop policy if exists core_course_files_own_update on public.core_course_files;
drop policy if exists core_course_files_own_delete on public.core_course_files;
create policy core_course_files_own_read on public.core_course_files for select to authenticated
  using (user_id = (select auth.uid()) and private.is_active_user());
create policy core_course_files_own_insert on public.core_course_files for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_active_user()
    and (file_path is null or private.storage_first_uuid(file_path) = (select auth.uid())));
create policy core_course_files_own_update on public.core_course_files for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy core_course_files_own_delete on public.core_course_files for delete to authenticated
  using (user_id = (select auth.uid()));

-- Chỗ lưu tệp: bucket riêng tư core-files, đường dẫn <user_id>/<uuid>/<tên tệp>.
create or replace function private.storage_first_uuid(object_name text)
returns uuid
language sql immutable
set search_path = ''
as $$
  select case when split_part(object_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(object_name, '/', 1)::uuid end;
$$;
grant execute on function private.storage_first_uuid(text) to authenticated;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('core-files', 'core-files', false, 52428800, array[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.oasis.opendocument.text',
      'application/vnd.oasis.opendocument.spreadsheet',
      'application/vnd.oasis.opendocument.presentation',
      'text/plain', 'text/csv',
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'application/zip', 'application/x-zip-compressed',
      'application/vnd.rar', 'application/x-rar-compressed'
    ])
    on conflict (id) do nothing;

    drop policy if exists core_files_read on storage.objects;
    drop policy if exists core_files_insert on storage.objects;
    drop policy if exists core_files_delete on storage.objects;
    execute $p$create policy core_files_read on storage.objects for select to authenticated
      using (bucket_id = 'core-files' and private.storage_first_uuid(name) = (select auth.uid()))$p$;
    execute $p$create policy core_files_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'core-files' and private.storage_first_uuid(name) = (select auth.uid()) and private.is_active_user())$p$;
    execute $p$create policy core_files_delete on storage.objects for delete to authenticated
      using (bucket_id = 'core-files' and private.storage_first_uuid(name) = (select auth.uid()))$p$;
  end if;
end;
$$;

notify pgrst, 'reload schema';
