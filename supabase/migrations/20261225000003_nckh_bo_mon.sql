-- Giảng viên trên Cổng NCKH thuộc bộ môn (lĩnh vực chuyên môn) nào. Cổng chỉ ghi khoa/viện, nên người quản lý
-- nhóm bộ môn (hoặc khoa) gán trên web. person_key là row_key của giảng viên trong nckh_rows; mỗi người một bộ môn.
create table public.nckh_units (
  person_key text primary key check (char_length(person_key) between 1 and 60),
  group_id uuid not null references public.groups (id) on delete cascade,
  set_by uuid references public.profiles (id) on delete set null,
  set_at timestamptz not null default now()
);
create index nckh_units_group on public.nckh_units (group_id);
alter table public.nckh_units enable row level security;
revoke all on public.nckh_units from anon, authenticated;
grant select on public.nckh_units to authenticated;
create policy nckh_units_read on public.nckh_units for select to authenticated using (private.is_active_user());

-- Gán (p_on) hoặc gỡ giảng viên khỏi bộ môn. Quyền: trưởng nhóm bộ môn đó hoặc khoa cấp trên, quản trị, thư ký toàn trường.
create function public.nckh_set_unit(p_group uuid, p_keys text[], p_on boolean)
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_parent uuid;
  v_n int;
begin
  select parent_id into v_parent from public.groups where id = p_group and archived_at is null;
  if auth.uid() is null or not private.is_active_user() or v_parent is null
    or not (private.is_group_lead(p_group) or private.is_group_lead(v_parent)) then
    raise exception 'Chỉ trưởng nhóm bộ môn hoặc khoa gán được giảng viên' using errcode = '42501';
  end if;
  if coalesce(array_length(p_keys, 1), 0) not between 1 and 500 then
    raise exception 'Chưa chọn giảng viên nào';
  end if;
  if p_on then
    insert into public.nckh_units as u (person_key, group_id, set_by)
    select distinct r.row_key, p_group, auth.uid() from public.nckh_rows r
    where r.page = '/#tien-do-cua-tung-giang-vien' and r.row_key = any (p_keys)
    -- Không lấy người của bộ môn khác sang: bộ môn đó phải gỡ trước.
    on conflict (person_key) do nothing;
  else
    delete from public.nckh_units where group_id = p_group and person_key = any (p_keys);
  end if;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.nckh_set_unit(uuid, text[], boolean) from public, anon;
grant execute on function public.nckh_set_unit(uuid, text[], boolean) to authenticated;

notify pgrst, 'reload schema';
