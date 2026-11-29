-- Trang đặt lịch: tính đủ mọi lịch đang hiện trên "Lịch của tôi" là giờ bận, để khách
-- không đặt được vào giờ chủ trang đã có lịch (book_public kiểm tra lại bằng chính hàm này,
-- nên chặn cả phía máy chủ).
-- Thêm so với bản trước:
--   * Lịch cá nhân (personal_items) của chủ trang, trừ mục đã từ chối.
--   * Lịch gặp chủ trang đã đặt với người khác (chủ trang là người xin gặp), đang chờ hoặc đã nhận.
--   * Lịch Google đang bật có họ tên đầy đủ của chủ trang trong tên/mô tả buổi họp
--     (giống cách "Lịch của tôi" lọc lịch tuần BGH), kể cả khi quản trị chưa chọn chủ trang
--     trong busy_user_ids. Sự kiện Google cả ngày vẫn không chặn giờ.
-- Khách chỉ thấy khoảng giờ bận; tên lịch chỉ trả về cho chính chủ trang.
create or replace function public.booking_page_busy(p_slug text, p_from timestamptz, p_to timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz, label text)
language sql stable security definer
set search_path = ''
as $$
  with page as (
    select b.user_id, lower(trim(coalesce(p.full_name, ''))) as full_name
    from public.booking_pages b
    join public.profiles p on p.id = b.user_id and p.is_active
    where b.slug = p_slug and (b.is_open or b.user_id = auth.uid())
  )
  select e.starts_at, e.ends_at, case when page.user_id = auth.uid() then e.title end
  from page
  join public.group_members m on m.user_id = page.user_id and m.can_view
  join public.events e on e.group_id = m.group_id
  where e.starts_at < p_to and e.ends_at > p_from
  union all
  select k.starts_at, k.ends_at,
    case when page.user_id = auth.uid() then 'Lịch gặp: ' || k.topic end
  from page
  join public.bookings k on (k.host_id = page.user_id or k.requester_id = page.user_id)
    and k.status in ('pending', 'accepted')
  where k.starts_at < p_to and k.ends_at > p_from
  union all
  select i.starts_at, i.ends_at,
    case when page.user_id = auth.uid() then 'Lịch cá nhân: ' || i.title end
  from page
  join public.personal_items i on i.owner_id = page.user_id and i.status <> 'declined'
  where i.starts_at < p_to and i.ends_at > p_from
  union all
  select c.starts_at, c.ends_at,
    case when page.user_id = auth.uid() then s.label || ': ' || c.title end
  from page
  join public.calendar_sources s on s.is_enabled
  join public.calendar_events c on c.source_id = s.id
  where not c.all_day and c.starts_at < p_to and c.ends_at > p_from
    and (page.user_id = any (s.busy_user_ids)
      or (char_length(page.full_name) >= 8
        and strpos(lower(c.title || ' ' || coalesce(c.description, '')), page.full_name) > 0))
  order by 1;
$$;
