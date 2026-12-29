-- Bộ chỉ số giảng viên: khung chỉ quản trị viên sửa; dữ liệu cá nhân chỉ chủ xem và sửa.
do $$
declare a uuid; b uuid; n int;
begin
  select id into a from public.profiles where is_active and system_role::text not in ('admin') order by id limit 1;
  select id into b from public.profiles where is_active and id <> a order by id limit 1;
  if a is null or b is null then raise exception 'thiếu tài khoản mẫu'; end if;
  insert into public.gv_khung (key, kind, title) values ('t1', 'chi_so', 'Thử');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  set local role authenticated;
  insert into public.gv_ma_jira (issue_key, nhom) values ('ABC-1', '1');
  insert into public.gv_diem (tuan, chi_so, diem) values ('2026-12-19', 't1', 80);
  begin
    insert into public.gv_ma_jira (user_id, issue_key, nhom) values (b, 'ABC-2', '1');
    raise exception 'ghi được dữ liệu của người khác';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.gv_diem (tuan, chi_so, diem) values ('2026-12-20', 't1', 80);
    raise exception 'nhận tuần không bắt đầu từ thứ 7';
  exception when check_violation then null; end;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', b::text, true);
  select count(*) into n from public.gv_ma_jira;
  if n <> 0 then raise exception 'người khác đọc được mã Jira đã phân nhóm'; end if;
  reset role;
end $$;
