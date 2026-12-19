-- Thư viện hành chính: văn bản quy định, biểu mẫu, hệ thống, liên hệ, ghi nhớ.
-- Nội dung (tài liệu nội bộ) chỉ nằm trong CSDL, không nằm trong mã nguồn; chỉ người dùng đang hoạt động đọc được, quản trị viên sửa.
create table if not exists public.hc_library (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('van_ban', 'bieu_mau', 'he_thong', 'lien_he', 'ghi_nho')),
  nhom text,
  so text,
  ngay text,
  don_vi text,
  tieu_de text not null,
  ghi_chu text,
  url text check (url is null or url ~ '^(https?://|mailto:|/)'),
  hieu_luc text,
  che_do boolean,
  nguon text,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) default auth.uid()
);
create index if not exists hc_library_kind_idx on public.hc_library (kind, nhom, sort);
alter table public.hc_library enable row level security;
revoke all on public.hc_library from anon;
grant select, insert, update, delete on public.hc_library to authenticated;
create policy hc_library_read on public.hc_library for select to authenticated using ((select private.is_active_user()));
create policy hc_library_write on public.hc_library for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
