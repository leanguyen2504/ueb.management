-- Nhánh con (ví dụ: Thanh toán đề cương → từng học phần) và quy trình ở trang Hành chính mà nhánh đi theo.
-- Nhánh có procedure_key: bước của việc (task_branch_items.step) là số thứ tự bước trong quy trình đó.
alter table public.task_branches
  add column if not exists parent_id uuid references public.task_branches (id) on delete set null,
  add column if not exists procedure_key text check (char_length(procedure_key) <= 120);
create index if not exists task_branches_parent on public.task_branches (parent_id) where parent_id is not null;
grant insert (parent_id, procedure_key), update (parent_id, procedure_key) on public.task_branches to authenticated;

-- Chỉ hai cấp, nhánh con cùng nhóm với nhánh lớn.
create or replace function private.check_task_branch() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  if new.parent_id is null then return new; end if;
  if new.parent_id = new.id
     or not exists (select 1 from public.task_branches p where p.id = new.parent_id and p.group_id = new.group_id and p.parent_id is null)
     or exists (select 1 from public.task_branches c where c.parent_id = new.id) then
    raise exception 'Nhánh con phải nằm trong một nhánh lớn của cùng nhóm, không lồng thêm cấp' using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function private.check_task_branch() from public, anon, authenticated;
drop trigger if exists task_branches_check on public.task_branches;
create trigger task_branches_check before insert or update of parent_id, group_id on public.task_branches
  for each row execute function private.check_task_branch();

create or replace function private.branch_in_use(bid uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.task_branches where parent_id = bid)
      or exists (select 1 from public.task_branch_items where branch_id = bid)
$$;
revoke all on function private.branch_in_use(uuid) from public, anon;
grant execute on function private.branch_in_use(uuid) to authenticated;

-- Ai có quyền Tạo trong không gian cũng tạo được sơ đồ: thêm nhánh và xếp việc do chính mình tạo.
-- Sửa, bỏ nhánh vẫn cần quyền Sửa; người tạo chỉ gỡ được nhánh của mình khi nhánh còn trống.
drop policy if exists task_branches_insert on public.task_branches;
create policy task_branches_insert on public.task_branches for insert to authenticated
  with check (private.has_group_perm(group_id, 'create') or private.has_group_perm(group_id, 'edit'));
drop policy if exists task_branches_delete_own_empty on public.task_branches;
create policy task_branches_delete_own_empty on public.task_branches for delete to authenticated
  using (created_by = auth.uid() and private.has_group_perm(group_id, 'create')
         and not private.branch_in_use(id));
drop policy if exists task_branch_items_insert_own on public.task_branch_items;
create policy task_branch_items_insert_own on public.task_branch_items for insert to authenticated
  with check (exists (select 1 from public.task_branches b join public.tasks t on t.group_id = b.group_id
                      where b.id = branch_id and t.id = task_id and t.created_by = auth.uid() and private.has_group_perm(b.group_id, 'create')));

notify pgrst, 'reload schema';
