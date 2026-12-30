-- Bảo vệ dữ liệu: chặn xóa hàng loạt, khôi phục, tự kiểm tra.
\set ON_ERROR_STOP 1
\set admin '''00000000-0000-0000-0000-00000000000a'''
\set truong '''00000000-0000-0000-0000-00000000ba01'''
insert into auth.users (id, email) values (:truong, 'baove.truong@vnu.edu.vn');

set role authenticated;
select set_config('request.jwt.claim.sub', :admin, false);
insert into public.groups (name, kind) values ('Tổ bảo vệ', 'other');
select set_config('t.g', (select id from public.groups where name = 'Tổ bảo vệ')::text, false);
insert into public.group_members (group_id, user_id, is_manager) values (current_setting('t.g')::uuid, :truong, true);

select set_config('request.jwt.claim.sub', :truong, false);
insert into public.tasks (group_id, title) select current_setting('t.g')::uuid, 'BV ' || i from generate_series(1, 40) i;
select t.denied(format('delete from public.tasks where group_id = %L', current_setting('t.g')), 'chặn xóa 40 việc cùng lúc');
select t.ok(t.count('select * from public.tasks where title like ''BV %''') = 40, 'việc còn nguyên');
select t.denied('truncate public.tasks', 'không truncate được');
select t.denied('select public.admin_khoi_phuc(1)', 'người thường không khôi phục được');
select t.denied('select * from public.admin_kiem_tra_bao_ve()', 'người thường không xem được kiểm tra');

-- Xóa một việc rồi khôi phục.
delete from public.tasks where title = 'BV 1';
select set_config('request.jwt.claim.sub', :admin, false);
select t.denied(format('delete from public.tasks where group_id = %L', current_setting('t.g')), 'quản trị cũng bị chặn xóa hàng loạt');
select set_config('t.log', (select max(id) from public.activity_log where action = 'delete' and entity_type = 'tasks')::text, false);
select t.ok((public.admin_khoi_phuc(current_setting('t.log')::bigint) ->> 'xong')::int = 1, 'khôi phục một việc');
select t.ok(t.count('select * from public.tasks where title = ''BV 1''') = 1, 'việc đã có lại');
select t.denied(format('select public.admin_khoi_phuc(%s)', current_setting('t.log')), 'không khôi phục hai lần');

-- Xóa không gian có hơn 30 việc: xóa kéo theo không bị chặn, khôi phục lấy lại tất cả.
select set_config('t.con', public.create_subgroup(current_setting('t.g')::uuid, 'Không gian BV', null, null)::text, false);
insert into public.tasks (group_id, title) select current_setting('t.con')::uuid, 'Con ' || i from generate_series(1, 35) i;
select t.ok(public.request_delete('group', current_setting('t.con')::uuid) = 'deleted', 'xóa không gian 35 việc');
select t.ok(t.count('select * from public.tasks where title like ''Con %'' and group_id = ''' || current_setting('t.con') || '''') = 0, 'việc mất theo');
select set_config('t.log', (select max(id) from public.activity_log where action = 'delete' and entity_type = 'groups')::text, false);
select public.admin_khoi_phuc(current_setting('t.log')::bigint);
select t.ok(t.count('select * from public.groups where id = ''' || current_setting('t.con') || '''') = 1, 'không gian có lại');
select t.ok(t.count('select * from public.tasks where group_id = ''' || current_setting('t.con') || '''') = 35, '35 việc có lại');
select t.ok(not exists (select 1 from public.admin_kiem_tra_bao_ve() where not dat), 'mọi kiểm tra đều đạt');
reset role;
