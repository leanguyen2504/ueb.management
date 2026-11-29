-- Trang đặt lịch không nhận giờ trùng lịch cá nhân, lịch gặp mình đặt với người khác,
-- và lịch Google có tên mình. Dùng trang 'thu-ky' (mở cả tuần, 00:00–23:59) từ 20_.
\set ON_ERROR_STOP 1
\set thuky '''00000000-0000-0000-0000-0000000000c1'''
\set hieutruong '''00000000-0000-0000-0000-0000000000b1'''

reset role;
update public.profiles set full_name = 'Nguyễn Thư Ký Thử' where id = :thuky;
update public.booking_pages set is_open = true, min_notice_minutes = 0 where slug = 'thu-ky';
-- Mốc: 10:00 giờ Việt Nam, 5 ngày nữa.
select ((current_date + 5)::text || ' 10:00:00+07')::timestamptz::text as t0 \gset

-- 1. Lịch cá nhân 10:00–11:00 của chủ trang.
set role authenticated;
select set_config('request.jwt.claim.sub', :thuky, false);
insert into public.personal_items (owner_id, kind, title, starts_at, ends_at)
values (:thuky, 'giang_day', 'Dạy Anh', :'t0', :'t0'::timestamptz + interval '1 hour');
select t.ok(t.count(format($$select * from public.booking_page_busy('thu-ky', %L::timestamptz - interval '1 hour', %L::timestamptz + interval '2 hour')
  where label = 'Lịch cá nhân: Dạy Anh'$$, :'t0', :'t0')) = 1, 'chủ trang thấy lịch cá nhân là giờ bận');

set role anon;
select set_config('request.jwt.claim.sub', '', false);
select t.ok(t.count(format($$select * from public.booking_page_busy('thu-ky', %L::timestamptz - interval '1 hour', %L::timestamptz + interval '2 hour')
  where starts_at = %L::timestamptz and label is null$$, :'t0', :'t0', :'t0')) = 1, 'khách thấy giờ bận, không thấy tên lịch cá nhân');
select t.denied(format($$select public.book_public('thu-ky', %L::timestamptz + interval '30 min', 60, 'Khách', 'k@b.vn', 'x', null)$$, :'t0'),
  'không đặt được giờ trùng lịch cá nhân');

-- Mục đã từ chối thì không chặn.
reset role;
update public.personal_items set status = 'declined' where title = 'Dạy Anh' and owner_id = :thuky;
set role anon;
select t.ok(t.count(format($$select * from public.booking_page_busy('thu-ky', %L::timestamptz, %L::timestamptz + interval '1 hour')$$, :'t0', :'t0')) = 0,
  'lịch cá nhân đã từ chối không chặn giờ');
reset role;
update public.personal_items set status = 'accepted' where title = 'Dạy Anh' and owner_id = :thuky;

-- 2. Lịch gặp chủ trang đặt với người khác (chủ trang là người xin gặp).
insert into public.bookings (host_id, requester_id, starts_at, ends_at, topic, status)
values (:hieutruong, :thuky, :'t0'::timestamptz + interval '3 hour', :'t0'::timestamptz + interval '4 hour', 'Gặp Hiệu trưởng', 'pending');
set role anon;
select t.ok(t.count(format($$select * from public.booking_page_busy('thu-ky', %L::timestamptz + interval '3 hour', %L::timestamptz + interval '4 hour')$$, :'t0', :'t0')) = 1,
  'lịch gặp mình xin gặp người khác là giờ bận');
select t.denied(format($$select public.book_public('thu-ky', %L::timestamptz + interval '3 hour', 30, 'Khách', 'k@b.vn', 'x', null)$$, :'t0'),
  'không đặt được giờ chủ trang đã hẹn gặp người khác');

-- 3. Lịch Google có tên chủ trang (dù quản trị chưa chọn chủ trang trong busy_user_ids).
reset role;
update public.calendar_sources set is_enabled = true where calendar_id = 'bgh@group.calendar.google.com';
insert into public.calendar_events (source_id, google_event_id, title, description, starts_at, ends_at, all_day)
select id, 'co-ten-thu-ky', 'Họp hội đồng', 'Thành phần: Nguyễn Thư Ký Thử, các phòng',
  :'t0'::timestamptz + interval '6 hour', :'t0'::timestamptz + interval '7 hour', false
from public.calendar_sources where calendar_id = 'bgh@group.calendar.google.com';
set role anon;
select t.ok(t.count(format($$select * from public.booking_page_busy('thu-ky', %L::timestamptz + interval '6 hour', %L::timestamptz + interval '7 hour')$$, :'t0', :'t0')) = 1,
  'lịch Google có tên mình là giờ bận');
select t.denied(format($$select public.book_public('thu-ky', %L::timestamptz + interval '6 hour', 30, 'Khách', 'k@b.vn', 'x', null)$$, :'t0'),
  'không đặt được giờ trùng lịch Google có tên mình');

-- Giờ trống thật vẫn đặt được.
select t.ok(public.book_public('thu-ky', :'t0'::timestamptz + interval '1 hour', 30, 'Khách', 'k@b.vn', 'x', null) is not null,
  'giờ trống vẫn đặt được');

reset role;
update public.calendar_sources set is_enabled = false where calendar_id = 'bgh@group.calendar.google.com';
