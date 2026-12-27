-- Kiểm thử thông báo khẩn: mã Jira nguy cơ cao không đạt vào quả chuông mức "gấp".
\set ON_ERROR_STOP 1
\set tv2 '''00000000-0000-0000-0000-0000000000d2'''
\set tv1 '''00000000-0000-0000-0000-0000000000d1'''

reset role;
begin;
insert into public.jira_accounts (user_id, jira_username) values (:tv2, 'thu')
  on conflict (user_id) do update set jira_username = 'thu';
insert into public.jira_issues (user_id, issue_key, summary, issue_type, status_category, is_assignee, has_my_worklog, due_date, my_last_comment_at, my_attachment_count, reopen_count, custom, last_comment) values
  (:tv2, 'NC-1', 'Người khác giữ, quá hạn', 'Work', 'indeterminate', false, true, current_date - 5, now(), 1, 0, '{}', null),
  (:tv2, 'NC-2', 'Sát hạn thiếu file', 'Work', 'indeterminate', false, true, current_date + 2, now(), 0, 0, '{}', null),
  (:tv2, 'NC-3', 'Bị trừ điểm', 'Work', 'indeterminate', true, true, current_date + 60, now(), 1, 0, '{"Trừ 0.5": "ai.do, thu", "Trừ 0.5 lần 2": "thu"}', null),
  (:tv2, 'NC-4', 'Trừ điểm người khác', 'Work', 'indeterminate', true, true, current_date + 60, now(), 1, 0, '{"Trừ 0.5": "thu.ha"}', null),
  (:tv2, 'NC-5', 'Đã xong', 'Work', 'done', true, true, current_date - 5, null, 0, 2, '{}', null),
  (:tv2, 'NC-6', 'Báo cáo công việc hàng ngày', 'Work', 'indeterminate', true, true, current_date + 1, null, 0, 0, '{}', null),
  (:tv2, 'NC-7', 'Chỉ theo dõi', 'Work', 'indeterminate', false, false, current_date - 5, null, 0, 1, '{}', null),
  (:tv2, 'NC-8', 'Bot chưa đạt', 'Work', 'indeterminate', true, false, current_date + 60, now(), 1, 0, '{}', '{"author":" Jira Assistant","body":"h3. (x) Không đạt"}'),
  (:tv2, 'NC-9', 'Bot đạt', 'Work', 'indeterminate', true, false, current_date + 60, now(), 1, 0, '{}', '{"author":"Jira Assistant","body":"h3. (/) Đạt\n(Quy ước: (/) đạt · (x) không đạt)"}'),
  (:tv2, 'NC-10', 'Chưa có dữ liệu file', 'Work', 'indeterminate', false, true, current_date + 2, now(), null, 0, '{}', null);

set local role authenticated;
select set_config('request.jwt.claim.sub', :tv2, true);
select t.ok((select array_agg(split_part(ref_key, ':', 2) order by ref_key) from public.my_alerts() where ref_key like 'jira-nguy-co:NC-%' and level = 'gap')
  = array['NC-1', 'NC-2', 'NC-3', 'NC-8'], 'chỉ nhắc khẩn đúng mã nguy cơ cao');
select t.ok(t.count($$select * from public.my_alerts() where ref_key like 'jira-nguy-co:NC-3:%' and body like '%(2 lần)%'$$) = 1, 'đếm đúng số lần bị trừ');
insert into public.alert_dismissals (ref_key) select ref_key from public.my_alerts() where ref_key like 'jira-nguy-co:NC-2:%';
select t.ok(t.count($$select * from public.my_alerts() where ref_key like 'jira-nguy-co:NC-2:%'$$) = 0, 'gỡ thì hết nhắc');
reset role;
update public.jira_issues set reopen_count = 1 where user_id = :tv2 and issue_key = 'NC-2';
set local role authenticated;
select t.ok(t.count($$select * from public.my_alerts() where ref_key like 'jira-nguy-co:NC-2:%'$$) = 1, 'có lý do mới thì nhắc lại');
select set_config('request.jwt.claim.sub', :tv1, true);
select t.ok(t.count($$select * from public.my_alerts() where ref_key like 'jira-nguy-co:NC-%'$$) = 0, 'người khác không thấy');
rollback;
