-- Báo cáo lỗi / Đề xuất: gửi, quyền xem, thông báo cho quản trị và người gửi.
\set ON_ERROR_STOP 1
\set tv2 '''00000000-0000-0000-0000-0000000000d2'''
\set thuky '''00000000-0000-0000-0000-0000000000c1'''
reset role;
select current_admin_id as admin from public.system_settings \gset
set role authenticated;
select set_config('request.jwt.claim.sub', :tv2, false);
insert into public.feedback_reports (kind, title, page) values ('loi', 'Lỗi thử', '/viec');
select t.ok(t.count('select * from public.feedback_reports') = 1, 'người gửi thấy mục của mình');
select t.denied(format($$insert into public.feedback_reports (kind, title, created_by) values ('loi', 'Mạo danh', %L)$$, :thuky), 'không gửi thay người khác');
select t.denied($$insert into public.feedback_reports (kind, title, status) values ('loi', 'Tự duyệt', 'xong')$$, 'không tự đặt trạng thái');
update public.feedback_reports set status = 'xong';
select t.ok((select status from public.feedback_reports) = 'moi', 'người gửi không đổi được trạng thái');
select set_config('request.jwt.claim.sub', :thuky, false);
select t.ok(t.count('select * from public.feedback_reports') = 0, 'người khác không thấy');
select set_config('request.jwt.claim.sub', :'admin', false);
select t.ok(t.count($$select * from public.notifications where kind = 'feedback'$$) = 1, 'quản trị nhận thông báo');
update public.feedback_reports set status = 'xong', reply = 'Đã sửa';
select set_config('request.jwt.claim.sub', :tv2, false);
select t.ok(t.count($$select * from public.notifications where kind = 'feedback'$$) = 1, 'người gửi nhận phản hồi');
set role anon;
select t.denied('select * from public.feedback_reports', 'khách không đọc được');
reset role;
