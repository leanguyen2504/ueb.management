-- Tìm kiếm không dấu: bỏ dấu đúng, khớp trên từng bảng, không lộ dòng RLS đang ẩn, khách không gọi được.
\set ON_ERROR_STOP 1
\set tv1 '''00000000-0000-0000-0000-0000000000d1'''
\set tv2 '''00000000-0000-0000-0000-0000000000d2'''
reset role;
-- normalize() chỉ chạy trên CSDL UTF8 (Supabase và CI đều là UTF8).
\ir ../migrations/20261225200001_tim_khong_dau.sql

select t.ok(public.bo_dau('Tuyển sinh ĐÀO TẠO Ưỡng Ỹ') = 'tuyen sinh dao tao uong y', 'bỏ dấu chữ thường và chữ hoa');
select t.ok(public.bo_dau(normalize('Trần Thu Bình', NFD)) = 'tran thu binh', 'bỏ dấu cả chữ dạng tổ hợp');

-- Việc trong mục Cá nhân của người khác vẫn không thấy khi tìm.
set role authenticated;
select set_config('request.jwt.claim.sub', :tv1, false);
select public.my_personal_group() as pg \gset
insert into public.tasks (group_id, title, assignee_id, created_by) values (:'pg', 'TKD Tuyển sinh riêng', :tv1, :tv1);
select t.ok(t.count($$select 1 from public.tasks r where r.tim_khong_dau like '%tkd tuyen sinh%'$$) = 1, 'chủ việc tìm không dấu thấy việc của mình');
select t.ok(t.count($$select 1 from public.profiles r where r.tim_khong_dau is not null$$) = t.count('select 1 from public.profiles'), 'mọi hồ sơ xem được đều tìm được');
select count(r.tim_khong_dau) from public.groups r;
select count(r.tim_khong_dau) from public.events r;
select count(r.tim_khong_dau) from public.calendar_events r;
select count(r.tim_khong_dau) from public.meeting_records r;
select count(r.tim_khong_dau) from public.meeting_items r;
select set_config('request.jwt.claim.sub', :tv2, false);
select t.ok(t.count($$select 1 from public.tasks r where r.tim_khong_dau like '%tkd tuyen sinh%'$$) = 0, 'người khác không tìm ra việc riêng');
set role anon;
select t.denied($$select public.bo_dau('x')$$, 'khách không gọi được bo_dau');
reset role;
