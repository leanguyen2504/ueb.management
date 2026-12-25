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
