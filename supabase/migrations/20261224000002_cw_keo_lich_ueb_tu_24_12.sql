
-- Lịch cá nhân UEB nào được kéo sang Common Workspace (24/12/2026, theo ý Khánh Linh):
--   * chỉ mục TẠO từ 24/12/2026 trở đi (lịch UEB cũ giữ nguyên, không kéo: lịch thật đã nhập tay trên CW);
--   * không phải lịch dự kiến (planned), không bị từ chối;
--   * không trùng giờ với một lịch CW của cùng người (cw.calendar_events chồng giờ).
create or replace function cw_private.ueb_sync_cutoff() returns timestamptz
  language sql immutable set search_path to '' as $$ select timestamptz '2026-12-24 00:00:00+07' $$;

create or replace function cw_private.ueb_item_syncable(p_id uuid) returns boolean
  language sql stable security definer set search_path to '' as $$
  select exists (
    select 1 from public.personal_items pi
     where pi.id = p_id
       and pi.created_at >= cw_private.ueb_sync_cutoff()
       and not pi.planned
       and pi.status <> 'declined'
       and not exists (select 1 from cw_private.migrated_items m where m.source = 'ueb.personal_items' and m.source_id = pi.id)
       and not exists (
         select 1 from cw.calendar_events e
          where e.created_by = any(cw_private.person_user_ids(pi.owner_id))
            and e.starts_at < pi.ends_at and e.ends_at > pi.starts_at
            -- Lịch cả ngày trên CW (nghỉ lễ, ghi chú ngày) không chặn một buổi có giờ cụ thể.
            and (not e.all_day or pi.all_day)))
$$;
revoke all on function cw_private.ueb_item_syncable(uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION cw.my_teaching_sessions()
 RETURNS TABLE(id text, source text, title text, starts_at timestamp with time zone, ends_at timestamp with time zone, all_day boolean, recurrence text, recurrence_exdates date[], teach_kind text, teach_mode text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with who as (select cw_private.person_user_ids((select auth.uid())) ids where (select auth.uid()) is not null)
  select e.id::text, 'cw', e.title, e.starts_at, e.ends_at, e.all_day, e.recurrence, e.recurrence_exdates, e.teach_kind, e.teach_mode
    from cw.calendar_events e, who
   where e.created_by = any(who.ids) and e.project_id is null and e.event_type = 'teaching'
  union all
  select 'ueb:' || p.id, 'ueb', p.title, p.starts_at, p.ends_at, p.all_day, null, '{}'::date[], p.teach_kind,
         case when p.place = 'truc_tuyen' then 'online' when p.place is not null then 'offline' end
    from public.personal_items p, who
   where p.owner_id = any(who.ids) and p.kind = 'giang_day' and p.status in ('accepted', 'done')
     -- Giảng thử, sinh hoạt chuyên môn, bồi dưỡng là minh chứng CORE, không phải giờ giảng dạy.
     and coalesce(p.teach_kind, '') not in ('giang_thu', 'sinh_hoat_cm', 'boi_duong')
     and cw_private.ueb_item_syncable(p.id);
$function$;

CREATE OR REPLACE FUNCTION cw.sync_ueb_work()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  base constant text := 'https://uebmanagement.vercel.app';
  items jsonb;
begin
  select coalesce(jsonb_agg(x), '[]'::jsonb) into items from (
    select jsonb_build_object('id', 'task:' || t.id, 'kind', 'task', 'title', t.title,
      'detail', coalesce(g.name, ''), 'link', base || '/viec',
      'status', case t.status::text when 'todo' then 'not_started' when 'doing' then 'in_progress' else t.status::text end,
      'priority', t.priority::text,
      'due_at', case when t.due_date is not null then ((t.due_date + coalesce(t.due_time, time '17:00')) at time zone 'Asia/Ho_Chi_Minh') end,
      'assignees', case when p.email is not null then jsonb_build_array(lower(p.email)) else '[]'::jsonb end,
      'updated_at', t.updated_at) x
    from public.tasks t
    left join public.groups g on g.id = t.group_id
    left join public.profiles p on p.id = t.assignee_id
    where (t.status::text <> 'done' or t.completed_at > now() - interval '30 days')
      and (g.id is null or g.archived_at is null)
      and not exists (select 1 from cw_private.migrated_items m where m.source = 'ueb.tasks' and m.source_id = t.id)
    union all
    select jsonb_build_object('id', 'event:' || e.id, 'kind', 'event', 'title', e.title,
      'detail', concat_ws(' · ', g.name, e.location), 'link', base || '/lich',
      'starts_at', e.starts_at, 'ends_at', e.ends_at, 'status', e.kind::text)
    from public.events e left join public.groups g on g.id = e.group_id
    where e.starts_at between now() - interval '1 day' and now() + interval '30 days'
      and (g.id is null or g.archived_at is null)
      and not exists (select 1 from cw_private.migrated_items m where m.source = 'ueb.events' and m.source_id = e.id)
  ) s;
  perform cw.sync_work_source('ueb', items);

  insert into cw.work_items as w (project_id, source, external_id, kind, title, detail, link, status,
                                  starts_at, ends_at, due_at, assignee_email, assigned_emails, src_updated_at, synced_at)
  select src.project_id, 'ueb', v.ext, v.kind, left(v.title, 300), left(v.detail, 2000), v.link, v.status,
         v.starts_at, v.ends_at, v.due_at, lower(p.email), array[lower(p.email)], v.upd, now()
  from cw_private.work_sources src
  cross join lateral (
    select 'ueb:notif:' || n.id ext, 'notice' kind, n.title, n.body detail,
           case when n.link like '/%' then base || n.link else coalesce(n.link, base || '/thong-bao') end link,
           'unread' status, null::timestamptz starts_at, null::timestamptz ends_at, null::timestamptz due_at, n.created_at upd, n.user_id uid
    from public.notifications n where n.read_at is null and n.created_at > now() - interval '30 days'
    union all
    select 'ueb:personal:' || pi.id, 'event',
           case pi.teach_kind when 'dai_hoc' then '[Giảng dạy] ' when 'tro_giang' then '[Trợ giảng] ' when 'giang_thu' then '[Giảng thử] '
             when 'sinh_hoat_cm' then '[Sinh hoạt CM] ' when 'boi_duong' then '[Bồi dưỡng] ' else '' end || pi.title,
           concat_ws(' · ', pi.place, pi.location, case when pi.evidence_url is not null then 'Minh chứng: ' || pi.evidence_url end), base || '/lich/ca-nhan',
           pi.kind, pi.starts_at, pi.ends_at, null, pi.updated_at, pi.owner_id
    from public.personal_items pi where pi.starts_at between now() - interval '1 day' and now() + interval '30 days'
      and cw_private.ueb_item_syncable(pi.id)
    union all
    select 'ueb:booking:' || b.id, 'task', 'Lịch hẹn chờ xác nhận: ' || coalesce(b.topic, b.guest_name, 'cuộc hẹn'), b.note, base || '/dat-lich',
           'pending', b.starts_at, b.ends_at, b.starts_at, b.created_at, b.host_id
    from public.bookings b where b.status::text = 'pending' and b.starts_at > now()
    union all
    select 'ueb:booking-ok:' || b.id, 'event', 'Hẹn: ' || coalesce(b.topic, 'cuộc hẹn') || ' · ' || coalesce(b.guest_name, ''), concat_ws(' · ', b.guest_email, b.note), base || '/dat-lich',
           'booking', b.starts_at, b.ends_at, null, b.updated_at, b.host_id
    from public.bookings b where b.status::text = 'accepted' and b.ends_at > now() - interval '1 day'
  ) v
  join public.profiles p on p.id = v.uid
  where src.source = 'ueb'
  on conflict (project_id, external_id) do update set
    title = excluded.title, detail = excluded.detail, link = excluded.link, status = excluded.status,
    starts_at = excluded.starts_at, ends_at = excluded.ends_at, due_at = excluded.due_at,
    assignee_email = excluded.assignee_email, assigned_emails = excluded.assigned_emails,
    src_updated_at = excluded.src_updated_at, synced_at = excluded.synced_at;

  delete from cw.work_items w where w.source = 'ueb' and w.synced_at < now();
  return (select count(*) from cw.work_items where source = 'ueb');
end $function$;
