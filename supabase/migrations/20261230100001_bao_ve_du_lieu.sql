-- Bảo vệ dữ liệu: chặn xóa hàng loạt, khôi phục mục đã xóa, tự kiểm tra lỗ hổng phân quyền.

-- 1. Người dùng không bao giờ cần TRUNCATE (bỏ qua RLS), REFERENCES, TRIGGER.
revoke truncate, references, trigger on all tables in schema public from public, anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;

-- 2. Ghi nhật ký thêm cho dữ liệu dùng chung chưa có nhật ký, để khôi phục được khi bị xóa.
drop trigger if exists hc_library_log on public.hc_library;
create trigger hc_library_log after insert or update or delete on public.hc_library for each row execute function private.log_change();
drop trigger if exists hc_procedures_log on public.hc_procedures;
create trigger hc_procedures_log after insert or update or delete on public.hc_procedures for each row execute function private.log_change();
drop trigger if exists staff_directory_log on public.staff_directory;
create trigger staff_directory_log after delete on public.staff_directory for each row execute function private.log_change();

-- 3. Phanh xóa hàng loạt: áp dụng cho MỌI tài khoản đăng nhập, kể cả quản trị (phòng khi tài khoản bị chiếm).
-- Xóa kéo theo (xóa không gian thì việc bên trong mất theo) và lệnh chạy bằng SQL Editor không bị chặn.
create or replace function private.chan_xoa_hang_loat()
returns trigger language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if auth.uid() is null then return null; end if;
  -- Không tính các dòng mất theo vì không gian hoặc việc chứa nó vừa bị xóa.
  select count(*) into n from (select to_jsonb(d) j from da_xoa d) x
   where (x.j ->> 'group_id' is null or exists (select 1 from public.groups g where g.id = (x.j ->> 'group_id')::uuid))
     and (x.j ->> 'task_id' is null or exists (select 1 from public.tasks t where t.id = (x.j ->> 'task_id')::uuid));
  if n > 30 then
    raise exception 'Đã chặn xóa % mục cùng lúc (tối đa 30) để bảo vệ dữ liệu.', n using errcode = '42501';
  end if;
  if n > 0 and (select count(distinct l.at) from public.activity_log l
      where l.actor_id = auth.uid() and l.action = 'delete' and l.at > now() - interval '1 hour') > 60 then
    raise exception 'Bạn đã xóa quá nhiều lần trong một giờ. Hãy thử lại sau.' using errcode = '42501';
  end if;
  return null;
end $$;
revoke all on function private.chan_xoa_hang_loat() from public, anon, authenticated;

create index if not exists activity_log_xoa_idx on public.activity_log (at desc) where action in ('delete', 'restore');

do $$
declare t text;
begin
  foreach t in array array['groups', 'group_members', 'tasks', 'events', 'work_areas', 'meeting_records', 'meeting_items',
    'task_links', 'group_files', 'hc_library', 'hc_procedures', 'staff_directory'] loop
    execute format('drop trigger if exists chan_xoa_hang_loat on public.%I', t);
    execute format('create trigger chan_xoa_hang_loat after delete on public.%I referencing old table as da_xoa
      for each statement execute function private.chan_xoa_hang_loat()', t);
  end loop;
end $$;

-- 4. Khôi phục: lấy lại mục đã xóa từ nhật ký, cùng mọi thứ mất theo trong lần xóa đó.
create or replace function public.admin_khoi_phuc(p_log bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  goc public.activity_log;
  r record;
  cot text;
  n int;
  xong int := 0;
  loi int := 0;
  loi_dau text;
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị hệ thống được khôi phục dữ liệu.' using errcode = '42501';
  end if;
  select * into goc from public.activity_log where id = p_log and action = 'delete';
  if not found then raise exception 'Không tìm thấy mục đã xóa.' using errcode = 'P0002'; end if;
  for r in
    select l.entity_type, l.old_data, b.thu_tu
    from public.activity_log l
    -- Chỉ các bảng này; nhóm trước, rồi tới dữ liệu trong nhóm.
    join unnest(array['groups', 'work_areas', 'group_members', 'tasks', 'events', 'meeting_records', 'meeting_items',
      'task_links', 'group_files', 'hc_library', 'hc_procedures', 'staff_directory']) with ordinality b (ten, thu_tu) on b.ten = l.entity_type
    where l.action = 'delete' and l.at = goc.at and l.actor_id is not distinct from goc.actor_id and l.old_data is not null
    order by b.thu_tu, l.id desc
  loop
    begin
      select string_agg(quote_ident(a.attname), ', ' order by a.attnum) into cot
        from pg_catalog.pg_attribute a
       where a.attrelid = format('public.%I', r.entity_type)::regclass and a.attnum > 0 and not a.attisdropped
         and a.attgenerated = '' and r.old_data ? a.attname::text;
      execute format('insert into public.%1$I (%2$s) overriding system value
        select %2$s from jsonb_populate_record(null::public.%1$I, $1) on conflict do nothing', r.entity_type, cot) using r.old_data;
      get diagnostics n = row_count;
      xong := xong + n;
    exception when others then
      loi := loi + 1;
      loi_dau := coalesce(loi_dau, sqlerrm);
    end;
  end loop;
  if xong = 0 then
    raise exception 'Không khôi phục được: %', coalesce(loi_dau, 'mục này đã có lại rồi hoặc không thuộc loại khôi phục được') using errcode = '22023';
  end if;
  insert into public.activity_log (actor_id, action, entity_type, entity_id, group_id, new_data)
  values (auth.uid(), 'restore', goc.entity_type, goc.entity_id, goc.group_id, jsonb_build_object('log', goc.id, 'lan_xoa', goc.at, 'so_muc', xong));
  return jsonb_build_object('xong', xong, 'loi', loi);
end $$;
revoke all on function public.admin_khoi_phuc(bigint) from public, anon;
grant execute on function public.admin_khoi_phuc(bigint) to authenticated;

-- 5. Tự kiểm tra: mỗi dòng là một điều phải đúng.
create or replace function public.admin_kiem_tra_bao_ve()
returns table (ten text, dat boolean, chi_tiet text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Chỉ quản trị hệ thống xem được.' using errcode = '42501';
  end if;
  return query
  select 'Mọi bảng đều bật phân quyền theo dòng (RLS)'::text, count(*) = 0, string_agg(c.relname::text, ', ')
    from pg_catalog.pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity
  union all
  select 'Người chưa đăng nhập không đọc, ghi được bảng nào', count(*) = 0, string_agg(c.relname::text, ', ')
    from pg_catalog.pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
     and has_table_privilege('anon', c.oid, 'select, insert, update, delete')
  union all
  select 'Không tài khoản nào xóa trắng được cả bảng', count(*) = 0, string_agg(c.relname::text, ', ')
    from pg_catalog.pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
     and has_table_privilege('authenticated', c.oid, 'truncate')
  union all
  select 'Không ai sửa, xóa được nhật ký', not has_table_privilege('authenticated', 'public.activity_log', 'insert, update, delete'), null::text
  union all
  select 'Phanh xóa hàng loạt đang bật', count(*) = 12, count(*) || '/12 bảng'
    from pg_catalog.pg_trigger t where t.tgname = 'chan_xoa_hang_loat' and t.tgenabled <> 'D'
  union all
  select 'Kho tệp của UEB đều riêng tư',
    to_regclass('storage.buckets') is null or not exists (
      select 1 from pg_catalog.pg_policies p where p.schemaname = 'storage' and 'anon' = any (p.roles) and p.cmd <> 'SELECT'), null::text;
end $$;
revoke all on function public.admin_kiem_tra_bao_ve() from public, anon;
grant execute on function public.admin_kiem_tra_bao_ve() to authenticated;

notify pgrst, 'reload schema';
