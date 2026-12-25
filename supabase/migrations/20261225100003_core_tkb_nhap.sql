-- Bảng xếp lịch nháp theo học kỳ (trang Thông tin CORE → Xếp lịch nháp): dán thời khóa biểu của kỳ vào,
-- chọn lớp để trợ giảng, tham gia, giảng dạy… và xem trùng giờ trước khi chốt.
-- Chỉ là nháp: không lên Lịch, không tính giờ, không kéo sang Common Workspace. Chỉ chủ xem và sửa được.
create table if not exists public.core_tkb (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  term text not null check (term ~ '^\d{4}-\d{4}-[123]$'),
  kind text check (kind in ('tro_giang', 'tham_gia', 'giang_day', 'khac')), -- null: lớp có trong thời khóa biểu, chưa xếp
  title text not null check (char_length(title) between 1 and 300),
  course_code text check (char_length(course_code) <= 60),
  class_code text check (char_length(class_code) <= 100),
  lecturer text check (char_length(lecturer) <= 300),
  weekday smallint check (weekday between 2 and 8), -- 8: Chủ nhật
  starts time,
  ends time,
  room text check (char_length(room) <= 200),
  weeks text check (char_length(weeks) <= 200),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  check ((starts is null) = (ends is null)),
  check (ends > starts)
);
create index if not exists core_tkb_user_term on public.core_tkb (user_id, term);
comment on table public.core_tkb is 'Thời khóa biểu nháp theo học kỳ, dùng để xếp thử lịch trợ giảng, tham gia lớp… (chưa chốt).';

alter table public.core_tkb enable row level security;
revoke all on public.core_tkb from public, anon, authenticated;
grant select, insert, update, delete on public.core_tkb to authenticated;

drop policy if exists core_tkb_own on public.core_tkb;
create policy core_tkb_own on public.core_tkb for all to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_user()))
  with check (user_id = (select auth.uid()) and (select private.is_active_user()));

notify pgrst, 'reload schema';
