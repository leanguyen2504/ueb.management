import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { decryptSecret, encryptSecret } from '@/lib/jira/server';
import { serverEnv, TIMEZONE } from '@/lib/env';

// Gửi lời mời Google Calendar (kèm Google Meet) cho người đặt khi chủ trang xác nhận lịch hẹn.
// Chủ trang kết nối tài khoản Google của mình một lần (OAuth, quyền calendar.events). Sự kiện
// nằm trên lịch chính của chủ trang; Google tự gửi thư mời có nút Có/Không cho người đặt.
// Hủy hoặc từ chối sau khi đã mời thì xóa sự kiện, Google báo hủy cho người đặt.

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
export const GOOGLE_SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/calendar.events'];

export function googleOAuthConfig() {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret || !process.env.TOKEN_ENCRYPTION_KEY) return null;
  return { clientId, clientSecret, redirectUri: `${serverEnv.appUrl().replace(/\/+$/, '')}/api/google/goi-lai` };
}

export function googleAuthUrl(state: string) {
  const c = googleOAuthConfig();
  if (!c) return null;
  const q = new URLSearchParams({
    client_id: c.clientId,
    redirect_uri: c.redirectUri,
    response_type: 'code',
    scope: GOOGLE_SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });
  return `${AUTH_URL}?${q}`;
}

async function tokenRequest(body: Record<string, string>) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, string>;
  if (!res.ok) throw new GoogleError(json.error || `HTTP ${res.status}`, json.error === 'invalid_grant');
  return json;
}

class GoogleError extends Error {
  constructor(message: string, readonly revoked = false) {
    super(message);
  }
}

// Đổi mã từ Google lấy token, lưu (mã hóa) cho người dùng.
export async function connectGoogle(userId: string, code: string) {
  const c = googleOAuthConfig();
  if (!c) throw new Error('Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.');
  const t = await tokenRequest({ code, client_id: c.clientId, client_secret: c.clientSecret, redirect_uri: c.redirectUri, grant_type: 'authorization_code' });
  if (!t.refresh_token) throw new Error('Google không trả về quyền dùng lâu dài. Hãy thử kết nối lại.');
  if (!String(t.scope || '').includes('calendar.events')) throw new Error('Bạn chưa cho phép quyền quản lý sự kiện lịch. Hãy kết nối lại và đánh dấu ô quyền lịch.');
  const info = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${t.access_token}` }, cache: 'no-store' })
    .then((r) => r.json() as Promise<{ email?: string }>)
    .catch(() => ({ email: undefined }));
  const admin = createAdminClient();
  const { error } = await admin.from('google_accounts').upsert({
    user_id: userId,
    google_email: (info.email || 'Tài khoản Google').slice(0, 320),
    refresh_token_enc: encryptSecret(t.refresh_token),
    connected_at: new Date().toISOString(),
    last_error: null,
  });
  if (error) throw new Error(error.message);
}

async function accessTokenFor(userId: string): Promise<string | null> {
  const c = googleOAuthConfig();
  if (!c) return null;
  const admin = createAdminClient();
  const { data } = await admin.from('google_accounts').select('refresh_token_enc').eq('user_id', userId).maybeSingle();
  if (!data) return null;
  try {
    const t = await tokenRequest({ refresh_token: decryptSecret(data.refresh_token_enc), client_id: c.clientId, client_secret: c.clientSecret, grant_type: 'refresh_token' });
    return t.access_token;
  } catch (e) {
    await noteError(userId, e instanceof GoogleError && e.revoked ? 'Kết nối Google đã hết hạn hoặc bị thu hồi. Hãy kết nối lại.' : `Không lấy được quyền Google: ${(e as Error).message}`);
    return null;
  }
}

async function noteError(userId: string, msg: string | null) {
  await createAdminClient().from('google_accounts').update({ last_error: msg?.slice(0, 1000) ?? null }).eq('user_id', userId);
}

type BookingRow = {
  id: string; host_id: string; requester_id: string | null; guest_name: string | null; guest_email: string | null;
  starts_at: string; ends_at: string; topic: string; note: string | null; status: string; google_event_id: string | null; guest_token: string;
};

// Đưa sự kiện Google về đúng trạng thái lịch hẹn: đã xác nhận mà chưa mời thì tạo và mời;
// đã hủy/từ chối mà còn sự kiện thì xóa. Gọi sau khi trạng thái đã đổi; lỗi không chặn việc xác nhận.
export async function syncBookingInvite(where: { id: string } | { token: string }) {
  if (!googleOAuthConfig()) return;
  const admin = createAdminClient();
  const q = admin.from('bookings').select('id, host_id, requester_id, guest_name, guest_email, starts_at, ends_at, topic, note, status, google_event_id, guest_token');
  const { data: b } = await ('id' in where ? q.eq('id', where.id) : q.eq('guest_token', where.token)).maybeSingle<BookingRow>();
  if (!b) return;
  try {
    if (b.status === 'accepted' && !b.google_event_id) await createInvite(b);
    else if (b.status !== 'accepted' && b.status !== 'pending' && b.google_event_id) await deleteInvite(b);
  } catch (e) {
    await noteError(b.host_id, `Không gửi được lời mời Google cho "${b.topic}": ${(e as Error).message}`);
  }
}

async function createInvite(b: BookingRow) {
  const token = await accessTokenFor(b.host_id);
  if (!token) return;
  const admin = createAdminClient();
  let email = b.guest_email;
  let name = b.guest_name;
  if (b.requester_id) {
    const { data } = await admin.from('profiles').select('email, full_name').eq('id', b.requester_id).maybeSingle();
    email = data?.email ?? email;
    name = data?.full_name || name;
  }
  if (!email) return;
  const { data: page } = await admin.from('booking_pages').select('location').eq('user_id', b.host_id).maybeSingle();
  const location = page?.location && !/^https?:\/\//.test(page.location) ? page.location : undefined;
  const statusLink = `${serverEnv.appUrl().replace(/\/+$/, '')}/hen/trang-thai/${b.guest_token}`;
  const res = await fetch(`${API}?conferenceDataVersion=1&sendUpdates=all`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      summary: b.topic,
      description: [b.note, page?.location && /^https?:\/\//.test(page.location) ? `Link họp: ${page.location}` : null, `Xem hoặc hủy lịch hẹn: ${statusLink}`].filter(Boolean).join('\n\n'),
      location,
      start: { dateTime: b.starts_at, timeZone: TIMEZONE },
      end: { dateTime: b.ends_at, timeZone: TIMEZONE },
      attendees: [{ email, displayName: name || undefined }],
      guestsCanModify: false,
      reminders: { useDefault: true },
      conferenceData: { createRequest: { requestId: b.id, conferenceSolutionKey: { type: 'hangoutsMeet' } } },
    }),
  });
  const ev = (await res.json().catch(() => ({}))) as { id?: string; hangoutLink?: string; error?: { message?: string } };
  if (!res.ok || !ev.id) throw new Error(ev.error?.message || `HTTP ${res.status}`);
  await admin.from('bookings').update({ google_event_id: ev.id, meet_url: ev.hangoutLink ?? null }).eq('id', b.id);
  await noteError(b.host_id, null);
}

async function deleteInvite(b: BookingRow) {
  const token = await accessTokenFor(b.host_id);
  if (!token) return;
  const res = await fetch(`${API}/${encodeURIComponent(b.google_event_id!)}?sendUpdates=all`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok && res.status !== 404 && res.status !== 410) throw new Error(`HTTP ${res.status}`);
  await createAdminClient().from('bookings').update({ google_event_id: null }).eq('id', b.id);
}

// Ngắt kết nối: thu hồi quyền ở Google (nếu được) rồi xóa token.
export async function disconnectGoogle(userId: string) {
  const admin = createAdminClient();
  const { data } = await admin.from('google_accounts').select('refresh_token_enc').eq('user_id', userId).maybeSingle();
  if (data) {
    try {
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(decryptSecret(data.refresh_token_enc))}`, { method: 'POST', cache: 'no-store' });
    } catch {
      // Thu hồi thất bại vẫn xóa token ở phía mình.
    }
  }
  await admin.from('google_accounts').delete().eq('user_id', userId);
}
