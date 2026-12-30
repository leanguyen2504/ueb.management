-- Tin nhắn nội bộ: chỉ người trong hội thoại đọc được; khung nhận tài liệu lưu đúng không gian rồi khóa.
\set ON_ERROR_STOP 1
\set admin '''00000000-0000-0000-0000-00000000000a'''
\set tv1 '''00000000-0000-0000-0000-0000000000d1'''
\set tv2 '''00000000-0000-0000-0000-0000000000d2'''
\set thuky2 '''00000000-0000-0000-0000-0000000000c2'''

reset role;
create temp table s (k text primary key, v text);
grant all on s to authenticated;
insert into public.groups (id, name, kind) select '00000000-0000-0000-0000-00000000c4a7', 'Không gian chat thử', kind from public.groups limit 1;
insert into public.group_members (group_id, user_id, can_view, can_upload) values ('00000000-0000-0000-0000-00000000c4a7', :tv2, true, true)
  on conflict (group_id, user_id) do update set can_view = true, can_upload = true;
delete from public.group_members where group_id = '00000000-0000-0000-0000-00000000c4a7' and user_id = :tv1;
update public.profiles set is_active = true where id in (:tv1, :tv2, :thuky2);

set role authenticated;
select set_config('request.jwt.claim.sub', :tv1, false);
insert into s values ('t', public.chat_open_direct(:tv2)::text);
select t.ok(public.chat_open_direct(:tv2)::text = (select v from s where k = 't'), 'mở lại đúng hội thoại cũ');
select t.denied(format('select public.chat_open_direct(%L)', :tv1), 'nhắn cho chính mình');
insert into public.chat_messages (thread_id, body) select v::uuid, 'Chào' from s where k = 't';
insert into public.chat_messages (thread_id, file_path, file_name, file_size)
  select v::uuid, v || '/' || :tv1 || '/x/a.pdf', 'a.pdf', 10 from s where k = 't';
select t.denied(format($$insert into public.chat_messages (thread_id, file_path, file_name) values (%L, %L, 'b.pdf')$$, v, v || '/' || :tv2 || '/x/b.pdf'), 'gắn tệp trong thư mục người khác') from s where k = 't';
select t.denied(format($$insert into public.chat_messages (thread_id, sender_id, body) values (%L, %L, 'giả')$$, v, :tv2), 'gửi tin mang tên người khác') from s where k = 't';
select t.denied(format($$insert into public.chat_messages (thread_id, body) values (%L, '  ')$$, v), 'tin trống') from s where k = 't';
select t.ok(public.chat_unread_total() = 0, 'tin của mình không tính là chưa đọc');

select set_config('request.jwt.claim.sub', :tv2, false);
select t.ok(public.chat_unread_total() = 2, 'người nhận có 2 tin chưa đọc');
select t.ok((select count(*) = 1 and max(last_text) = 'Tệp: a.pdf' and max(unread) = 2 from public.chat_inbox()), 'danh sách hội thoại của người nhận');
select public.chat_mark_read(v::uuid) from s where k = 't';
select t.ok(public.chat_unread_total() = 0, 'đọc xong thì hết số chưa đọc');
select t.ok(exists (select 1 from public.chat_spaces() where id = '00000000-0000-0000-0000-00000000c4a7'), 'chọn được không gian mình có quyền tải tài liệu');

-- Người ngoài, kể cả quản trị.
select set_config('request.jwt.claim.sub', :admin, false);
select t.ok((select count(*) from public.chat_messages) = 0 and (select count(*) from public.chat_threads) = 0, 'quản trị không đọc được tin của người khác');
select t.denied(format($$insert into public.chat_messages (thread_id, body) values (%L, 'chen vào')$$, v), 'người ngoài gửi vào hội thoại') from s where k = 't';
select t.denied(format('select public.chat_recall(id) from (select %L::uuid id) x', gen_random_uuid()), 'thu hồi tin không phải của mình');

-- Khung nhận tài liệu.
select set_config('request.jwt.claim.sub', :tv1, false);
select t.ok(not exists (select 1 from public.chat_spaces() where id = '00000000-0000-0000-0000-00000000c4a7'), 'không thấy không gian mình không có quyền');
select t.denied(format($$select public.chat_request_files(%L, '00000000-0000-0000-0000-00000000c4a7', null)$$, v), 'gửi khung vào không gian mình không có quyền') from s where k = 't';
select set_config('request.jwt.claim.sub', :tv2, false);
insert into s select 'r', public.chat_request_files(v::uuid, '00000000-0000-0000-0000-00000000c4a7', 'Gửi giúp mình')::text from s where k = 't';
select t.ok(not private.chat_can_drop('00000000-0000-0000-0000-00000000c4a7/' || v || '/x/kq.pdf'), 'người tạo khung không tự thả') from s where k = 'r';
select set_config('request.jwt.claim.sub', :admin, false);
select t.ok(not private.chat_can_drop('00000000-0000-0000-0000-00000000c4a7/' || v || '/x/kq.pdf'), 'người ngoài hội thoại không thả được') from s where k = 'r';
select set_config('request.jwt.claim.sub', :tv1, false);
select t.ok(private.chat_can_drop('00000000-0000-0000-0000-00000000c4a7/' || v || '/x/kq.pdf'), 'người kia thả được tệp') from s where k = 'r';
select t.ok(not private.chat_can_drop('00000000-0000-0000-0000-00000000c4a8/' || v || '/x/kq.pdf'), 'không thả được vào không gian khác') from s where k = 'r';
select t.denied(format($$select public.chat_drop_files(%L, '[{"path":"00000000-0000-0000-0000-00000000c4a8/x/kq.pdf","name":"kq.pdf","size":5}]')$$, v), 'đường dẫn ngoài khung') from s where k = 'r';
select t.denied($$insert into public.group_files (group_id, url) values ('00000000-0000-0000-0000-00000000c4a7', 'https://x.vn/a')$$, 'người thả vẫn không có quyền trực tiếp vào không gian');
select public.chat_drop_files(v::uuid, jsonb_build_array(jsonb_build_object('path', '00000000-0000-0000-0000-00000000c4a7/' || v || '/x/kq.pdf', 'name', 'Kết quả.pdf', 'size', 5))) from s where k = 'r';
select t.ok(auth.uid() = :tv1, 'phiên của người thả giữ nguyên');
select t.ok(not private.chat_can_drop('00000000-0000-0000-0000-00000000c4a7/' || v || '/x/kq2.pdf'), 'nhận xong thì khóa kho') from s where k = 'r';
select t.denied(format($$select public.chat_drop_files(%L, '[{"path":"00000000-0000-0000-0000-00000000c4a7/%s/x/kq2.pdf","name":"kq2.pdf","size":5}]')$$, v, v), 'thả lần hai vào khung đã khóa') from s where k = 'r';
select t.ok((select count(*) from public.group_files where group_id = '00000000-0000-0000-0000-00000000c4a7') = 0, 'người thả không xem được tài liệu của không gian');
select set_config('request.jwt.claim.sub', :tv2, false);
select t.ok((select count(*) = 1 and max(label) = 'Kết quả' and bool_and(created_by = :tv2) from public.group_files where group_id = '00000000-0000-0000-0000-00000000c4a7'), 'tài liệu vào đúng không gian, đứng tên người nhận');
select t.ok(exists (select 1 from public.notifications where kind = 'chat' and user_id = :tv2), 'người nhận có thông báo');
select t.denied(format('select public.chat_recall(%L)', v), 'thu hồi khung đã nhận tài liệu') from s where k = 'r';

-- Mất quyền giữa chừng: khung không lưu được nữa.
insert into s select 'r2', public.chat_request_files(v::uuid, '00000000-0000-0000-0000-00000000c4a7', null)::text from s where k = 't';
reset role;
update public.group_members set can_upload = false where group_id = '00000000-0000-0000-0000-00000000c4a7' and user_id = :tv2;
set role authenticated;
select set_config('request.jwt.claim.sub', :tv1, false);
select t.denied(format($$select public.chat_drop_files(%L, '[{"path":"00000000-0000-0000-0000-00000000c4a7/%s/x/k.pdf","name":"k.pdf","size":5}]')$$, v, v), 'người nhận đã mất quyền tải tài liệu') from s where k = 'r2';
select t.ok(auth.uid() = :tv1, 'phiên giữ nguyên sau khi bị từ chối');

-- Thu hồi tệp, xóa hội thoại phía mình, nhóm chat.
select t.ok((select public.chat_recall(id) from public.chat_messages where file_name = 'a.pdf') like '%/x/a.pdf', 'thu hồi trả về đường dẫn tệp cũ');
select t.ok(not exists (select 1 from public.chat_messages where file_name = 'a.pdf'), 'thu hồi thì không còn thông tin tệp');
select public.chat_clear(v::uuid) from s where k = 't';
select t.ok((select count(*) from public.chat_inbox()) = 0 and (select count(*) from public.chat_messages) = 0, 'xóa hội thoại phía mình');
select t.denied(format($$select public.chat_create_group('Nhóm', array[%L]::uuid[])$$, :tv2), 'nhóm chỉ có hai người');
insert into s values ('g', public.chat_create_group('Nhóm thử', array[:tv2, :thuky2]::uuid[])::text);
select set_config('request.jwt.claim.sub', :tv2, false);
select t.ok((select count(*) from public.chat_messages) > 0, 'người kia vẫn còn tin cũ');
select public.chat_leave(v::uuid) from s where k = 'g';
select t.ok(not exists (select 1 from public.chat_threads where kind = 'group'), 'rời nhóm thì không xem được nữa');
set role anon;
select t.denied('select 1 from public.chat_messages', 'khách chưa đăng nhập đọc tin');
reset role;
select 'OK: kiểm thử tin nhắn' as ket_qua;
