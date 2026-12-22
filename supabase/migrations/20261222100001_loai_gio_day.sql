-- Loại giờ của lịch dạy cá nhân, để Common Workspace tự cộng giờ giảng dạy.
-- (Cùng cột với supabase/ueb-db/42_cw_teaching_hours.sql của klea_workspace; chạy lại không lỗi.)
alter table public.personal_items add column if not exists teach_kind text;
alter table public.personal_items drop constraint if exists personal_items_teach_kind_check;
alter table public.personal_items add constraint personal_items_teach_kind_check
  check (teach_kind is null or teach_kind in ('dai_hoc', 'tro_giang', 'tieng_anh', 'khac', 'nghe_giang'));
