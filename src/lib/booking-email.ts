import 'server-only';
import nodemailer from 'nodemailer';
import { createAdminClient } from '@/lib/supabase/admin';
import { serverEnv } from '@/lib/env';
import { fmtTime, vnDay } from '@/lib/format';

// Email cho người đặt lịch: khi gửi yêu cầu (kèm link xem trạng thái), khi chủ trang
// xác nhận (kèm địa điểm / link họp), từ chối hoặc hủy. Gửi qua SMTP (vd. Gmail + mật khẩu ứng dụng).
// Chưa cấu hình SMTP thì bỏ qua; lỗi gửi thư không chặn việc đặt/xác nhận.

export type BookingMailKind = 'received' | 'accepted' | 'declined' | 'cancelled';

function smtp() {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASSWORD || '').replace(/\s+/g, '');
  if (!host || !user || !pass) return null;
  const port = Number(process.env.SMTP_PORT) || 465;
  return { host, port, user, pass, from: (process.env.EMAIL_FROM || '').trim() || user };
}

export const isBookingEmailEnabled = () => Boolean(smtp());

const WEEKDAY = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const isUrl = (s: string | null | undefined): s is string => Boolean(s && /^https?:\/\/\S+$/.test(s));

export function whenText(startsAt: string, endsAt: string) {
  const d = vnDay(startsAt);
  const wd = WEEKDAY[new Date(`${d}T00:00:00Z`).getUTCDay()];
  return `${wd}, ${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}, ${fmtTime(startsAt)} – ${fmtTime(endsAt)} (giờ Việt Nam)`;
}

function gcalLink(topic: string, host: string, startsAt: string, endsAt: string, details: string) {
  const f = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: `${topic} (với ${host})`, dates: `${f(startsAt)}/${f(endsAt)}`, details, ctz: 'Asia/Ho_Chi_Minh' });
  return `https://calendar.google.com/calendar/render?${q}`;
}

// Nội dung thư (tách riêng để kiểm thử).
export function bookingMail(kind: BookingMailKind, b: {
  host: string; name: string | null; topic: string; startsAt: string; endsAt: string;
  location: string | null; meetUrl: string | null; responseNote: string | null; statusUrl: string;
}) {
  const when = whenText(b.startsAt, b.endsAt);
  const subject = {
    received: `Đã nhận yêu cầu lịch hẹn với ${b.host}`,
    accepted: `${b.host} đã xác nhận lịch hẹn: ${b.topic}`,
    declined: `${b.host} chưa nhận lịch hẹn: ${b.topic}`,
    cancelled: `Lịch hẹn với ${b.host} đã bị hủy: ${b.topic}`,
  }[kind];
  const intro = {
    received: `${b.host} đã nhận được yêu cầu lịch hẹn của bạn. Bạn sẽ nhận email khi ${b.host} xác nhận.`,
    accepted: `${b.host} đã xác nhận lịch hẹn với bạn.`,
    declined: `${b.host} không nhận được lịch hẹn vào giờ này. Bạn có thể đặt giờ khác.`,
    cancelled: `${b.host} đã hủy lịch hẹn này.`,
  }[kind];
  const lines: [string, string, string?][] = [['Nội dung', b.topic], ['Thời gian', when]];
  if (kind === 'accepted') {
    if (b.meetUrl) lines.push(['Google Meet', b.meetUrl, b.meetUrl]);
    if (b.location) lines.push([isUrl(b.location) ? 'Link họp' : 'Địa điểm', b.location, isUrl(b.location) ? b.location : undefined]);
  }
  if (b.responseNote) lines.push([`Lời nhắn của ${b.host}`, b.responseNote]);
  const details = [b.meetUrl && `Google Meet: ${b.meetUrl}`, b.location && `Địa điểm / link họp: ${b.location}`].filter(Boolean).join('\n');
  const links: [string, string][] = [[kind === 'received' ? 'Xem trạng thái hoặc hủy yêu cầu' : 'Xem lịch hẹn', b.statusUrl]];
  if (kind === 'accepted') links.push(['Thêm vào Google Calendar', gcalLink(b.topic, b.host, b.startsAt, b.endsAt, details)]);

  const hello = b.name ? `Chào ${b.name},` : 'Chào bạn,';
  const text = [hello, '', intro, '', ...lines.map(([k, v]) => `${k}: ${v}`), '', ...links.map(([k, v]) => `${k}: ${v}`), '', 'Hệ thống quản trị công việc UEB'].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#1f2937">
<p>${esc(hello)}</p><p>${esc(intro)}</p>
<table cellpadding="4" style="border-collapse:collapse">${lines.map(([k, v, href]) => `<tr><td style="color:#6b7280;vertical-align:top">${esc(k)}</td><td><b>${href ? `<a href="${esc(href)}">${esc(v)}</a>` : esc(v).replace(/\n/g, '<br>')}</b></td></tr>`).join('')}</table>
<p>${links.map(([k, v]) => `<a href="${esc(v)}" style="display:inline-block;margin:4px 8px 4px 0;padding:8px 12px;background:#7f1d1d;color:#fff;border-radius:6px;text-decoration:none">${esc(k)}</a>`).join('')}</p>
<p style="color:#6b7280;font-size:12px">Hệ thống quản trị công việc UEB · Thư tự động, vui lòng không trả lời.</p></div>`;
  return { subject, text, html };
}

// Gửi thư cho người đặt của lịch hẹn (theo id hoặc mã trạng thái).
export async function sendBookingEmail(where: { id: string } | { token: string }, kind: BookingMailKind) {
  const cfg = smtp();
  if (!cfg) return;
  try {
    const admin = createAdminClient();
    const q = admin.from('bookings').select('id, host_id, requester_id, guest_name, guest_email, starts_at, ends_at, topic, status, response_note, meet_url, guest_token');
    const { data: b } = await ('id' in where ? q.eq('id', where.id) : q.eq('guest_token', where.token)).maybeSingle();
    if (!b) return;
    const ids = [b.host_id, b.requester_id].filter(Boolean) as string[];
    const [{ data: people }, { data: page }] = await Promise.all([
      admin.from('profiles').select('id, full_name, email').in('id', ids),
      admin.from('booking_pages').select('location').eq('user_id', b.host_id).maybeSingle(),
    ]);
    const host = people?.find((p) => p.id === b.host_id);
    const req = people?.find((p) => p.id === b.requester_id);
    const to = b.guest_email || req?.email;
    if (!to) return;
    const hostName = host?.full_name || host?.email?.split('@')[0] || 'Người nhận lịch';
    const mail = bookingMail(kind, {
      host: hostName, name: b.guest_name || req?.full_name || null, topic: b.topic, startsAt: b.starts_at, endsAt: b.ends_at,
      location: page?.location ?? null, meetUrl: b.meet_url ?? null, responseNote: b.response_note,
      statusUrl: `${serverEnv.appUrl().replace(/\/+$/, '')}/hen/trang-thai/${b.guest_token}`,
    });
    const transport = nodemailer.createTransport({ host: cfg.host, port: cfg.port, secure: cfg.port === 465, auth: { user: cfg.user, pass: cfg.pass } });
    await transport.sendMail({
      from: cfg.from.includes('<') ? cfg.from : `"${hostName} qua UEB" <${cfg.from}>`,
      replyTo: host?.email || undefined,
      to, subject: mail.subject, text: mail.text, html: mail.html,
    });
  } catch (e) {
    console.error('Gửi email lịch hẹn thất bại:', (e as Error).message);
  }
}
