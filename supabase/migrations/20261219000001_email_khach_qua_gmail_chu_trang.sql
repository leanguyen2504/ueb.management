-- Email cho khách đặt lịch (người ngoài trường) mà không cần SMTP riêng của UEB:
-- xếp thư vào hàng chờ cw_private.notification_email_outbox (kind 'booking_guest') của
-- Common Workspace. Edge Function send-notification-emails gửi thư đó từ Gmail cá nhân mà
-- chủ trang đã khai ở Common Workspace (Hồ sơ → Email cá nhân + mật khẩu ứng dụng).
--
-- * Chỉ cho lịch của khách (guest_email có, requester_id rỗng); đồng nghiệp đã có thông báo trong web.
-- * Chủ trang UEB và tài khoản Common Workspace có thể là hai tài khoản của cùng một người
--   (cw_private.person_user_ids); lấy tài khoản nào đã khai Gmail gửi thư.
-- * Chủ trang chưa khai Gmail thì không xếp thư (không để thư nằm chờ vô ích).
-- * Khi: khách gửi yêu cầu; chủ trang xác nhận, từ chối, hoặc chủ trang hủy. Khách tự hủy thì không gửi.
-- * Lỗi xếp thư không chặn việc đặt / xác nhận lịch.
-- * Nếu sau này cài SMTP_* cho UEB thì src/lib/booking-email.ts cũng gửi: khi đó bỏ trigger này để khách không nhận hai thư.

create or replace function private.booking_guest_email_via_cw()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  app constant text := 'https://uebmanagement.vercel.app';
  sender uuid;
  host text;
  place text;
  span text;
  link text;
  subj text;
  body text;
begin
  if new.guest_email is null or new.requester_id is not null then
    return null;
  end if;

  select u into sender
  from unnest(cw_private.person_user_ids(new.host_id)) with ordinality as t(u, ord)
  join cw.member_profiles m on m.user_id = t.u and m.personal_email is not null
  join cw_private.mail_senders s on s.user_id = t.u
  order by t.ord
  limit 1;
  if sender is null then
    return null;
  end if;

  select coalesce(nullif(p.full_name, ''), split_part(p.email, '@', 1)) into host from public.profiles p where p.id = new.host_id;
  host := coalesce(host, 'người nhận lịch');
  select nullif(b.location, '') into place from public.booking_pages b where b.user_id = new.host_id;
  span := to_char(new.starts_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI') || '–' || to_char(new.ends_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI')
          || ' ngày ' || to_char(new.starts_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY') || ' (giờ Việt Nam)';
  link := app || '/hen/trang-thai/' || new.guest_token;

  if tg_op = 'INSERT' then
    subj := 'Đã nhận yêu cầu đặt lịch với ' || host;
    body := 'Chào ' || coalesce(new.guest_name, 'bạn') || E',\n\nYêu cầu gặp ' || host || ' vào ' || span
         || coalesce(' về "' || nullif(new.topic, '') || '"', '') || E' đã được gửi.\n'
         || host || E' sẽ xác nhận hoặc từ chối; bạn sẽ nhận email khi có kết quả. Có thể xem trạng thái hoặc hủy yêu cầu bằng link bên dưới.';
  elsif new.status is distinct from old.status and new.status = 'accepted' then
    subj := 'Lịch hẹn đã được xác nhận: ' || span;
    body := 'Chào ' || coalesce(new.guest_name, 'bạn') || E',\n\n' || host || ' đã xác nhận lịch hẹn vào ' || span || '.'
         || coalesce(E'\nĐịa điểm / link họp: ' || place, '')
         || coalesce(E'\nGoogle Meet: ' || nullif(new.meet_url, ''), '')
         || coalesce(E'\nLời nhắn: ' || nullif(new.response_note, ''), '')
         || E'\n\nTrang trạng thái có nút thêm vào Google Calendar. Nếu không tham dự được, hãy hủy bằng link bên dưới để ' || host || ' biết.';
  elsif new.status is distinct from old.status and new.status = 'declined' then
    subj := host || ' chưa nhận được lịch hẹn ' || span;
    body := 'Chào ' || coalesce(new.guest_name, 'bạn') || E',\n\n' || host || ' chưa nhận được lịch hẹn vào ' || span || '.'
         || coalesce(E'\nLời nhắn: ' || nullif(new.response_note, ''), '')
         || E'\n\nBạn có thể chọn khung giờ khác trên trang đặt lịch.';
  elsif new.status is distinct from old.status and new.status = 'cancelled' and auth.uid() = new.host_id then
    subj := 'Lịch hẹn đã bị hủy: ' || span;
    body := 'Chào ' || coalesce(new.guest_name, 'bạn') || E',\n\n' || host || ' đã hủy lịch hẹn vào ' || span || '.'
         || coalesce(E'\nLời nhắn: ' || nullif(new.response_note, ''), '')
         || E'\n\nBạn có thể đặt khung giờ khác trên trang đặt lịch.';
  else
    return null;
  end if;

  begin
    insert into cw_private.notification_email_outbox (recipient_id, to_email, kind, subject, body, link)
    values (sender, new.guest_email, 'booking_guest', left(subj, 250), body, link);
  exception when others then
    raise warning 'UEB booking guest email not queued: %', sqlerrm;
  end;
  return null;
end;
$$;

revoke execute on function private.booking_guest_email_via_cw() from public, anon, authenticated;

drop trigger if exists bookings_guest_email on public.bookings;
create trigger bookings_guest_email
  after insert or update of status on public.bookings
  for each row execute function private.booking_guest_email_via_cw();
