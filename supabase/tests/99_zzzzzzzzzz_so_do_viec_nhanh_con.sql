-- Nhánh con: cùng nhóm, một cấp; bỏ nhánh lớn thì nhánh con thành nhánh lớn.
\set ON_ERROR_STOP 1
\set thuky '''00000000-0000-0000-0000-0000000000c1'''
\set tv2 '''00000000-0000-0000-0000-0000000000d2'''
\set g1 '''10000000-0000-0000-0000-000000000001'''
set role authenticated;
select set_config('request.jwt.claim.sub', :thuky, false);
insert into public.groups (id, name, kind) values ('2c5e0000-0000-0000-0000-00000000000a', 'Nhóm khác nhánh con', 'project');
insert into public.task_branches (group_id, name) values (:g1, 'NC lớn'), ('2c5e0000-0000-0000-0000-00000000000a', 'NC nhóm khác');
insert into public.task_branches (group_id, name, parent_id) select :g1, 'NC con', id from public.task_branches where name = 'NC lớn';
do $$
declare v text;
begin
  foreach v in array array['NC con', 'NC nhóm khác'] loop
    begin
      insert into public.task_branches (group_id, name, parent_id)
      select '10000000-0000-0000-0000-000000000001', 'NC sai', id from public.task_branches where name = v;
      raise exception 'gắn được nhánh con vào %', v;
    exception when invalid_parameter_value then null; end;
  end loop;
end $$;
delete from public.task_branches where name = 'NC lớn';
select t.ok((select parent_id is null from public.task_branches where name = 'NC con'), 'bỏ nhánh lớn, nhánh con vẫn còn');

-- Chỉ có quyền Tạo: thêm được nhánh, xếp việc mình tạo, không xếp việc người khác tạo, không sửa nhánh, không gỡ nhánh đang có việc.
insert into public.groups (id, name, kind) values ('2c5e0000-0000-0000-0000-00000000000b', 'Nhóm chỉ quyền tạo', 'project');
insert into public.group_members (group_id, user_id, can_view, can_create, can_edit) values ('2c5e0000-0000-0000-0000-00000000000b', :tv2, true, true, false);
insert into public.tasks (id, group_id, title) values ('2c5e0000-0000-0000-0000-000000000001', '2c5e0000-0000-0000-0000-00000000000b', 'NC việc người khác');
select set_config('request.jwt.claim.sub', :tv2, false);
insert into public.task_branches (group_id, name, procedure_key) values ('2c5e0000-0000-0000-0000-00000000000b', 'NC tự tạo', 'du-tru'), ('2c5e0000-0000-0000-0000-00000000000b', 'NC trống', null);
insert into public.tasks (id, group_id, title) values ('2c5e0000-0000-0000-0000-000000000002', '2c5e0000-0000-0000-0000-00000000000b', 'NC việc của mình');
insert into public.task_branch_items (task_id, branch_id, step) select '2c5e0000-0000-0000-0000-000000000002', id, 1 from public.task_branches where name = 'NC tự tạo';
select t.denied($$insert into public.task_branch_items (task_id, branch_id, step) select '2c5e0000-0000-0000-0000-000000000001', id, 1 from public.task_branches where name = 'NC tự tạo'$$, 'chỉ có quyền Tạo thì không xếp việc người khác tạo');
update public.task_branches set name = 'NC đổi tên' where name = 'NC tự tạo';
delete from public.task_branches where name in ('NC tự tạo', 'NC trống');
select t.ok(t.count($$select * from public.task_branches where name = 'NC tự tạo'$$) = 1, 'không sửa, không gỡ nhánh đang có việc');
select t.ok(t.count($$select * from public.task_branches where name = 'NC trống'$$) = 0, 'gỡ được nhánh trống của mình');
reset role;
