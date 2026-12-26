import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { userIdForSyncKey } from '@/lib/jira/server';
import { keepCoreExtras, normalizeCore, parseCoreUpload } from '@/lib/core';

// Nhận đăng ký CORE giảng dạy do nút "Đồng bộ Jira → UEB" gửi từ trang core.tradavn.com (đã đăng nhập).
// Xác thực bằng mã đồng bộ Jira của từng người. Chỉ lưu khi email đăng nhập CORE trùng email tài khoản web,
// để không lưu đăng ký của người khác. Mã đăng nhập CORE không bao giờ được gửi về đây.
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '600',
};
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: CORS });

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(request: NextRequest) {
  const auth = request.headers.get('authorization') || '';
  const userId = auth.startsWith('Bearer ') ? await userIdForSyncKey(auth.slice(7).trim()) : null;
  if (!userId) return reply({ error: 'Mã đồng bộ không đúng hoặc đã bị thay. Hãy tạo lại nút trên trang Jira của tôi.' }, 401);
  const text = await request.text();
  if (text.length > 4_000_000) return reply({ error: 'Dữ liệu quá lớn.' }, 413);
  let up;
  try {
    up = parseCoreUpload(JSON.parse(text));
  } catch {
    up = null;
  }
  if (!up) return reply({ error: 'Dữ liệu gửi lên không đúng định dạng.' }, 400);

  const admin = createAdminClient();
  const { data: prof } = await admin.from('profiles').select('email').eq('id', userId).maybeSingle();
  const mine = (prof?.email || '').toLowerCase();
  if (!up.me.email || up.me.email.toLowerCase() !== mine) {
    return reply({ error: `Tài khoản CORE (${up.me.email || 'không rõ email'}) khác email tài khoản web (${mine || '—'}). Hãy đăng nhập CORE bằng đúng email của bạn.` }, 422);
  }

  const fresh = up.items.map(normalizeCore).filter((r) => r !== null);
  const { data: old, error: oldErr } = await admin.from('core_registrations')
    .select('reg_id, docs:raw->_documents, approver:raw->_approver').eq('user_id', userId).limit(2000)
    .returns<{ reg_id: string; docs: unknown; approver: unknown }[]>();
  if (oldErr) return reply({ error: oldErr.message }, 500);
  const rows = keepCoreExtras(fresh, old ?? []);
  const { data: changed, error } = await admin.rpc('core_save_registrations', {
    p_user: userId,
    p_snap: { me: up.me, rows },
  });
  if (error) return reply({ error: error.message }, 500);
  return reply({ ok: true, registrations: rows.length, changed: changed ?? 0 });
}
