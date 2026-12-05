-- Đổi loại lịch (public.move_calendar_item): chuyển giữa Lịch nhóm, Lịch gặp, Lịch cá nhân
-- trong một giao dịch, kiểm tra quyền và ghi nhật ký.
\set ON_ERROR_STOP 1
\set thuky '''00000000-0000-0000-0000-0000000000c1'''
\set tv1 '''00000000-0000-0000-0000-0000000000d1'''
\set tv2 '''00000000-0000-0000-0000-0000000000d2'''
\set gm '''10000000-0000-0000-0000-0000000000a1'''
\set gx '''10000000-0000-0000-0000-0000000000a2'''

reset role;
-- Nhóm gm: thư ký có quyền tạo lịch, tv2 chỉ là thành viên xem. Nhóm gx: thư ký không tham gia.
insert into public.groups (id, name) values (:gm, 'Nhóm đổi loại lịch'), (:gx, 'Nhóm ngoài');
insert into public.group_members (group_id, user_id, can_create) values (:gm, :thuky, true), (:gm, :tv2, false), (:gx, :tv1, true);
update public.booking_pages set is_open = true, min_notice_minutes = 0 where slug = 'thu-ky';
select ((current_date + 7)::text || ' 09:00:00+07')::timestamptz::text as t0 \gset

-- Lịch gặp của khách với thư ký, đã được thư ký đồng ý.
insert into public.bookings (id, host_id, guest_name, guest_email, starts_at, ends_at, topic, note)
values ('20000000-0000-0000-0000-0000000000b1', :thuky, 'Khách A', 'a@khach.vn', :'t0', :'t0'::timestamptz + interval '1 hour', 'Tư vấn luận văn', 'Mang bản thảo');
set role authenticated;
select set_config('request.jwt.claim.sub', :thuky, false);
update public.bookings set status = 'accepted' where id = '20000000-0000-0000-0000-0000000000b1';
reset role;
select count(*) as notif0 from public.notifications \gset

-- 1. Lịch gặp -> Lịch cá nhân: giữ tiêu đề, giờ, ghi chú; xóa lịch gặp; không thông báo hủy.
set role authenticated;
select set_config('request.jwt.claim.sub', :thuky, false);
select (public.move_calendar_item('bookings', '20000000-0000-0000-0000-0000000000b1', 'personal_items',
  '{"kind":"su_kien","role":"to_chuc","place":"truc_tuyen"}') ->> 'id') as p1 \gset
reset role;
select t.ok((select count(*) from public.bookings where id = '20000000-0000-0000-0000-0000000000b1') = 0, 'gặp -> cá nhân: xóa lịch gặp');
select t.ok(exists (select 1 from public.personal_items where id = :'p1' and owner_id = :thuky and assigned_by is null
  and title = 'Tư vấn luận văn' and description = 'Mang bản thảo' and kind = 'su_kien' and role = 'to_chuc' and place = 'truc_tuyen'
  and starts_at = :'t0'::timestamptz and ends_at = :'t0'::timestamptz + interval '1 hour' and status = 'accepted'), 'gặp -> cá nhân: giữ nội dung');
select t.ok((select count(*) from public.notifications) = :notif0, 'gặp -> cá nhân: không gửi thông báo hủy');
select t.ok(exists (select 1 from public.activity_log where action = 'move' and entity_type = 'personal_items' and entity_id = :'p1'
  and actor_id = :thuky and old_data ->> 'table' = 'bookings' and not (old_data ? 'guest_email')), 'gặp -> cá nhân: ghi nhật ký, không lộ email khách');

-- 2. Đổi nhóm con trong Lịch cá nhân: chỉ cập nhật kind, giữ id.
set role authenticated;
select set_config('request.jwt.claim.sub', :thuky, false);
select t.ok(public.move_calendar_item('personal_items', :'p1', 'personal_items', '{"kind":"giang_day"}') ->> 'id' = :'p1', 'cá nhân -> cá nhân: giữ id');
select t.ok((select kind from public.personal_items where id = :'p1') = 'giang_day', 'cá nhân -> cá nhân: đổi kind');

-- 3. Lịch cá nhân -> Lịch nhóm.
select (public.move_calendar_item('personal_items', :'p1', 'events', format('{"group_id":"%s","kind":"deadline"}', :gm)::jsonb) ->> 'id') as e1 \gset
reset role;
select t.ok((select count(*) from public.personal_items where id = :'p1') = 0, 'cá nhân -> nhóm: xóa lịch cá nhân');
select t.ok(exists (select 1 from public.events where id = :'e1' and group_id = :gm and kind = 'deadline' and created_by = :thuky
  and title = 'Tư vấn luận văn' and description = 'Mang bản thảo' and starts_at = :'t0'::timestamptz), 'cá nhân -> nhóm: giữ nội dung');
select t.ok(exists (select 1 from public.activity_log where action = 'move' and entity_type = 'events' and entity_id = :'e1' and group_id = :gm), 'cá nhân -> nhóm: ghi nhật ký');

-- 4. Lịch nhóm -> Lịch cá nhân.
set role authenticated;
select set_config('request.jwt.claim.sub', :thuky, false);
select (public.move_calendar_item('events', :'e1', 'personal_items', '{"kind":"cong_viec"}') ->> 'id') as p2 \gset
reset role;
select t.ok((select count(*) from public.events where id = :'e1') = 0, 'nhóm -> cá nhân: xóa lịch nhóm');
select t.ok(exists (select 1 from public.personal_items where id = :'p2' and kind = 'cong_viec' and title = 'Tư vấn luận văn'), 'nhóm -> cá nhân: giữ nội dung');

-- 5. Lịch gặp -> Lịch nhóm.
insert into public.bookings (id, host_id, guest_name, guest_email, starts_at, ends_at, topic)
values ('20000000-0000-0000-0000-0000000000b2', :thuky, 'Khách B', 'b@khach.vn', :'t0'::timestamptz + interval '2 hour', :'t0'::timestamptz + interval '3 hour', 'Gặp khách B');
set role authenticated;
select set_config('request.jwt.claim.sub', :thuky, false);
update public.bookings set status = 'accepted' where id = '20000000-0000-0000-0000-0000000000b2';
select (public.move_calendar_item('bookings', '20000000-0000-0000-0000-0000000000b2', 'events', format('{"group_id":"%s"}', :gm)::jsonb) ->> 'id') as e2 \gset
reset role;
select t.ok((select count(*) from public.bookings where id = '20000000-0000-0000-0000-0000000000b2') = 0, 'gặp -> nhóm: xóa lịch gặp');
select t.ok(exists (select 1 from public.events where id = :'e2' and group_id = :gm and kind = 'meeting' and title = 'Gặp khách B'), 'gặp -> nhóm: giữ nội dung');

-- 6. Lịch nhóm / Lịch cá nhân -> Lịch gặp: không có thông tin khách nên bị từ chối, dữ liệu giữ nguyên.
set role authenticated;
select set_config('request.jwt.claim.sub', :thuky, false);
select t.denied(format($$select public.move_calendar_item('events', %L, 'bookings', '{}')$$, :'e2'), 'nhóm -> gặp: thiếu thông tin khách');
select t.denied(format($$select public.move_calendar_item('personal_items', %L, 'bookings', '{"guest_name":"X","guest_email":"x@y.vn"}')$$, :'p2'), 'cá nhân -> gặp: thiếu thông tin khách');
reset role;
select t.ok((select count(*) from public.events where id = :'e2') = 1 and (select count(*) from public.personal_items where id = :'p2') = 1,
  'chuyển sang lịch gặp thất bại thì không mất lịch nguồn');

-- 7. Không có quyền.
set role authenticated;
-- Người khác không chuyển được lịch của thư ký.
select set_config('request.jwt.claim.sub', :tv2, false);
select t.denied(format($$select public.move_calendar_item('personal_items', %L, 'events', %L)$$, :'p2', format('{"group_id":"%s"}', :gm)), 'người khác chuyển lịch cá nhân của tôi');
select t.denied(format($$select public.move_calendar_item('events', %L, 'personal_items', '{}')$$, :'e2'), 'thành viên khác chuyển lịch nhóm không do mình tạo');
-- Thư ký không đưa được vào nhóm mình không tham gia.
select set_config('request.jwt.claim.sub', :thuky, false);
select t.denied(format($$select public.move_calendar_item('personal_items', %L, 'events', %L)$$, :'p2', format('{"group_id":"%s"}', :gx)), 'chuyển vào nhóm không tham gia');
-- Thành viên không có quyền tạo lịch trong nhóm thì không chuyển vào được.
reset role;
insert into public.personal_items (id, owner_id, kind, title, starts_at, ends_at) values ('30000000-0000-0000-0000-0000000000c1', :tv2, 'khac', 'Lịch tv2', :'t0', :'t0'::timestamptz + interval '1 hour');
set role authenticated;
select set_config('request.jwt.claim.sub', :tv2, false);
select t.denied(format($$select public.move_calendar_item('personal_items', '30000000-0000-0000-0000-0000000000c1', 'events', %L)$$, format('{"group_id":"%s"}', :gm)), 'thành viên không có quyền tạo lịch');
-- Việc người khác giao cho mình thì không đổi loại.
reset role;
select set_config('request.jwt.claim.sub', :thuky, false);
insert into public.personal_items (id, owner_id, kind, title, starts_at, ends_at) values ('30000000-0000-0000-0000-0000000000c2', :tv2, 'khac', 'Việc thư ký giao', :'t0', :'t0'::timestamptz + interval '1 hour');
select t.ok((select assigned_by from public.personal_items where id = '30000000-0000-0000-0000-0000000000c2') = :thuky, 'chuẩn bị: việc được giao');
set role authenticated;
select set_config('request.jwt.claim.sub', :tv2, false);
select t.denied($$select public.move_calendar_item('personal_items', '30000000-0000-0000-0000-0000000000c2', 'personal_items', '{"kind":"su_kien"}')$$, 'việc được giao không đổi loại');
-- Lịch tuần BGH chỉ đọc; khách chưa đăng nhập không gọi được hàm.
select t.denied(format($$select public.move_calendar_item('calendar_events', %L, 'personal_items', '{}')$$, :'p2'), 'lịch Google chỉ đọc');
select t.denied(format($$select public.move_calendar_item('personal_items', %L, 'calendar_events', '{}')$$, :'p2'), 'không chuyển sang lịch Google');
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select t.denied(format($$select public.move_calendar_item('personal_items', %L, 'events', '{}')$$, :'p2'), 'khách không gọi được hàm');
reset role;
select t.ok((select count(*) from public.personal_items where id in ('30000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c2') and kind = 'khac') = 2, 'lịch bị từ chối vẫn nguyên');

-- Dọn dữ liệu thử.
delete from public.events where group_id in (:gm, :gx);
delete from public.personal_items where id in (:'p2', '30000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-0000000000c2');
delete from public.group_members where group_id in (:gm, :gx);
delete from public.groups where id in (:gm, :gx);
