-- Mục đã ẩn trong menu ảnh đại diện. Mỗi người một dòng; không có dòng: hiện tất cả. Chỉ chủ xem và sửa.
create table if not exists public.menu_an (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  muc text[] not null default '{}' check (cardinality(muc) <= 30),
  updated_at timestamptz not null default now()
);
alter table public.menu_an enable row level security;
revoke all on public.menu_an from public, anon, authenticated;
grant select, insert, update on public.menu_an to authenticated;
create policy menu_an_own on public.menu_an for all to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_user()))
  with check (user_id = (select auth.uid()) and (select private.is_active_user()));
notify pgrst, 'reload schema';
