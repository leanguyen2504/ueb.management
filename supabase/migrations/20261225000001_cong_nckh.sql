-- Dữ liệu tổng của Cổng NCKH (cong-nckh-ueb.vercel.app), dùng chung cho cả website.
-- Ai bấm nút "Đồng bộ Jira → UEB" trên trang Cổng thì cập nhật cho mọi người.
--
-- Mỗi người có thể chỉ thấy một phần dữ liệu trên Cổng, nên lần cập nhật sau không xoá dòng cũ:
-- dòng không có trong lần mới nhất giữ nguyên seen_at cũ để trang ghi rõ.

create table public.nckh_pages (
  page text primary key check (page ~ '^/' and char_length(page) <= 220),
  title text not null check (char_length(title) <= 300),
  columns jsonb not null check (jsonb_typeof(columns) = 'array'),
  row_count int not null default 0,
  synced_by uuid references public.profiles (id) on delete set null,
  synced_at timestamptz not null default now()
);

create table public.nckh_rows (
  page text not null references public.nckh_pages (page) on delete cascade,
  row_key text not null check (char_length(row_key) between 1 and 60),
  khoa text check (char_length(khoa) <= 200),
  link text check (link like 'https://cong-nckh-ueb.vercel.app/%' and char_length(link) <= 500),
  cells jsonb not null check (jsonb_typeof(cells) = 'object' and pg_column_size(cells) <= 40000),
  first_seen_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  primary key (page, row_key)
);

alter table public.nckh_pages enable row level security;
alter table public.nckh_rows enable row level security;
revoke all on public.nckh_pages, public.nckh_rows from anon, authenticated;
grant select on public.nckh_pages, public.nckh_rows to authenticated;
create policy nckh_pages_read on public.nckh_pages for select to authenticated using (private.is_active_user());
create policy nckh_rows_read on public.nckh_rows for select to authenticated using (private.is_active_user());

-- Lưu một lần đọc Cổng NCKH. Trả về số dòng đã đọc và số dòng mới.
create function public.nckh_save(p_snaps jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  s jsonb;
  v_page text;
  v_rows int := 0;
  v_added int := 0;
  v_n int;
  v_new int;
begin
  if auth.uid() is null or not private.is_active_user() then
    raise exception 'Tài khoản không hoạt động' using errcode = '42501';
  end if;
  if jsonb_typeof(p_snaps) is distinct from 'array' or jsonb_array_length(p_snaps) > 20 then
    raise exception 'Dữ liệu Cổng NCKH không hợp lệ';
  end if;
  for s in select * from jsonb_array_elements(p_snaps) loop
    if jsonb_typeof(s -> 'rows') is distinct from 'array' or jsonb_array_length(s -> 'rows') > 20000 then
      raise exception 'Dữ liệu Cổng NCKH không hợp lệ';
    end if;
    -- Bảng trống thì không đụng tới dữ liệu đang có.
    continue when jsonb_array_length(s -> 'rows') = 0;
    v_page := s ->> 'page';
    insert into public.nckh_pages as p (page, title, columns, synced_by, synced_at)
    values (v_page, left(s ->> 'title', 300), s -> 'columns', auth.uid(), now())
    on conflict (page) do update set title = excluded.title, columns = excluded.columns,
      synced_by = excluded.synced_by, synced_at = excluded.synced_at;

    with up as (
      insert into public.nckh_rows as o (page, row_key, khoa, link, cells)
      select distinct on (r.key) v_page, r.key, left(r.khoa, 200), r.link, r.cells
      from jsonb_to_recordset(s -> 'rows') as r(key text, khoa text, link text, cells jsonb)
      on conflict (page, row_key) do update set khoa = coalesce(excluded.khoa, o.khoa), link = excluded.link,
        cells = excluded.cells, seen_at = excluded.seen_at
      returning (xmax = 0) as is_new
    )
    select count(*), count(*) filter (where is_new) into v_n, v_new from up;
    v_rows := v_rows + v_n;
    v_added := v_added + v_new;
    update public.nckh_pages set row_count = v_n where page = v_page;
  end loop;
  return jsonb_build_object('rows', v_rows, 'added', v_added);
end;
$$;
revoke all on function public.nckh_save(jsonb) from public, anon;
grant execute on function public.nckh_save(jsonb) to authenticated;

notify pgrst, 'reload schema';
