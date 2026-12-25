-- Lịch cá nhân: gắn buổi với học phần CORE đã đăng ký; đánh dấu "đã diễn ra, tôi có tham gia".
-- Dấu được lưu ở cw.attended_events (Common Workspace, repo klea_workspace, 49_cw_attended_events.sql) dưới dạng
-- bản chụp cố định, nên sửa hoặc xoá lịch ở đây về sau không làm mất. Chạy tệp 49 trước khi dùng.
alter table public.personal_items add column if not exists core_course text;
alter table public.personal_items drop constraint if exists personal_items_core_course_check;
alter table public.personal_items add constraint personal_items_core_course_check
  check (core_course is null or char_length(core_course) between 1 and 60);
comment on column public.personal_items.core_course is 'Mã học phần CORE đã đăng ký (core_registrations.course_code) mà buổi này thuộc về.';
create index if not exists personal_items_core_idx on public.personal_items (owner_id, core_course) where core_course is not null;

-- p_table: 'personal_items' (của tôi), 'events' (nhóm tôi được xem), 'bookings' (tôi là chủ hoặc khách).
-- p_on = false: bỏ dấu. Lịch dự kiến được đánh dấu thì thôi là dự kiến.
create or replace function public.mark_happened(p_table text, p_id uuid, p_on boolean default true)
 returns void language plpgsql security definer set search_path to ''
as $$
declare
  uid uuid := auth.uid();
  base constant text := 'https://uebmanagement.vercel.app';
  k text;
  r record;
begin
  if uid is null or not private.is_active_user() then
    raise exception 'Bạn cần đăng nhập bằng tài khoản đang hoạt động' using errcode = '42501';
  end if;
  k := case p_table when 'personal_items' then 'ueb:personal:' when 'events' then 'ueb:event:' when 'bookings' then 'ueb:booking-ok:' end || p_id;
  if k is null then raise exception 'Loại lịch không hợp lệ' using errcode = '22023'; end if;
  if not p_on then
    delete from cw.attended_events a where a.user_id = any (cw_private.person_user_ids(uid)) and a.event_key = k;
    return;
  end if;

  if p_table = 'personal_items' then
    select case i.teach_kind when 'dai_hoc' then '[Giảng dạy] ' when 'tro_giang' then '[Trợ giảng] ' when 'giang_thu' then '[Giảng thử] '
             when 'sinh_hoat_cm' then '[Sinh hoạt CM] ' when 'boi_duong' then '[Bồi dưỡng] ' else '' end || i.title as title,
           concat_ws(' · ', 'CORE ' || i.core_course, i.location, 'Minh chứng: ' || i.evidence_url) as detail, '/lich/ca-nhan' as path,
           i.starts_at, i.ends_at, i.all_day, case when i.kind = 'giang_day' then i.teach_kind end as teach_kind,
           case when i.place = 'truc_tuyen' then 'online' when i.place is not null then 'offline' end as teach_mode
      into r from public.personal_items i where i.id = p_id and i.owner_id = uid and i.status in ('accepted', 'done');
  elsif p_table = 'events' then
    select e.title, concat_ws(' · ', g.name, e.location) as detail, '/lich' as path, e.starts_at, e.ends_at, false as all_day,
           null::text as teach_kind, null::text as teach_mode
      into r from public.events e join public.groups g on g.id = e.group_id
     where e.id = p_id and e.group_id = any (private.group_ids_with_perm('view'));
  else
    select 'Hẹn: ' || b.topic as title, concat_ws(' · ', b.guest_name, b.note) as detail, '/dat-lich' as path, b.starts_at, b.ends_at, false as all_day,
           null::text as teach_kind, null::text as teach_mode
      into r from public.bookings b where b.id = p_id and uid in (b.host_id, b.requester_id) and b.status::text = 'accepted';
  end if;
  if r.title is null then raise exception 'Không tìm thấy lịch này trong lịch của bạn' using errcode = '42501'; end if;
  if r.starts_at > now() then raise exception 'Buổi này chưa diễn ra nên chưa đánh dấu được' using errcode = '22023'; end if;

  if p_table = 'personal_items' then
    update public.personal_items set planned = false where id = p_id and planned;
  end if;
  if exists (select 1 from cw.attended_events a where a.user_id = any (cw_private.person_user_ids(uid)) and a.event_key = k and a.outcome = 'attended') then
    return;
  end if;
  delete from cw.attended_events a where a.user_id = any (cw_private.person_user_ids(uid)) and a.event_key = k;
  insert into cw.attended_events (user_id, event_key, source_label, title, detail, link, starts_at, ends_at, all_day, teach_kind, teach_mode)
  values (uid, k, 'UEB Management', left(r.title, 500), nullif(left(r.detail, 4000), ''), base || r.path, r.starts_at, r.ends_at, r.all_day, r.teach_kind, r.teach_mode);
end $$;
revoke all on function public.mark_happened(text, uuid, boolean) from public, anon;
grant execute on function public.mark_happened(text, uuid, boolean) to authenticated;

-- Các buổi UEB tôi đã đánh dấu có tham gia, trong khoảng [p_from, p_to).
create or replace function public.my_happened(p_from timestamptz, p_to timestamptz)
 returns setof text language plpgsql stable security definer set search_path to ''
as $$
begin
  return query select a.event_key from cw.attended_events a
   where a.user_id = any (cw_private.person_user_ids(auth.uid())) and a.outcome = 'attended'
     and a.event_key like 'ueb:%' and a.starts_at < p_to and coalesce(a.ends_at, a.starts_at) >= p_from;
end $$;
revoke all on function public.my_happened(timestamptz, timestamptz) from public, anon;
grant execute on function public.my_happened(timestamptz, timestamptz) to authenticated;
