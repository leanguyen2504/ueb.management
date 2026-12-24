-- Lịch cá nhân: lịch dự kiến (planned), minh chứng (link Drive) và loại giờ cho minh chứng CORE.
alter table public.personal_items
  add column if not exists planned boolean not null default false,
  add column if not exists evidence_url text;
alter table public.personal_items drop constraint if exists personal_items_evidence_url_check;
alter table public.personal_items add constraint personal_items_evidence_url_check
  check (evidence_url is null or (char_length(evidence_url) <= 1000 and evidence_url ~ '^https://(drive|docs)\.google\.com/'));
alter table public.personal_items drop constraint if exists personal_items_teach_kind_check;
alter table public.personal_items add constraint personal_items_teach_kind_check
  check (teach_kind is null or teach_kind = any (array['dai_hoc','tro_giang','tieng_anh','khac','nghe_giang','giang_thu','sinh_hoat_cm','boi_duong']));
comment on column public.personal_items.planned is 'Lịch dự kiến: hiện màu xám, chưa tính giờ, chưa kéo sang Common Workspace cho tới khi xác nhận.';
comment on column public.personal_items.evidence_url is 'Minh chứng (link Google Drive) cho buổi dạy, trợ giảng, giảng thử, sinh hoạt chuyên môn.';
