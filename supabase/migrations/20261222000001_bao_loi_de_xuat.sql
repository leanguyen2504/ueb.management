-- Báo cáo lỗi / Đề xuất: người dùng gửi, quản trị hệ thống nhận thông báo, cập nhật trạng thái và phản hồi.
-- Người gửi chỉ thấy mục của mình; quản trị thấy tất cả.
create table if not exists public.feedback_reports (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('loi', 'de_xuat')),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  body text check (char_length(body) <= 4000),
  page text check (page is null or (page ~ '^/' and char_length(page) <= 200)),
  status text not null default 'moi' check (status in ('moi', 'dang_xu_ly', 'xong', 'khong_lam')),
  reply text check (char_length(reply) <= 2000),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists feedback_reports_by_idx on public.feedback_reports (created_by, created_at desc);
create index if not exists feedback_reports_status_idx on public.feedback_reports (status, created_at desc);

alter table public.feedback_reports enable row level security;
revoke all on public.feedback_reports from anon, authenticated;
grant select on public.feedback_reports to authenticated;
grant insert (kind, title, body, page) on public.feedback_reports to authenticated;
grant update (status, reply) on public.feedback_reports to authenticated;

create policy feedback_reports_read on public.feedback_reports for select to authenticated
  using ((select private.is_active_user()) and (created_by = (select auth.uid()) or (select private.is_admin())));
create policy feedback_reports_insert on public.feedback_reports for insert to authenticated
  with check ((select private.is_active_user()) and created_by = (select auth.uid()));
create policy feedback_reports_update on public.feedback_reports for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create or replace function private.notify_feedback() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, kind, title, body, link, actor_id)
    select s.current_admin_id, 'feedback',
           case new.kind when 'loi' then 'Báo lỗi mới: ' else 'Đề xuất mới: ' end || new.title,
           left(new.body, 200), '/bao-loi', new.created_by
      from public.system_settings s
     where s.current_admin_id is not null and s.current_admin_id <> new.created_by;
    return new;
  end if;
  new.updated_at := now();
  if (new.status is distinct from old.status or new.reply is distinct from old.reply)
     and new.created_by is distinct from auth.uid() then
    insert into public.notifications (user_id, kind, title, body, link, actor_id)
    values (new.created_by, 'feedback',
            case new.kind when 'loi' then 'Báo lỗi' else 'Đề xuất' end || ' "' || new.title || '": '
              || case new.status when 'moi' then 'Mới' when 'dang_xu_ly' then 'Đang xử lý' when 'xong' then 'Đã xong' else 'Không thực hiện' end,
            left(new.reply, 200), '/bao-loi', auth.uid());
  end if;
  return new;
end $$;
revoke all on function private.notify_feedback() from public, anon, authenticated;

create trigger feedback_reports_new after insert on public.feedback_reports
  for each row execute function private.notify_feedback();
create trigger feedback_reports_change before update on public.feedback_reports
  for each row execute function private.notify_feedback();
