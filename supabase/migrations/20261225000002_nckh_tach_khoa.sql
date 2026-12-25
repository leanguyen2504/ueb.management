-- Bản đầu ghép tên giảng viên và khoa liền nhau, đặt tên mục theo thứ tự bảng và theo tiêu đề riêng của người bấm.
-- Chuyển dữ liệu đã lưu sang dạng mới (src/lib/nckh/parse.ts) để không phải đồng bộ lại.
do $$
begin
  insert into public.nckh_pages (page, title, columns, row_count, synced_by, synced_at)
  select case page when '/' then '/#tien-do-bo-sung-theo-khoa-vien' else '/#tien-do-cua-tung-giang-vien' end,
    case page when '/' then 'Tiến độ bổ sung theo khoa/viện' else 'Tiến độ của từng giảng viên' end,
    case page when '/' then columns else '["Giảng viên", "Khoa/Viện", "Tiến độ"]'::jsonb end,
    row_count, synced_by, synced_at
  from public.nckh_pages
  where (page = '/' and title like '%Tiến độ bổ sung theo khoa/viện') or (page = '/#2' and title like '%Tiến độ của từng giảng viên')
  on conflict (page) do nothing;

  insert into public.nckh_rows (page, row_key, khoa, link, cells, first_seen_at, seen_at)
  select '/#tien-do-bo-sung-theo-khoa-vien', left(encode(sha256(convert_to('c|' || khoa, 'UTF8')), 'hex'), 32), khoa, link, cells, first_seen_at, seen_at
  from public.nckh_rows r
  where page = '/' and khoa is not null and exists (select 1 from public.nckh_pages where page = '/#tien-do-bo-sung-theo-khoa-vien')
  on conflict do nothing;

  insert into public.nckh_rows (page, row_key, khoa, link, cells, first_seen_at, seen_at)
  select '/#tien-do-cua-tung-giang-vien', key || case when n > 1 then '-' || n else '' end, k, link,
    jsonb_build_object('Giảng viên', ten, 'Khoa/Viện', coalesce(k, ''), 'Tiến độ', cells ->> 'Tiến độ'), first_seen_at, seen_at
  from (
    select x.*, left(encode(sha256(convert_to('c|' || ten || '|' || coalesce(k, ''), 'UTF8')), 'hex'), 32) as key,
      row_number() over (partition by ten, k order by row_key) as n
    from (
      select r.*, u.khoa as k, trim(left(r.cells ->> 'Giảng viên', length(r.cells ->> 'Giảng viên') - coalesce(length(u.khoa), 0))) as ten
      from public.nckh_rows r
      left join public.nckh_rows u on u.page = '/' and u.khoa <> 'Toàn trường' and right(r.cells ->> 'Giảng viên', length(u.khoa)) = u.khoa
      where r.page = '/#2' and r.cells ? 'Giảng viên'
    ) x
  ) y
  where exists (select 1 from public.nckh_pages where page = '/#tien-do-cua-tung-giang-vien')
  on conflict do nothing;

  delete from public.nckh_pages where page in ('/', '/#2');
end;
$$;
