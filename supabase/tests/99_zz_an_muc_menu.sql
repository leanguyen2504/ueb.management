-- Mục ẩn trong menu: mỗi người chỉ đọc và ghi được dòng của mình.
do $$
declare a uuid; b uuid; n int;
begin
  select id into a from public.profiles where is_active order by id limit 1;
  select id into b from public.profiles where is_active and id <> a order by id limit 1;
  if a is null or b is null then raise exception 'thiếu tài khoản mẫu'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', a::text, true);
  set local role authenticated;
  insert into public.menu_an (user_id, muc) values (a, '{/core}') on conflict (user_id) do update set muc = excluded.muc;
  begin
    insert into public.menu_an (user_id, muc) values (b, '{/core}');
    raise exception 'ghi được dòng của người khác';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', b::text, true);
  select count(*) into n from public.menu_an;
  if n <> 0 then raise exception 'đọc được dòng của người khác'; end if;
  reset role;
end $$;
