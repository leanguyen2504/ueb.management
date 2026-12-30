-- Nghiên cứu và hồ sơ: đồng nghiệp lưu ở UEB, chủ Common Workspace lưu ở Common Workspace.
\set ON_ERROR_STOP 1
\set admin '''00000000-0000-0000-0000-00000000000a'''
\set gv '''00000000-0000-0000-0000-00000000ca01'''
\set chu '''00000000-0000-0000-0000-00000000ca02'''
\set chu2 '''00000000-0000-0000-0000-00000000ca03'''
insert into auth.users (id, email) values (:gv, 'luu.gv@vnu.edu.vn'), (:chu, 'luu.chu@vnu.edu.vn');
insert into auth.users (id, email) values (:chu2, 'luu.chu2@vnu.edu.vn');
-- Bản rút gọn của schema cw.
create table cw.workspace_members (user_id uuid, role text);
alter table cw.member_profiles add column display_name text, add column job_title text, add column phone text, add column bio text,
  add column cv jsonb not null default '{}', add column created_at timestamptz default now(), add column updated_at timestamptz default now();
create or replace function cw_private.person_user_ids(p_user uuid) returns uuid[] language sql stable as $$
  select case when p_user in ('00000000-0000-0000-0000-00000000ca02', '00000000-0000-0000-0000-00000000ca03')
    then array['00000000-0000-0000-0000-00000000ca02', '00000000-0000-0000-0000-00000000ca03']::uuid[] else array[p_user] end $$;
insert into cw.workspace_members values (:chu, 'owner'), (:chu2, 'manager'), (:gv, 'viewer');
insert into cw.member_profiles (user_id, display_name, job_title, cv) values (:chu, 'Trống', null, '{}'),
  (:chu2, 'Chủ', 'Nghề A', '{"cover_path":"x","experience":[{"id":"e1","title":"Cũ","org":"O","logo_path":"giu"}]}');
select private.noi_ho_so_cw();

set role authenticated;
-- Đồng nghiệp: lưu ở UEB.
select set_config('request.jwt.claim.sub', :gv, false);
select t.ok(not public.cw_la_chinh(), 'người xem Workspace vẫn lưu ở UEB');
insert into public.research_items (id, title, format) values ('00000000-0000-0000-0000-0000000ca0f1', 'Bài của GV', 'article_vn');
insert into public.research_sections (research_id, key, title) values ('00000000-0000-0000-0000-0000000ca0f1', 'k', 'Mở đầu');
update public.research_sections set content = 'abc', status = 'draft' where key = 'k';
select t.ok(t.count('select * from public.research_sections where content = ''abc''') = 1, 'sửa được mục của mình');
select t.denied('delete from public.research_items', 'không xóa được công trình');
select t.denied('update public.research_items set owner_id = owner_id', 'không đổi được chủ');
select public.luu_ho_so_cv('education', '{"school":"UEB","degree":null}');
select public.luu_ho_so_cv('skills', '["Stata"]');
select t.ok(public.ho_so_cv(:gv) #>> '{cv,education,0,school}' = 'UEB' and public.ho_so_cv(:gv) ->> 'nguon' = 'ueb', 'thêm học vấn ở UEB');
select t.denied('select * from public.profile_cv', 'không đọc thẳng bảng hồ sơ');
select t.denied('select public.luu_ho_so_cv(''cover_path'', ''{}'')', 'không ghi mục lạ');
select t.ok(public.ho_so_cv(:chu) = '{"nguon":"rieng","cv":{}}', 'không xem được hồ sơ Common Workspace của người khác');

select set_config('request.jwt.claim.sub', :admin, false);
select t.ok(t.count('select * from public.research_items') + t.count('select * from public.research_sections') = 0, 'quản trị không xem được công trình của người khác');
select t.ok(public.ho_so_cv(:gv) #>> '{cv,skills,0}' = 'Stata', 'đồng nghiệp xem được hồ sơ');

-- Chủ Common Workspace: lưu ở Common Workspace, kể cả khi hồ sơ nằm ở email liên kết.
select set_config('request.jwt.claim.sub', :chu, false);
select t.ok(public.cw_la_chinh(), 'chủ lưu ở Common Workspace');
select t.denied('insert into public.research_items (title, format) values (''Bài'', ''article_vn'')', 'chủ không lưu công trình ở UEB');
select public.luu_ho_so_cv('experience', '{"id":"e1","title":"Mới"}');
select t.denied('select public.xoa_muc_ho_so_cv(''experience'', ''e1'')', 'chủ xóa mục bên Common Workspace');
update public.profiles set position = 'Giảng viên' where id = :chu;
reset role;
select t.ok((select cv #>> '{experience,0,title}' = 'Mới' and cv #>> '{experience,0,logo_path}' = 'giu' and cv ? 'cover_path' from cw.member_profiles where user_id = :chu2), 'sửa thẳng Common Workspace, giữ logo');
select t.ok((select job_title = 'Giảng viên' and display_name = 'Chủ' from cw.member_profiles where user_id = :chu2), 'UEB sang Common Workspace, chỉ ô vừa đổi');
update cw.member_profiles set phone = '0900', bio = 'GT' where user_id = :chu2;
select t.ok((select phone = '0900' and bio = 'GT' and position = 'Giảng viên' and full_name <> 'Chủ' from public.profiles where id = :chu), 'Common Workspace sang UEB');
update cw.member_profiles set phone = '0911' where user_id = :chu;
select t.ok((select phone = '0900' from public.profiles where id = :chu), 'hồ sơ phụ không chép sang');

set role authenticated;
select set_config('request.jwt.claim.sub', :gv, false);
select public.xoa_muc_ho_so_cv('education', public.ho_so_cv(:gv) #>> '{cv,education,0,id}');
select t.ok(public.ho_so_cv(:gv) #> '{cv,education}' = '[]', 'đồng nghiệp xóa mục của mình');
reset role;
