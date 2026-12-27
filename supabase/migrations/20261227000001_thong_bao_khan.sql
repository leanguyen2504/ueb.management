-- Thông báo khẩn: mã Jira có nguy cơ cao không đạt hiện ở quả chuông mức "gấp" (mục 9 của my_alerts).
-- Xét cả mã mình có log work nhưng đang giao cho người khác (mục 2 chỉ xét mã giao cho mình).
-- Cùng quy tắc với phần "nguy cơ cao" của riskList trong src/lib/jira/daily.ts (trừ so sánh giờ còn lại): đổi thì sửa cả hai.
-- Chạy sau 20261225100004_thong_bao_bo_lich_du_kien.sql. Chạy lại nhiều lần không sao.

-- Các lý do nguy cơ cao của một mã, null khi không có. Không ghi số ngày để nhắc đã gỡ không hiện lại mỗi ngày.
create or replace function public.jira_nguy_co(j public.jira_issues, p_username text, p_today date)
returns text
language sql stable
set search_path = ''
as $$
  select nullif(concat_ws(' · ',
    case when not j.is_assignee and j.due_date < p_today then 'Quá hạn' end,
    case when not j.is_assignee and lower(coalesce(j.priority, '')) in ('highest', 'blocker', 'critical') then 'Ưu tiên khẩn trên Jira' end,
    case when lower(btrim(coalesce(j.last_comment->>'author', ''))) = 'jira assistant'
          and regexp_replace(normalize(coalesce(j.last_comment->>'body', '')), '\(\s*quy ước:[^\n]*', ' ', 'gi') ~* '(không|chưa)\s+đạt|đạt\s+một\s+phần'
         then 'Bot rà soát kết luận chưa đạt' end,
    case when j.reopen_count > 0 then 'Bị trả lại ' || j.reopen_count || ' lần' end,
    (select 'Có tên bạn ở mục "Trừ 0.5" (' || count(*) || ' lần)'
       from jsonb_each_text(coalesce(j.custom, '{}'::jsonb)) c
      where coalesce(p_username, '') <> ''
        and normalize(c.key) ~* '^trừ 0[.,]5'
        and lower(p_username) = any (regexp_split_to_array(lower(c.value), '[[:space:],;]+'))
     having count(*) > 0),
    case when j.due_date between p_today and p_today + 3
          and (j.my_last_comment_at is null or j.my_attachment_count = 0)
         then 'Sát hạn mà chưa có ' || concat_ws(' và ',
           case when j.my_last_comment_at is null then 'comment' end,
           case when j.my_attachment_count = 0 then 'file sản phẩm' end) end
  ), '')
  where (coalesce(j.is_assignee, false) or coalesce(j.has_my_worklog, false))
    and coalesce(j.status_category, '') <> 'done' and j.resolved_at is null
    and normalize(coalesce(j.issue_type, '')) !~* 'nghỉ|ngoài giờ|làm thêm|tăng ca|overtime'
    and normalize(j.summary) !~* 'báo cáo (công việc )?(hằng|hàng) ngày';
$$;
revoke execute on function public.jira_nguy_co(public.jira_issues, text, date) from public, anon;
grant execute on function public.jira_nguy_co(public.jira_issues, text, date) to authenticated;

-- my_alerts: như bản 20261225100004, thêm mục 9.
CREATE OR REPLACE FUNCTION public.my_alerts()
 RETURNS TABLE(ref_key text, source text, level text, title text, body text, link text, due_at timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  with me as (
    select auth.uid() as uid,
           (now() at time zone 'Asia/Ho_Chi_Minh')::date as today
  ),
  items as (
    -- 1. Việc được giao cho mình, chưa xong: quá hạn, gấp, hoặc đến hạn trong 24 giờ.
    --    Có giờ hạn thì tính theo giờ; không có giờ thì hạn là hết ngày (hôm nay hoặc ngày mai đều nhắc).
    select 'task:' || t.id || ':' || coalesce(t.due_date::text, '') || ':' || coalesce(t.due_time::text, '') || ':' || t.priority as ref_key,
           'viec' as source,
           case when t.due_date is not null and t.due_time is not null and k.due_at < now() then 'qua_han'
                when t.due_date < me.today then 'qua_han'
                when t.priority = 'urgent' then 'gap'
                else 'sap_den_han' end as level,
           t.title,
           g.name || coalesce(' · Hạn ' || to_char(t.due_time, 'HH24:MI ') || to_char(t.due_date, 'DD/MM/YYYY'),
                              ' · Hạn ' || to_char(t.due_date, 'DD/MM/YYYY'), '') as body,
           '/nhom/' || t.group_id as link,
           k.due_at
    from public.tasks t
    join public.groups g on g.id = t.group_id
    cross join me
    cross join lateral (
      select case when t.due_time is null then (t.due_date + 1)::timestamp
                  else t.due_date + t.due_time end at time zone 'Asia/Ho_Chi_Minh' as due_at
    ) k
    where t.assignee_id = me.uid and t.status <> 'done'
      and (t.priority = 'urgent'
           or (t.due_time is null and t.due_date <= me.today + 1)
           or (t.due_time is not null and k.due_at <= now() + interval '24 hours'))

    union all
    -- 2. Mã Jira mình được giao, chưa xong: quá hạn, Highest, hoặc hạn hôm nay/ngày mai.
    select 'jira:' || j.issue_key || ':' || coalesce(j.due_date::text, '') || ':' || coalesce(j.priority, ''),
           'jira',
           case when j.due_date < me.today then 'qua_han'
                when lower(coalesce(j.priority, '')) in ('highest', 'blocker', 'critical') then 'gap'
                else 'sap_den_han' end,
           j.issue_key || ' · ' || j.summary,
           coalesce(j.status, '') || coalesce(' · Hạn ' || to_char(j.due_date, 'DD/MM/YYYY'), ''),
           '/jira',
           (j.due_date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'
    from public.jira_issues j, me
    where j.user_id = me.uid and j.is_assignee
      and coalesce(j.status_category, '') <> 'done' and j.resolved_at is null
      and (lower(coalesce(j.priority, '')) in ('highest', 'blocker', 'critical') or j.due_date <= me.today + 1)

    union all
    -- 3. Lịch của nhóm mình tham gia, bắt đầu trong 24 giờ tới (hoặc hạn chót đang diễn ra).
    select 'event:' || e.id || ':' || e.starts_at,
           'lich',
           'sap_den_han',
           case e.kind when 'deadline' then 'Hạn chót: ' when 'meeting' then 'Họp: ' else '' end || e.title,
           g.name || ' · ' || to_char(e.starts_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM')
             || coalesce(' · ' || e.location, ''),
           '/lich?ngay=' || to_char(e.starts_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD'),
           e.starts_at
    from public.events e
    join public.groups g on g.id = e.group_id
    join public.group_members gm on gm.group_id = e.group_id, me
    where gm.user_id = me.uid
      and e.starts_at < now() + interval '24 hours' and e.ends_at > now()
      and (e.starts_at >= now() or e.kind = 'deadline')

    union all
    -- 4. Lịch cá nhân: được giao chờ mình nhận; hoặc sắp diễn ra / sắp đến hạn trong 24 giờ.
    select 'personal:' || p.id || ':' || p.status || ':' || p.starts_at || ':' || p.ends_at,
           'ca_nhan',
           case when p.status = 'pending' then 'can_xu_ly' else 'sap_den_han' end,
           case when p.status = 'pending' then 'Chờ bạn nhận: ' else '' end || p.title,
           to_char(p.starts_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM') || coalesce(' · ' || p.location, ''),
           '/lich/ca-nhan?ngay=' || to_char(p.starts_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD'),
           case when p.kind = 'cong_viec' and p.starts_at < now() then p.ends_at else p.starts_at end
    from public.personal_items p, me
    where p.owner_id = me.uid and p.ends_at > now()
      and ((p.status = 'pending' and not coalesce(p.planned, false))
           or (p.status = 'accepted'
               and (p.starts_at between now() and now() + interval '24 hours'
                    or (p.kind = 'cong_viec' and p.ends_at <= now() + interval '24 hours'))))

    union all
    -- 5. Đặt lịch gặp: yêu cầu chờ mình trả lời; lịch đã nhận diễn ra trong 24 giờ.
    select 'booking:' || b.id || ':' || b.status || ':' || b.starts_at,
           'dat_lich',
           case when b.status = 'pending' then 'can_xu_ly' else 'sap_den_han' end,
           case when b.status = 'pending' then 'Yêu cầu gặp chờ trả lời: ' else 'Lịch gặp: ' end || b.topic,
           coalesce(private.display_name(case when b.host_id = me.uid then b.requester_id else b.host_id end), b.guest_name, '')
             || ' · ' || to_char(b.starts_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM'),
           '/dat-lich',
           b.starts_at
    from public.bookings b, me
    where b.ends_at > now()
      and ((b.status = 'pending' and b.host_id = me.uid)
           or (b.status = 'accepted' and me.uid in (b.host_id, b.requester_id)
               and b.starts_at <= now() + interval '24 hours'))

    union all
    -- 6. Xin tham gia nhóm mình quản lý (RLS chỉ cho người duyệt được thấy).
    select 'join:' || r.id,
           'nhom',
           'can_xu_ly',
           'Xin tham gia: ' || g.name,
           coalesce(private.display_name(r.requester_id), '') || coalesce(' · ' || r.message, ''),
           '/nhom/' || r.group_id || '?tab=thanh-vien',
           r.created_at
    from public.join_requests r
    join public.groups g on g.id = r.group_id, me
    where r.status = 'pending' and r.requester_id <> me.uid
      and private.has_group_perm(r.group_id, 'manage_members')

    union all
    -- 7. Yêu cầu xóa chờ mình duyệt.
    select 'delete:' || d.id,
           'nhom',
           'can_xu_ly',
           'Yêu cầu xóa: ' || d.item_title,
           coalesce(private.display_name(d.requester_id), '') || coalesce(' · ' || d.reason, ''),
           '/nhom/' || d.group_id || '#yeu-cau-xoa',
           d.created_at
    from public.delete_requests d, me
    where d.status = 'pending' and d.requester_id <> me.uid
      and private.can_delete_in(d.group_id)

    union all
    -- 8. Mã Jira chưa đóng mà người được giao vẫn là mình: cần chuyển cho lãnh đạo hoặc người khác
    --    trước khi đóng. Điều kiện nằm ở hàm jira_can_chuyen bên trên, sửa một chỗ khi đổi quy tắc.
    --    Gỡ một mã: khóa 'jira-chuyen:<mã>'; tắt hẳn cảnh báo này: khóa 'jira-chuyen:*'.
    select 'jira-chuyen:' || j.issue_key,
           'jira',
           'can_xu_ly',
           'Chưa chuyển người nhận: ' || j.issue_key || ' · ' || j.summary,
           'Vẫn đang giao cho bạn, cần chuyển cho lãnh đạo hoặc người khác trước khi đóng'
             || coalesce(' · ' || j.status, ''),
           '/jira?muc=can-lam#chua-chuyen',
           case when j.due_date is null then null
                else (j.due_date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh' end
    from public.jira_issues j, me
    where j.user_id = me.uid
      and public.jira_can_chuyen(j.is_assignee, j.status_category, j.resolved_at)
      and not exists (
        select 1 from public.alert_dismissals x
        where x.user_id = me.uid and x.ref_key = 'jira-chuyen:*'
      )

    union all
    -- 9. Mã Jira nguy cơ cao không đạt. Gỡ rồi mà có lý do mới thì nhắc lại (lý do nằm trong khóa).
    select 'jira-nguy-co:' || j.issue_key || ':' || md5(r.ly_do),
           'jira',
           'gap',
           'Nguy cơ không đạt: ' || j.issue_key || ' · ' || j.summary,
           r.ly_do || coalesce(' · Hạn ' || to_char(j.due_date, 'DD/MM/YYYY'), ''),
           '/jira?muc=bao-cao-ngay#nguy-co',
           (j.due_date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'
    from public.jira_issues j
    cross join me
    left join public.jira_accounts a on a.user_id = me.uid
    cross join lateral (select public.jira_nguy_co(j, a.jira_username, me.today) as ly_do) r
    where j.user_id = me.uid and r.ly_do is not null
  )
  select i.ref_key, i.source, i.level, i.title, nullif(i.body, ''), i.link, i.due_at
  from items i
  where not exists (
    select 1 from public.alert_dismissals x
    where x.user_id = auth.uid() and x.ref_key = i.ref_key
  )
  order by case i.level when 'qua_han' then 0 when 'gap' then 1 when 'sap_den_han' then 2 else 3 end,
           i.due_at nulls last
  limit 100;
$function$;
