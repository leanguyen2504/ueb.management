'use server';

// Kéo thả trên lịch: dời một mục sang giờ / ngày khác hoặc kéo mép dưới để đổi giờ kết thúc.
// Quyền thật sự do RLS và trigger kiểm tra (lịch nhóm: quyền sửa nhóm; lịch cá nhân: chủ lịch
// hoặc người giao việc).
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { errText } from '@/lib/format';
import { TABLE_LABEL, type CalTable } from '@/components/calendar/types';
import { KIND_LABEL, type PersonalKind } from '@/lib/attendance';
import { EVENT_KIND_LABEL, type EventKind } from '@/lib/types';

const UUID = /^[0-9a-f-]{36}$/i;
const MAX_MS = 62 * 86400000;

export async function moveCalendarItem(editId: string, starts_at: string, ends_at: string): Promise<{ error?: string }> {
  const [kind, id] = String(editId).split(':');
  const s = Date.parse(starts_at);
  const e = Date.parse(ends_at);
  if (!UUID.test(id ?? '') || Number.isNaN(s) || Number.isNaN(e)) return { error: 'Dữ liệu không hợp lệ.' };
  if (e <= s) return { error: 'Giờ kết thúc phải sau giờ bắt đầu.' };
  if (e - s > MAX_MS) return { error: 'Một mục lịch dài tối đa 62 ngày.' };
  const table = kind === 'event' ? 'events' : kind === 'personal' ? 'personal_items' : null;
  if (!table) return { error: 'Không sửa được loại lịch này.' };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from(table)
    .update({ starts_at: new Date(s).toISOString(), ends_at: new Date(e).toISOString() })
    .eq('id', id)
    .select('id');
  if (error) {
    if (/42501/.test(`${error.code}`)) return { error: 'Bạn không có quyền sửa lịch này.' };
    return { error: errText(error) };
  }
  if (!data?.length) return { error: 'Bạn không có quyền sửa lịch này.' };
  revalidatePath('/', 'layout');
  return {};
}

const TABLES: CalTable[] = ['events', 'bookings', 'personal_items'];
const OPT_KEYS = ['kind', 'role', 'place', 'group_id'];

// Đổi loại lịch (Lịch nhóm, Lịch gặp, Lịch cá nhân). Hàm public.move_calendar_item thêm vào bảng
// đích, xóa ở bảng nguồn và ghi nhật ký trong một giao dịch; quyền cũng do hàm đó kiểm tra.
export async function changeCalendarType(src: CalTable, id: string, dst: CalTable, opts: Record<string, string>): Promise<{ error?: string; ok?: string }> {
  if (!TABLES.includes(src) || !TABLES.includes(dst) || !UUID.test(id ?? '')) return { error: 'Dữ liệu không hợp lệ.' };
  const clean: Record<string, string> = {};
  for (const k of OPT_KEYS) {
    const v = opts?.[k];
    if (typeof v === 'string' && v.trim()) clean[k] = v.trim().slice(0, 64);
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc('move_calendar_item', { src_table: src, src_id: id, dst_table: dst, opts: clean });
  if (error) {
    if (error.code === 'PGRST202') return { error: 'Máy chủ chưa hỗ trợ đổi loại lịch (chưa chạy migration).' };
    return { error: errText(error) };
  }
  revalidatePath('/', 'layout');
  const label = TABLE_LABEL[dst];
  const kind = dst === 'personal_items' ? KIND_LABEL[clean.kind as PersonalKind] : dst === 'events' ? EVENT_KIND_LABEL[clean.kind as EventKind] : '';
  return { ok: `Đã chuyển sang ${label}${kind ? ` · ${kind}` : ''}` };
}

// Đánh dấu (hoặc bỏ dấu) một buổi đã diễn ra và tôi có tham gia. Hàm public.mark_happened kiểm tra quyền,
// rồi lưu bản chụp cố định ở Common Workspace: về sau sửa hay xóa lịch ở đây cũng không mất.
export async function markHappened(table: CalTable, id: string, on: boolean): Promise<{ error?: string }> {
  if (!TABLES.includes(table) || !UUID.test(id ?? '')) return { error: 'Dữ liệu không hợp lệ.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('mark_happened', { p_table: table, p_id: id, p_on: Boolean(on) });
  if (error) return { error: errText(error) };
  revalidatePath('/', 'layout');
  return {};
}
