-- Kiểm thử xuất bảng nháp lên Lịch và xác nhận từ Common Workspace (cw dựng tối thiểu ở 99_…_da_dien_ra.sql).
\set ON_ERROR_STOP 1
\set tv1 '''00000000-0000-0000-0000-0000000000d1'''
\set tv2 '''00000000-0000-0000-0000-0000000000d2'''
reset role;
create or replace function cw_private.ueb_item_syncable(p_id uuid) returns boolean language sql stable as $$ select not planned from public.personal_items where id = p_id $$;
create or replace function cw.sync_ueb_work() returns setof text language plpgsql as $$
begin
  return query select case pi.teach_kind when 'dai_hoc' then '[Giảng dạy] ' when 'tro_giang' then '[Trợ giảng] ' else '' end || pi.title
    from public.personal_items pi where pi.title like 'XTKB%'
      and cw_private.ueb_item_syncable(pi.id);
end $$;
-- Chạy lại migration khi đã có schema cw (hai lần: phải chạy lại được).
\ir ../migrations/20261225100004_xuat_lich_tkb.sql
\ir ../migrations/20261225100004_xuat_lich_tkb.sql

set role authenticated;
select set_config('request.jwt.claim.sub', :tv1, false);
insert into public.core_tkb (term, title, kind, weekday, starts, ends) values ('2026-2027-2', 'XTKB', 'tro_giang', 2, '07:00', '09:50');
select id as r from public.core_tkb where title = 'XTKB' \gset
create temp table x as
  select jsonb_agg(jsonb_build_object('tkb_id', :'r', 'tkb_day', (now() + n * interval '7 days')::date, 'kind', 'giang_day', 'teach_kind', 'tro_giang', 'role', 'tro_giang',
    'title', 'XTKB', 'starts_at', now() + n * interval '7 days', 'ends_at', now() + n * interval '7 days' + interval '3 hours', 'location', 'P1')) as j
  from generate_series(-1, 3) n where n <> 0;
select t.ok((select public.export_tkb('2026-2027-2', j) = '{"added": 3, "removed": 0, "total": 3}' from x), 'chỉ xuất buổi chưa diễn ra');
select t.ok((select bool_and(planned and owner_id = auth.uid()) from public.personal_items where title = 'XTKB'), 'buổi xuất ra là lịch dự kiến');
select t.ok((select public.export_tkb('2026-2027-2', j) = '{"added": 0, "removed": 0, "total": 3}' from x), 'xuất lại không tạo trùng');
update public.personal_items set location = 'P2' where title = 'XTKB' and tkb_day = (now() + interval '7 days')::date;
select t.ok((select updated_at > created_at from public.personal_items where title = 'XTKB' and location = 'P2'), 'nhận ra buổi sửa tay');
select t.ok((select public.export_tkb('2026-2027-2', replace(j::text, '"P1"', '"P3"')::jsonb) = '{"added": 2, "removed": 2, "total": 3}' from x), 'đổi phòng: thay buổi chưa sửa, giữ buổi sửa tay');
select t.ok((select count(*) = 1 from public.personal_items where title = 'XTKB' and location = 'P2'), 'buổi sửa tay còn nguyên');

select set_config('request.jwt.claim.sub', :tv2, false);
select t.ok((select public.export_tkb('2026-2027-2', j) ->> 'added' = '0' from x), 'không xuất được dòng nháp của người khác');
select public.export_tkb('2026-2027-2', '[]');
reset role;
select t.ok((select count(*) = 3 from public.personal_items where title = 'XTKB'), 'người khác gỡ không đụng lịch của tôi');

-- Common Workspace: thấy lịch dự kiến, bấm "Đã diễn ra" thì hết dự kiến, bỏ dấu thì trở lại.
select t.ok((select count(*) = 3 and bool_and(s = 'Dự kiến: [Trợ giảng] XTKB') from cw.sync_ueb_work() s), 'lịch dự kiến sang Common Workspace');
update public.personal_items set starts_at = now() - interval '3 hours', ends_at = now() - interval '1 hour' where title = 'XTKB' and location = 'P2';
select id as p from public.personal_items where title = 'XTKB' and location = 'P2' \gset
insert into cw.attended_events (user_id, event_key, title, starts_at) values (:tv1, 'ueb:personal:' || :'p', 'Dự kiến: [Trợ giảng] XTKB', now() - interval '3 hours');
select t.ok((select not planned from public.personal_items where id = :'p'), 'xác nhận bên Common Workspace thì hết dự kiến');
select t.ok((select title = '[Trợ giảng] XTKB' from cw.attended_events where event_key = 'ueb:personal:' || :'p'), 'bản lưu bỏ chữ Dự kiến');
delete from cw.attended_events where event_key = 'ueb:personal:' || :'p';
select t.ok((select planned from public.personal_items where id = :'p'), 'bỏ dấu thì trở lại dự kiến');
insert into cw.attended_events (user_id, event_key, outcome, title, starts_at) values (:tv1, 'ueb:personal:' || :'p', 'skipped', 'x', now() - interval '3 hours');
select t.ok((select planned from public.personal_items where id = :'p'), 'không tham gia thì không tính giờ');
set role authenticated;
select set_config('request.jwt.claim.sub', :tv1, false);
select public.mark_happened('personal_items', :'p');
select t.ok((select not planned from public.personal_items where id = :'p'), 'đánh dấu ở UEB vẫn chạy');
select t.ok((select public.export_tkb('2026-2027-2', '[]') = '{"added": 0, "removed": 2, "total": 1}'), 'gỡ khỏi Lịch giữ buổi đã xác nhận');
delete from public.core_tkb; delete from public.personal_items where title = 'XTKB';
drop table x;
reset role;
delete from cw.attended_events where event_key = 'ueb:personal:' || :'p';
