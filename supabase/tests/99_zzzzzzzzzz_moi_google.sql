-- Kết nối Google để gửi lời mời khi xác nhận lịch hẹn: token chỉ máy chủ đọc;
-- trang trạng thái của khách hiện link Meet sau khi xác nhận.
\set ON_ERROR_STOP 1
\set thuky '''00000000-0000-0000-0000-0000000000c1'''
\set tv2 '''00000000-0000-0000-0000-0000000000d2'''

reset role;
insert into public.google_accounts (user_id, google_email, refresh_token_enc) values (:thuky, 'thuky@gmail.com', 'v1:bi-mat');

set role authenticated;
select set_config('request.jwt.claim.sub', :thuky, false);
select t.ok((select google_email from public.google_accounts) = 'thuky@gmail.com', 'chủ tài khoản thấy email Google đã kết nối');
select t.denied($$select refresh_token_enc from public.google_accounts$$, 'không đọc được token Google');
select t.denied($$update public.google_accounts set google_email = 'x@gmail.com' where true$$, 'không tự sửa kết nối Google');

select set_config('request.jwt.claim.sub', :tv2, false);
select t.ok(t.count('select user_id from public.google_accounts') = 0, 'người khác không thấy kết nối Google');
select t.denied(format($$insert into public.google_accounts (user_id, google_email, refresh_token_enc) values (%L, 'a@gmail.com', 'x')$$, :tv2), 'không tự thêm kết nối Google');

select set_config('request.jwt.claim.sub', :thuky, false);
delete from public.google_accounts where user_id = :thuky;
reset role;
select t.ok(t.count('select user_id from public.google_accounts') = 0, 'chủ tài khoản ngắt kết nối Google');

-- Link Meet chỉ hiện cho khách khi lịch đã xác nhận.
select guest_token::text as tok from public.bookings where host_id = :thuky and status = 'pending' and guest_email = 'k@b.vn' limit 1 \gset
update public.bookings set meet_url = 'https://meet.google.com/abc-defg-hij' where guest_token = :'tok';
set role anon;
select t.ok((select meet_url from public.booking_by_token(:'tok')) is null, 'link Meet ẩn khi chưa xác nhận');
set role authenticated;
select set_config('request.jwt.claim.sub', :thuky, false);
update public.bookings set status = 'accepted' where guest_token = :'tok';
set role anon;
select t.ok((select meet_url from public.booking_by_token(:'tok')) = 'https://meet.google.com/abc-defg-hij', 'khách thấy link Meet sau khi xác nhận');
reset role;
