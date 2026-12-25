import { NextResponse, type NextRequest } from 'next/server';
import { getSession } from '@/lib/session';
import { errText } from '@/lib/format';
import { parseNckh } from '@/lib/nckh/parse';

// Nhận dữ liệu Cổng NCKH từ trang /nckh/nhan (cửa sổ do nút "Đồng bộ Jira → UEB" mở), bằng phiên đăng nhập web của người bấm.
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== request.headers.get('host')) return NextResponse.json({ error: 'Nguồn gửi không hợp lệ.' }, { status: 403 });
  const s = await getSession();
  if (!s?.ctx?.is_active) return NextResponse.json({ error: 'Hãy đăng nhập web UEB rồi gửi lại.' }, { status: 401 });
  const text = await request.text();
  if (text.length > 4_000_000) return NextResponse.json({ error: 'Dữ liệu quá lớn. Hãy lọc theo từng khoa trên Cổng NCKH rồi bấm lại.' }, { status: 413 });
  let snaps;
  try { snaps = parseNckh(JSON.parse(text)); } catch { snaps = null; }
  if (!snaps) return NextResponse.json({ error: 'Dữ liệu gửi lên không đúng định dạng.' }, { status: 400 });
  if (!snaps.some((x) => x.rows.length)) return NextResponse.json({ error: 'Trang này không có dòng dữ liệu nào.' }, { status: 400 });
  const { data, error } = await s.supabase.rpc('nckh_save', { p_snaps: snaps });
  if (error) {
    const missing = /nckh_save|schema cache/i.test(error.message);
    return NextResponse.json({ error: missing ? 'Chưa bật mục Cổng NCKH: quản trị cần chạy SQL 20261225000001_cong_nckh.sql.' : errText(error) }, { status: 500 });
  }
  return NextResponse.json({ ok: true, ...(data as { rows: number; added: number }) });
}
