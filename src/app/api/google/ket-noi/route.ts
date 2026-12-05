import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { googleAuthUrl } from '@/lib/google-calendar/invite';

// Bắt đầu kết nối Google Calendar (để gửi lời mời khi xác nhận lịch hẹn).
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return NextResponse.redirect(new URL('/dang-nhap', request.url));
  const state = randomBytes(24).toString('base64url');
  const url = googleAuthUrl(state);
  if (!url) return NextResponse.redirect(new URL('/dat-lich?loi=' + encodeURIComponent('Hệ thống chưa cấu hình kết nối Google.'), request.url));
  const res = NextResponse.redirect(url);
  res.cookies.set('google_oauth_state', state, { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/google', maxAge: 600 });
  return res;
}
