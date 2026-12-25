-- Danh mục và hướng dẫn minh chứng các tiêu chuẩn CORE (văn bản nội bộ của Phòng TCNS).
-- Nội dung chỉ nằm trong CSDL (repo công khai): người dùng đang hoạt động đọc, quản trị sửa.
-- part: 'nguyen_tac' (nguyên tắc chung), 'toi_thieu' (yêu cầu tối thiểu), 'tc1'..'tc4' (minh chứng chuẩn).
create table if not exists public.core_evidence_guide (
  id bigint generated always as identity primary key,
  part text not null check (part in ('nguyen_tac', 'toi_thieu', 'tc1', 'tc2', 'tc3', 'tc4')),
  title text not null,
  description text,
  examples jsonb not null default '[]',
  requirement text,
  note text,
  source text,
  sort integer not null default 0,
  updated_at timestamptz not null default now()
);
comment on table public.core_evidence_guide is 'Danh mục minh chứng chuẩn TC1–TC4 cho trang Thông tin CORE; note = góp ý đang chờ Phòng TCNS trả lời.';
alter table public.core_evidence_guide enable row level security;
drop policy if exists core_evidence_guide_read on public.core_evidence_guide;
create policy core_evidence_guide_read on public.core_evidence_guide for select to authenticated using ((select private.is_active_user()));
drop policy if exists core_evidence_guide_write on public.core_evidence_guide;
create policy core_evidence_guide_write on public.core_evidence_guide for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
revoke all on public.core_evidence_guide from anon;
grant select, insert, update, delete on public.core_evidence_guide to authenticated;
