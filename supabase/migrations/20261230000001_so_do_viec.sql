-- Sơ đồ việc: mỗi nhóm chia việc thành các nhánh lớn (ví dụ: coi thi, thanh toán đề cương).
-- Nhánh và thứ tự việc nằm ở bảng riêng, không sửa bảng tasks. Xóa nhánh không xóa việc.
create table if not exists public.task_branches (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null
);
create index if not exists task_branches_group on public.task_branches (group_id, sort);

create table if not exists public.task_branch_items (
  task_id uuid primary key references public.tasks (id) on delete cascade,
  branch_id uuid not null references public.task_branches (id) on delete cascade,
  step int not null default 0
);
create index if not exists task_branch_items_branch on public.task_branch_items (branch_id, step);

alter table public.task_branches enable row level security;
alter table public.task_branch_items enable row level security;
revoke all on public.task_branches, public.task_branch_items from public, anon, authenticated;
grant select, delete on public.task_branches, public.task_branch_items to authenticated;
grant insert (group_id, name, sort), update (name, sort) on public.task_branches to authenticated;
grant insert, update on public.task_branch_items to authenticated;

-- Xem: ai xem được nhóm. Sửa: ai có quyền Sửa của nhóm.
create policy task_branches_read on public.task_branches for select to authenticated
  using (group_id = any ((select private.group_ids_with_perm('view'))::uuid[]));
create policy task_branches_insert on public.task_branches for insert to authenticated
  with check (private.has_group_perm(group_id, 'edit'));
create policy task_branches_update on public.task_branches for update to authenticated
  using (private.has_group_perm(group_id, 'edit')) with check (private.has_group_perm(group_id, 'edit'));
create policy task_branches_delete on public.task_branches for delete to authenticated
  using (private.has_group_perm(group_id, 'edit'));

create policy task_branch_items_read on public.task_branch_items for select to authenticated
  using (exists (select 1 from public.task_branches b where b.id = branch_id));
-- Việc và nhánh phải cùng một nhóm.
create policy task_branch_items_insert on public.task_branch_items for insert to authenticated
  with check (exists (select 1 from public.task_branches b join public.tasks t on t.group_id = b.group_id
                      where b.id = branch_id and t.id = task_id and private.has_group_perm(b.group_id, 'edit')));
create policy task_branch_items_update on public.task_branch_items for update to authenticated
  using (exists (select 1 from public.task_branches b where b.id = branch_id and private.has_group_perm(b.group_id, 'edit')))
  with check (exists (select 1 from public.task_branches b join public.tasks t on t.group_id = b.group_id
                      where b.id = branch_id and t.id = task_id and private.has_group_perm(b.group_id, 'edit')));
create policy task_branch_items_delete on public.task_branch_items for delete to authenticated
  using (exists (select 1 from public.task_branches b where b.id = branch_id and private.has_group_perm(b.group_id, 'edit')));

-- Việc lặp lại: lần kế tiếp nằm cùng nhánh với lần trước.
create or replace function private.inherit_task_branch() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  insert into public.task_branch_items (task_id, branch_id, step)
  select new.id, i.branch_id, i.step
    from public.tasks t join public.task_branch_items i on i.task_id = t.id
   where t.repeat_next_id = new.id and t.group_id = new.group_id
   limit 1
  on conflict (task_id) do nothing;
  return null;
end $$;
revoke all on function private.inherit_task_branch() from public, anon, authenticated;
drop trigger if exists tasks_inherit_branch on public.tasks;
create trigger tasks_inherit_branch after insert on public.tasks
  for each row when (new.repeat_rule is not null) execute function private.inherit_task_branch();

notify pgrst, 'reload schema';
