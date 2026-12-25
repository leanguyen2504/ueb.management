-- Danh bạ cán bộ UEB (nguồn: UEB HR ONLINE, sheet UEB CƠ HỮU).
-- Dữ liệu (họ tên, số điện thoại, email) chỉ nằm trong CSDL, không đưa vào mã nguồn công khai.
-- Người dùng đang hoạt động đọc được, quản trị viên sửa.
create table if not exists public.staff_directory (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  unit text not null,
  work_status text,
  staff_type text,
  position text,
  phone text,
  email text,
  source text,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) default auth.uid(),
  unique (full_name, unit)
);
create index if not exists staff_directory_unit_idx on public.staff_directory (unit, full_name);
create index if not exists staff_directory_email_idx on public.staff_directory (lower(email));
alter table public.staff_directory enable row level security;
revoke all on public.staff_directory from anon;
grant select, insert, update, delete on public.staff_directory to authenticated;
create policy staff_directory_read on public.staff_directory for select to authenticated using ((select private.is_active_user()));
create policy staff_directory_write on public.staff_directory for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

-- Đánh giá Công đoàn theo năm: tách bảng riêng, chỉ quản trị viên xem và sửa.
create table if not exists public.staff_union_ratings (
  staff_id uuid not null references public.staff_directory(id) on delete cascade,
  year integer not null,
  rating text not null,
  updated_at timestamptz not null default now(),
  primary key (staff_id, year)
);
alter table public.staff_union_ratings enable row level security;
revoke all on public.staff_union_ratings from anon;
grant select, insert, update, delete on public.staff_union_ratings to authenticated;
create policy staff_union_admin on public.staff_union_ratings for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
