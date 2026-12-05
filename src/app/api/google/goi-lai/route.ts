import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { connectGoogle } from '@/lib/google-calendar/invite';

// Google chuyển về đây sau khi người dùng cho phép.
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const back = (msg?: string) => {
    const res = NextResponse.redirect(new URL(msg ? `/dat-lich?loi=${encodeURIComponent(msg)}` : '/dat-lich?google=ok', request.url));
    res.cookies.delete({ name: 'google_oauth_state', path: '/api/google' });
    return res;
  };
  const sp = request.nextUrl.searchParams;
  const state = request.cookies.get('google_oauth_state')?.value;
  if (sp.get('error')) return back('Bạn chưa cho phép kết nối Google.');
  if (!state || state !== sp.get('state') || !sp.get('code')) return back('Phiên kết nối Google đã hết hạn. Hãy bấm Kết nối lại.');
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return NextResponse.redirect(new URL('/dang-nhap', request.url));
  try {
    await connectGoogle(userId, sp.get('code')!);
  } catch (e) {
    return back(`Không kết nối được Google: ${(e as Error).message}`);
  }
  return back();
}
