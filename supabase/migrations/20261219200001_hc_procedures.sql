-- Quy trình thủ tục (nhân sự, đào tạo…) tổng hợp từ văn bản nội bộ của Trường.
-- Nội dung chỉ nằm trong CSDL (repo công khai): người dùng đang hoạt động đọc, quản trị sửa.
create table if not exists public.hc_procedures (
  key text primary key check (key ~ '^[a-z0-9-]+$'),
  title text not null,
  nhom text not null,
  summary text,
  deadline text,
  steps jsonb not null default '[]',
  rules jsonb not null default '[]',
  sources jsonb not null default '[]',
  sort integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.hc_procedures enable row level security;
drop policy if exists hc_procedures_read on public.hc_procedures;
create policy hc_procedures_read on public.hc_procedures for select to authenticated using ((select private.is_active_user()));
drop policy if exists hc_procedures_write on public.hc_procedures;
create policy hc_procedures_write on public.hc_procedures for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
revoke all on public.hc_procedures from anon;
grant select, insert, update, delete on public.hc_procedures to authenticated;
