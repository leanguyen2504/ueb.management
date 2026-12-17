-- Khi chủ trang xác nhận lịch hẹn, hệ thống tạo sự kiện trên Google Calendar của chủ trang,
-- mời người đặt (Google gửi thư mời có nút Có/Không và link Google Meet).
-- Chủ trang kết nối tài khoản Google một lần trên trang Đặt lịch (OAuth, quyền calendar.events).

-- Tài khoản Google đã kết nối. Token làm mới chỉ máy chủ đọc (khóa service), đã mã hóa.
create table public.google_accounts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  google_email text not null check (char_length(google_email) <= 320),
  refresh_token_enc text not null,
  connected_at timestamptz not null default now(),
  last_error text check (char_length(last_error) <= 1000)
);
alter table public.google_accounts enable row level security;
revoke all on public.google_accounts from anon, authenticated;
grant select (user_id, google_email, connected_at, last_error) on public.google_accounts to authenticated;
grant delete on public.google_accounts to authenticated;
create policy google_accounts_read on public.google_accounts for select to authenticated
  using (user_id = (select auth.uid()));
create policy google_accounts_delete on public.google_accounts for delete to authenticated
  using (user_id = (select auth.uid()));

-- Sự kiện Google đã tạo cho lịch hẹn và link Meet. Chỉ máy chủ ghi (khóa service).
alter table public.bookings
  add column google_event_id text check (char_length(google_event_id) <= 1024),
  add column meet_url text check (char_length(meet_url) <= 500);

-- Trang trạng thái của khách: thêm link Meet khi đã xác nhận.
drop function public.booking_by_token(uuid);
create function public.booking_by_token(p_token uuid)
returns table (
  host_name text, topic text, starts_at timestamptz, ends_at timestamptz,
  status public.booking_status, response_note text, location text, meet_url text
)
language sql stable security definer
set search_path = ''
as $$
  select coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1)), k.topic, k.starts_at, k.ends_at, k.status,
         k.response_note, case when k.status = 'accepted' then b.location end,
         case when k.status = 'accepted' then k.meet_url end
  from public.bookings k
  join public.profiles p on p.id = k.host_id
  left join public.booking_pages b on b.user_id = k.host_id
  where k.guest_token = p_token;
$$;
revoke execute on function public.booking_by_token(uuid) from public;
grant execute on function public.booking_by_token(uuid) to anon, authenticated;
