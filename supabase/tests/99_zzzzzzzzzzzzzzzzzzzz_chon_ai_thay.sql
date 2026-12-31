-- Người dùng tự chọn ai xem được từng phần hồ sơ. Dùng lại tài khoản của tệp luu_theo_nguoi.
\set ON_ERROR_STOP 1
\set admin '''00000000-0000-0000-0000-00000000000a'''
\set gv '''00000000-0000-0000-0000-00000000ca01'''
\set chu '''00000000-0000-0000-0000-00000000ca02'''
\set chu2 '''00000000-0000-0000-0000-00000000ca03'''
set role authenticated;
select set_config('request.jwt.claim.sub', :gv, false);
select public.luu_lien_he('0987', 'P.301', 'Xin chào');
select t.ok((select phone = '0987' and office = 'P.301' from public.profiles where id = :gv), 'mặc định đồng nghiệp xem được');
insert into public.profile_links (user_id, kind, url) values (:gv, 'link', 'https://a.vn'), (:gv, 'doc', 'https://b.vn');
select public.luu_ho_so_cv('education', '{"school":"UEB"}');
select public.dat_ai_thay('phone', false), public.dat_ai_thay('docs', false), public.dat_ai_thay('cv', false);
select t.ok((select phone is null and office = 'P.301' from public.profiles where id = :gv), 'số điện thoại rời bảng chung');
select t.ok((select gia_tri ->> 'phone' = '0987' from public.profile_rieng), 'chính chủ vẫn thấy số');
select public.luu_lien_he('0988', 'P.302', 'Xin chào');
select t.ok((select phone is null and office = 'P.302' from public.profiles where id = :gv) and (select gia_tri ->> 'phone' = '0988' from public.profile_rieng), 'sửa ô riêng không lộ ra bảng chung');
select t.denied('update public.profiles set phone = ''0999'' where id = auth.uid()', 'không ghi thẳng ô đang để riêng');
select t.denied('update public.profile_rieng set hien = ''{}''', 'không sửa thẳng bảng riêng');
select t.denied('select public.dat_ai_thay(''email'', false)', 'không đặt mục lạ');
select t.ok(t.count('select * from public.profile_links where user_id = auth.uid()') = 2, 'chính chủ thấy đủ liên kết');

select set_config('request.jwt.claim.sub', :admin, false);
select t.ok(t.count('select * from public.profile_rieng') = 0, 'quản trị không đọc được bảng riêng');
select t.ok(t.count('select * from public.activity_log where entity_type = ''profiles'' and (old_data::text || coalesce(new_data::text, '''')) ~ ''098[78]''') = 0, 'nhật ký không còn số điện thoại');
select t.ok((select array_agg(kind) = array['link'] from public.profile_links where user_id = :gv), 'file hồ sơ đã ẩn, trang cá nhân vẫn hiện');
select t.ok(public.ho_so_cv(:gv) = '{"nguon":"rieng","cv":{}}', 'hồ sơ nghề nghiệp đã ẩn');

select set_config('request.jwt.claim.sub', :gv, false);
select public.dat_ai_thay('phone', true), public.dat_ai_thay('cv', true);
select t.ok((select phone = '0988' from public.profiles where id = :gv) and (select not gia_tri ? 'phone' from public.profile_rieng), 'mở lại thì số hiện lại');
select set_config('request.jwt.claim.sub', :admin, false);
select t.ok(public.ho_so_cv(:gv) #>> '{cv,education,0,school}' = 'UEB', 'mở lại hồ sơ nghề nghiệp');

-- Chủ Common Workspace: ẩn trên UEB không làm mất dữ liệu bên đó, đồng bộ vẫn chạy hai chiều.
select set_config('request.jwt.claim.sub', :chu, false);
select public.dat_ai_thay('phone', false);
reset role;
select t.ok((select phone = '0900' from cw.member_profiles where user_id = :chu2), 'ẩn số không xóa số bên Common Workspace');
update cw.member_profiles set phone = '0901', bio = 'GT2' where user_id = :chu2;
select t.ok((select phone is null and bio = 'GT2' from public.profiles where id = :chu) and (select gia_tri ->> 'phone' = '0901' from public.profile_rieng where user_id = :chu), 'Common Workspace sang ô riêng');
set role authenticated;
select public.luu_lien_he('0902', null, 'GT3');
reset role;
select t.ok((select phone = '0902' and bio = 'GT3' from cw.member_profiles where user_id = :chu2), 'ô riêng sang Common Workspace');
set role authenticated;
select public.dat_ai_thay('cv', true);
select t.ok(public.ho_so_cv(:chu) ->> 'nguon' = 'cw', 'chính chủ vẫn biết dữ liệu ở Common Workspace');
select set_config('request.jwt.claim.sub', :gv, false);
select t.ok(public.ho_so_cv(:chu) #>> '{cv,experience,0,title}' = 'Mới' and not public.ho_so_cv(:chu) -> 'cv' ? 'cover_path', 'chủ tự mở thì đồng nghiệp xem được');
reset role;
