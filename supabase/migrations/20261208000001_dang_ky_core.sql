-- Đăng ký CORE giảng dạy (core.tradavn.com) của từng người, do nút "Đồng bộ Jira → UEB" gửi về
-- khi người dùng bấm nút trên trang CORE đã đăng nhập. Chỉ đọc từ CORE, không ghi gì lên CORE.
--
-- core_registrations: mỗi đăng ký một dòng (học phần, đợt, trạng thái, ý kiến duyệt). raw giữ bản gốc để đối chiếu.
-- core_sync: lần đồng bộ gần nhất của mỗi người.

create table public.core_registrations (
  user_id uuid not null references public.profiles (id) on delete cascade,
  reg_id text not null check (char_length(reg_id) between 1 and 100),
  status text check (char_length(status) <= 50),
  approve_status text check (char_length(approve_status) <= 50),
  course_code text check (char_length(course_code) <= 100),
  course_name text check (char_length(course_name) <= 500),
  core_type text check (char_length(core_type) <= 100),
  wave_name text check (char_length(wave_name) <= 300),
  department_name text check (char_length(department_name) <= 300),
  approve_opinion text check (char_length(approve_opinion) <= 4000),
  training_opinion text check (char_length(training_opinion) <= 4000),
  delete_reason text check (char_length(delete_reason) <= 4000),
  created_at_source timestamptz,
  updated_at_source timestamptz,
  raw jsonb not null default '{}'::jsonb check (pg_column_size(raw) <= 40000),
  -- Lần đầu thấy trạng thái hiện tại (để biết trạng thái đổi khi nào).
  status_since timestamptz not null default now(),
  primary key (user_id, reg_id)
);

create table public.core_sync (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  core_email text check (char_length(core_email) <= 300),
  core_name text check (char_length(core_name) <= 300),
  row_count int not null default 0,
  synced_at timestamptz not null default now()
);

alter table public.core_registrations enable row level security;
alter table public.core_sync enable row level security;
revoke all on public.core_registrations, public.core_sync from anon, authenticated;
grant select, delete on public.core_registrations, public.core_sync to authenticated;

create policy core_registrations_own on public.core_registrations for select to authenticated
  using (user_id = auth.uid() and private.is_active_user());
create policy core_registrations_own_delete on public.core_registrations for delete to authenticated
  using (user_id = auth.uid());
create policy core_sync_own on public.core_sync for select to authenticated
  using (user_id = auth.uid() and private.is_active_user());
create policy core_sync_own_delete on public.core_sync for delete to authenticated
  using (user_id = auth.uid());

-- Thay toàn bộ đăng ký CORE của một người bằng bản mới (một giao dịch). Giữ status_since khi trạng thái không đổi.
-- Trả về số đăng ký có trạng thái hoặc kết quả duyệt thay đổi so với lần trước. Chỉ máy chủ gọi.
create function public.core_save_registrations(p_user uuid, p_snap jsonb)
returns int
language plpgsql security definer
set search_path = ''
as $$
declare
  v_changed int;
begin
  if not exists (select 1 from public.profiles where id = p_user and is_active) then
    raise exception 'Tài khoản không hoạt động';
  end if;
  if jsonb_typeof(p_snap -> 'rows') is distinct from 'array' or jsonb_array_length(p_snap -> 'rows') > 2000 then
    raise exception 'Dữ liệu đăng ký CORE không hợp lệ';
  end if;

  drop table if exists pg_temp._core_new;
  create temp table _core_new on commit drop as
  select distinct on (r."regId")
    left(r."regId", 100) as reg_id, left(r.status, 50) as status, left(r."approveStatus", 50) as approve_status,
    left(r."courseCode", 100) as course_code, left(r."courseName", 500) as course_name, left(r."coreType", 100) as core_type,
    left(r."waveName", 300) as wave_name, left(r."departmentName", 300) as department_name,
    left(r."approveOpinion", 4000) as approve_opinion, left(r."trainingOpinion", 4000) as training_opinion,
    left(r."deleteReason", 4000) as delete_reason, r."createdAt" as created_at_source, r."updatedAt" as updated_at_source,
    case when pg_column_size(r.raw) <= 40000 then coalesce(r.raw, '{}'::jsonb) else '{}'::jsonb end as raw
  from jsonb_to_recordset(p_snap -> 'rows') as r("regId" text, status text, "approveStatus" text, "courseCode" text,
    "courseName" text, "coreType" text, "waveName" text, "departmentName" text, "approveOpinion" text,
    "trainingOpinion" text, "deleteReason" text, "createdAt" timestamptz, "updatedAt" timestamptz, raw jsonb)
  where coalesce(r."regId", '') <> '';

  select count(*) into v_changed
  from _core_new n join public.core_registrations o on o.user_id = p_user and o.reg_id = n.reg_id
  where o.status is distinct from n.status or o.approve_status is distinct from n.approve_status;

  delete from public.core_registrations o
  where o.user_id = p_user and not exists (select 1 from _core_new n where n.reg_id = o.reg_id);

  insert into public.core_registrations as o (user_id, reg_id, status, approve_status, course_code, course_name, core_type,
    wave_name, department_name, approve_opinion, training_opinion, delete_reason, created_at_source, updated_at_source, raw)
  select p_user, n.reg_id, n.status, n.approve_status, n.course_code, n.course_name, n.core_type, n.wave_name,
    n.department_name, n.approve_opinion, n.training_opinion, n.delete_reason, n.created_at_source, n.updated_at_source, n.raw
  from _core_new n
  on conflict (user_id, reg_id) do update set
    status_since = case when o.status is distinct from excluded.status or o.approve_status is distinct from excluded.approve_status
      then now() else o.status_since end,
    status = excluded.status, approve_status = excluded.approve_status, course_code = excluded.course_code,
    course_name = excluded.course_name, core_type = excluded.core_type, wave_name = excluded.wave_name,
    department_name = excluded.department_name, approve_opinion = excluded.approve_opinion,
    training_opinion = excluded.training_opinion, delete_reason = excluded.delete_reason,
    created_at_source = excluded.created_at_source, updated_at_source = excluded.updated_at_source, raw = excluded.raw;

  insert into public.core_sync as s (user_id, core_email, core_name, row_count, synced_at)
  values (p_user, left(p_snap #>> '{me,email}', 300), left(p_snap #>> '{me,name}', 300),
    (select count(*) from public.core_registrations where user_id = p_user), now())
  on conflict (user_id) do update set core_email = excluded.core_email, core_name = excluded.core_name,
    row_count = excluded.row_count, synced_at = now();

  return v_changed;
end;
$$;
revoke all on function public.core_save_registrations(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.core_save_registrations(uuid, jsonb) to service_role;
