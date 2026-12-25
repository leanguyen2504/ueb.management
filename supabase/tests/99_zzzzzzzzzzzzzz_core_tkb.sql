-- Kiểm thử bảng xếp lịch nháp theo học kỳ: chỉ chủ xem và sửa được.
\set ON_ERROR_STOP 1
\set tv1 '''00000000-0000-0000-0000-0000000000d1'''
\set tv2 '''00000000-0000-0000-0000-0000000000d2'''
set role authenticated;
select set_config('request.jwt.claim.sub', :tv1, false);
insert into public.core_tkb (term, title, weekday, starts, ends) values ('2026-2027-2', 'TKB thử', 2, '07:00', '09:50');
update public.core_tkb set kind = 'tro_giang' where title = 'TKB thử';
select t.ok((select kind = 'tro_giang' and user_id = auth.uid() from public.core_tkb where title = 'TKB thử'), 'chủ thêm và xếp được lớp nháp');
select t.denied($$insert into public.core_tkb (term, title, weekday, starts, ends) values ('2026-2027-2', 'Sai giờ', 2, '10:00', '09:00')$$, 'giờ kết thúc trước giờ bắt đầu');
select t.denied($$insert into public.core_tkb (term, title) values ('kỳ 2', 'Sai kỳ')$$, 'mã học kỳ sai');
select set_config('request.jwt.claim.sub', :tv2, false);
select t.ok((select count(*) = 0 from public.core_tkb), 'người khác không thấy bảng nháp');
update public.core_tkb set title = 'Sửa trộm';
delete from public.core_tkb;
select t.denied(format('insert into public.core_tkb (user_id, term, title) values (%L, %L, %L)', '00000000-0000-0000-0000-0000000000d1', '2026-2027-2', 'Thêm hộ'), 'thêm vào bảng của người khác');
select set_config('request.jwt.claim.sub', :tv1, false);
select t.ok((select count(*) = 1 from public.core_tkb where title = 'TKB thử'), 'người khác không sửa, xoá được');
delete from public.core_tkb;
reset role;
