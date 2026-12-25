-- Cổng NCKH: ai đang hoạt động cũng cập nhật và xem được dữ liệu chung; không ghi thẳng vào bảng; lần sau không xoá dòng cũ.
\set ON_ERROR_STOP 1
\set tv2 '''00000000-0000-0000-0000-0000000000d2'''
\set thuky '''00000000-0000-0000-0000-0000000000c1'''
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', :tv2, false);
select t.ok((public.nckh_save('[{"page":"/thu","title":"Thử","columns":["Tên bài","Khoa"],"rows":[
  {"key":"a","khoa":"Khoa A","link":null,"cells":{"Tên bài":"Bài 1","Khoa":"Khoa A"}},
  {"key":"b","khoa":"Khoa B","link":null,"cells":{"Tên bài":"Bài 2","Khoa":"Khoa B"}}]}]') ->> 'added')::int = 2, 'lần đầu thêm 2 dòng');
select t.denied($$insert into public.nckh_pages (page, title, columns) values ('/x', 'x', '[]')$$, 'không ghi thẳng vào bảng');
select t.denied($$select 1 from public.nckh_save('[{"page":"/x","title":"x","columns":[],"rows":[{"key":"k","link":"https://la.example/1","cells":{}}]}]')$$, 'không nhận link ngoài Cổng');
select set_config('request.jwt.claim.sub', :thuky, false);
select pg_sleep(0.01);
select t.ok(t.count('select * from public.nckh_rows') = 2, 'người khác thấy dữ liệu chung');
select t.ok((public.nckh_save('[{"page":"/thu","title":"Thử","columns":["Tên bài","Khoa"],"rows":[
  {"key":"a","khoa":"Khoa A","link":null,"cells":{"Tên bài":"Bài 1 sửa","Khoa":"Khoa A"}}]}]') ->> 'added')::int = 0, 'dòng cũ không tính là mới');
select t.ok(t.count('select * from public.nckh_rows') = 2, 'người thấy ít hơn không làm mất dòng cũ');
select t.ok(t.count('select * from public.nckh_rows r join public.nckh_pages p using (page) where r.seen_at < p.synced_at') = 1, 'dòng không thấy ở lần mới được đánh dấu');
set role anon;
select t.denied('select * from public.nckh_rows', 'khách không đọc được');
select t.denied($$select public.nckh_save('[]')$$, 'khách không ghi được');
reset role;

-- Gán giảng viên vào bộ môn.
select current_admin_id as admin from public.system_settings \gset
insert into public.groups (id, name, kind) values ('10000000-0000-0000-0000-0000000000e1', 'Khoa A', 'unit');
insert into public.groups (id, name, kind, parent_id) values ('10000000-0000-0000-0000-0000000000e2', 'Bộ môn A1', 'other', '10000000-0000-0000-0000-0000000000e1'),
  ('10000000-0000-0000-0000-0000000000e3', 'Bộ môn A2', 'other', '10000000-0000-0000-0000-0000000000e1');
set role authenticated;
select set_config('request.jwt.claim.sub', :tv2, false);
select public.nckh_save('[{"page":"/#tien-do-cua-tung-giang-vien","title":"GV","columns":["Giảng viên"],"rows":[
  {"key":"g1","khoa":"Khoa A","link":null,"cells":{"Giảng viên":"Một"}},{"key":"g2","khoa":"Khoa A","link":null,"cells":{"Giảng viên":"Hai"}}]}]');
select t.denied($$select public.nckh_set_unit('10000000-0000-0000-0000-0000000000e2', array['g1'], true)$$, 'người không quản lý không gán được');
select t.denied($$insert into public.nckh_units (person_key, group_id) values ('g1', '10000000-0000-0000-0000-0000000000e2')$$, 'không ghi thẳng vào bảng gán');
select set_config('request.jwt.claim.sub', :'admin', false);
select t.ok(public.nckh_set_unit('10000000-0000-0000-0000-0000000000e2', array['g1','khong-co'], true) = 1, 'chỉ gán người có trên Cổng');
select t.ok(public.nckh_set_unit('10000000-0000-0000-0000-0000000000e3', array['g1','g2'], true) = 1, 'không lấy người của bộ môn khác');
select t.ok(public.nckh_set_unit('10000000-0000-0000-0000-0000000000e3', array['g1','g2'], false) = 1, 'chỉ gỡ người của bộ môn mình');
reset role;
-- Chuyển dữ liệu của bản đầu: tên và khoa viết liền, mục "/" và "/#2".
delete from public.nckh_pages;
insert into public.nckh_pages (page, title, columns) values ('/', 'X – Tiến độ bổ sung theo khoa/viện', '["Khoa/Viện"]'), ('/#2', 'X – Tiến độ của từng giảng viên', '["Giảng viên","Tiến độ"]');
insert into public.nckh_rows (page, row_key, khoa, cells) values ('/', 'k1', 'Khoa Kinh tế Phát triển', '{}'), ('/', 'k2', 'Toàn trường', '{}'),
  ('/#2', 'a', null, '{"Giảng viên":"Lê Khoa NamKhoa Kinh tế Phát triển","Tiến độ":"11% (5/42)"}');
\ir ../migrations/20261225000002_nckh_tach_khoa.sql
select t.ok((select row(khoa, cells ->> 'Giảng viên', row_key)::text = row('Khoa Kinh tế Phát triển'::text, 'Lê Khoa Nam'::text,
  left(encode(sha256(convert_to('c|Lê Khoa Nam|Khoa Kinh tế Phát triển', 'UTF8')), 'hex'), 32))::text
  from public.nckh_rows where page = '/#tien-do-cua-tung-giang-vien'), 'tách đúng tên và khoa');
select t.ok(t.count('select * from public.nckh_pages') = 2, 'hai mục cũ được thay bằng hai mục mới');
