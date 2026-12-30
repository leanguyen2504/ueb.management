-- Sơ đồ việc: quyền sửa nhánh, việc và nhánh cùng nhóm, xóa nhánh không xóa việc, việc lặp lại giữ nhánh.
\set ON_ERROR_STOP 1
\set thuky '''00000000-0000-0000-0000-0000000000c1'''
\set tv2 '''00000000-0000-0000-0000-0000000000d2'''
\set g1 '''10000000-0000-0000-0000-000000000001'''

set role authenticated;
select set_config('request.jwt.claim.sub', :thuky, false);
insert into public.groups (id, name, kind) values ('2c5d0000-0000-0000-0000-00000000000a', 'Nhóm khác sơ đồ', 'project');
insert into public.task_branches (group_id, name, sort) values (:g1, 'Coi thi', 1), ('2c5d0000-0000-0000-0000-00000000000a', 'Nhánh nhóm khác', 1);
insert into public.tasks (id, group_id, title, due_date, repeat_rule)
values ('2c5d0000-0000-0000-0000-000000000001', :g1, 'Việc sơ đồ', '2030-01-07', 'weekly');
insert into public.task_branch_items (task_id, branch_id, step)
select '2c5d0000-0000-0000-0000-000000000001', id, 3 from public.task_branches where name = 'Coi thi';
select t.denied($$update public.task_branch_items set branch_id = (select id from public.task_branches where name = 'Nhánh nhóm khác') where task_id = '2c5d0000-0000-0000-0000-000000000001'$$, 'không xếp việc vào nhánh của nhóm khác');
update public.tasks set status = 'done' where id = '2c5d0000-0000-0000-0000-000000000001';
select t.ok(t.count($$select * from public.task_branch_items i join public.tasks t on t.id = i.task_id where t.title = 'Việc sơ đồ' and i.step = 3$$) = 2, 'lần kế tiếp nằm cùng nhánh');

-- Tạo cả sơ đồ: nhiều việc trong một lệnh, rồi xếp hết vào nhánh trong một lệnh.
insert into public.tasks (id, group_id, title, assignee_id, due_date) values
  ('2c5d0000-0000-0000-0000-000000000011', :g1, 'Sơ đồ hàng loạt 1', :tv2, '2030-01-07'),
  ('2c5d0000-0000-0000-0000-000000000012', :g1, 'Sơ đồ hàng loạt 2', null, null);
insert into public.task_branch_items (task_id, branch_id, step)
select v.id::uuid, b.id, v.step from public.task_branches b, (values ('2c5d0000-0000-0000-0000-000000000011', 4), ('2c5d0000-0000-0000-0000-000000000012', 5)) v(id, step) where b.name = 'Coi thi';
select t.ok(t.count($$select * from public.task_branch_items i join public.tasks t on t.id = i.task_id where t.title like 'Sơ đồ hàng loạt%'$$) = 2, 'tạo nhiều việc và xếp nhánh cùng lúc');

select set_config('request.jwt.claim.sub', :tv2, false);
select t.ok(t.count($$select * from public.task_branches where name = 'Coi thi'$$) = 1, 'thành viên xem được nhánh');
select t.ok(t.count($$select * from public.task_branches where name = 'Nhánh nhóm khác'$$) = 0, 'không xem nhánh của nhóm mình không tham gia');
select t.denied($$insert into public.task_branches (group_id, name) values ('10000000-0000-0000-0000-000000000001', 'Lén')$$, 'không có quyền Sửa thì không thêm nhánh');

select set_config('request.jwt.claim.sub', :thuky, false);
delete from public.task_branches where name = 'Coi thi';
select t.ok(t.count($$select * from public.tasks where title = 'Việc sơ đồ'$$) = 2, 'xóa nhánh không xóa việc');
reset role;
