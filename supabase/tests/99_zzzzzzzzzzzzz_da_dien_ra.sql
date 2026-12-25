-- Kiểm thử gắn học phần CORE và đánh dấu đã diễn ra. Phần cw của Common Workspace được dựng tối thiểu ở đây.
\set ON_ERROR_STOP 1
\set tv1 '''00000000-0000-0000-0000-0000000000d1'''
\set tv2 '''00000000-0000-0000-0000-0000000000d2'''
reset role;
create schema if not exists cw; create schema if not exists cw_private;
create table if not exists cw.attended_events (id uuid primary key default gen_random_uuid(), user_id uuid, event_key text, outcome text not null default 'attended', source_label text,
  title text not null, detail text, link text, starts_at timestamptz not null, ends_at timestamptz, all_day boolean, teach_kind text, teach_mode text, unique (user_id, event_key));
create or replace function cw_private.person_user_ids(p_user uuid) returns uuid[] language sql as $$ select array[p_user] $$;

set role authenticated;
select set_config('request.jwt.claim.sub', :tv1, false);
insert into public.personal_items (owner_id, kind, teach_kind, title, starts_at, ends_at, planned, core_course)
values (auth.uid(), 'giang_day', 'tro_giang', 'DDR trợ giảng', now() - interval '3 hours', now() - interval '1 hour', true, 'INE1052'),
       (auth.uid(), 'giang_day', 'giang_thu', 'DDR ngày mai', now() + interval '1 day', now() + interval '25 hours', true, 'INE1052');
select id as p1 from public.personal_items where title = 'DDR trợ giảng' \gset
select id as p2 from public.personal_items where title = 'DDR ngày mai' \gset
select t.denied(format('select public.mark_happened(%L, %L)', 'personal_items', :'p2'), 'đánh dấu buổi chưa diễn ra');
select t.ok((select planned from public.personal_items where id = :'p2'), 'buổi chưa diễn ra vẫn là dự kiến');
select public.mark_happened('personal_items', :'p1');
select public.mark_happened('personal_items', :'p1');
select t.ok((select not planned from public.personal_items where id = :'p1'), 'đánh dấu xong thì hết dự kiến');
select t.ok((select count(*) = 1 from public.my_happened(now() - interval '1 day', now())), 'thấy buổi đã đánh dấu, bấm hai lần không trùng');
update public.personal_items set title = 'DDR đổi tên' where id = :'p1';
delete from public.personal_items where id = :'p1';
select t.ok((select count(*) = 1 from public.my_happened(now() - interval '1 day', now())), 'xóa lịch gốc không mất dấu');
reset role;
select t.ok((select title = '[Trợ giảng] DDR trợ giảng' and detail = 'CORE INE1052' and teach_kind = 'tro_giang' from cw.attended_events where event_key = 'ueb:personal:' || :'p1'), 'bản lưu giữ tên lúc đánh dấu');
set role authenticated;
select set_config('request.jwt.claim.sub', :tv2, false);
select t.denied(format('select public.mark_happened(%L, %L)', 'personal_items', :'p2'), 'đánh dấu lịch của người khác');
select t.ok((select count(*) = 0 from public.my_happened(now() - interval '1 day', now())), 'người khác không thấy dấu của tôi');
select set_config('request.jwt.claim.sub', :tv1, false);
select public.mark_happened('personal_items', :'p1', false);
select t.ok((select count(*) = 0 from public.my_happened(now() - interval '1 day', now())), 'bỏ đánh dấu');
delete from public.personal_items where title like 'DDR%';
reset role;
