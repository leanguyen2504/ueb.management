'use server';

// Thời khóa biểu nháp ở trang Thông tin CORE (bảng core_tkb, SQL 20261225100003). RLS: chỉ chủ xem và sửa.
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { errText } from '@/lib/format';
import type { FormState } from '@/components/FormMessage';
import { TKB_KINDS, TKB_MAX, courseBase, isDay, isTerm, sessionsOf, termLabel, tkbKey, toMin, type TermWeeks, type TkbInput, type TkbKind, type TkbRow } from '@/lib/tkb';

const EXPIRED = { error: 'Phiên đăng nhập đã hết, hãy đăng nhập lại.' };
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);
const kindOf = (v: unknown): TkbKind | null => (typeof v === 'string' && Object.hasOwn(TKB_KINDS, v) ? (v as TkbKind) : null);
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '') || null;
const time = (v: unknown) => (typeof v === 'string' ? v.match(/^([01]\d|2[0-3]):[0-5]\d/)?.[0] ?? null : null);

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, uid: data.user?.id ?? null };
}

function clean(r: TkbInput): TkbInput | null {
  const title = text(r?.title, 300);
  if (!title) return null;
  let starts = time(r.starts), ends = time(r.ends);
  if (!starts || !ends || toMin(ends) <= toMin(starts)) starts = ends = null;
  return {
    title, starts, ends, kind: kindOf(r.kind), course_code: text(r.course_code, 60), class_code: text(r.class_code, 100), lecturer: text(r.lecturer, 300),
    weekday: Number.isInteger(r.weekday) && r.weekday! >= 2 && r.weekday! <= 8 ? r.weekday : null,
    room: text(r.room, 200), weeks: text(r.weeks, 200), note: text(r.note, 1000),
  };
}

// Thêm nhiều lớp cùng lúc; lớp đã có trong kỳ thì bỏ qua, nên dán lại không làm mất phần đã xếp.
export async function addTkb(term: string, input: TkbInput[]): Promise<FormState> {
  if (!isTerm(term) || !Array.isArray(input)) return { error: 'Học kỳ không hợp lệ.' };
  if (input.length > TKB_MAX) return { error: `Mỗi lần thêm tối đa ${TKB_MAX} dòng.` };
  const { supabase, uid } = await me();
  if (!uid) return EXPIRED;
  const { data: old, error: e0 } = await supabase.from('core_tkb')
    .select('title, course_code, class_code, lecturer, weekday, starts, ends, room, weeks, note, kind').eq('user_id', uid).eq('term', term).limit(TKB_MAX).returns<TkbInput[]>();
  if (e0) return { error: errText(e0) };
  const seen = new Set((old ?? []).map(tkbKey));
  const rows = [];
  for (const r of input) {
    const c = clean(r);
    if (!c || seen.has(tkbKey(c))) continue;
    seen.add(tkbKey(c));
    rows.push({ ...c, term, user_id: uid });
  }
  if (!rows.length) return { error: 'Không có lớp mới nào: các dòng này đã có trong bảng.' };
  if ((old?.length ?? 0) + rows.length > TKB_MAX) return { error: `Mỗi kỳ chứa tối đa ${TKB_MAX} dòng. Hãy chỉ lấy học phần CORE của bạn, hoặc xoá bớt lớp chưa xếp.` };
  const { error } = await supabase.from('core_tkb').insert(rows);
  if (error) return { error: errText(error) };
  revalidatePath('/core/tkb');
  const dup = input.length - rows.length;
  return { ok: `Đã thêm ${rows.length} lớp${dup ? `, bỏ qua ${dup} dòng đã có` : ''}.` };
}

export async function updateTkb(id: string, input: TkbInput): Promise<FormState> {
  const c = uuid(id) ? clean(input) : null;
  if (!c) return { error: 'Cần có tên học phần hoặc tên lịch.' };
  const { supabase, uid } = await me();
  if (!uid) return EXPIRED;
  const { data, error } = await supabase.from('core_tkb').update(c).eq('id', id).eq('user_id', uid).select('id');
  if (error) return { error: errText(error) };
  if (!data?.length) return { error: 'Dòng này không còn trong bảng.' };
  revalidatePath('/core/tkb');
  return { ok: 'Đã lưu.' };
}

export async function setTkbKind(id: string, kind: string): Promise<FormState> {
  if (!uuid(id)) return { error: 'Dòng không hợp lệ.' };
  const { supabase, uid } = await me();
  if (!uid) return EXPIRED;
  const { data, error } = await supabase.from('core_tkb').update({ kind: kindOf(kind) }).eq('id', id).eq('user_id', uid).select('id');
  if (error) return { error: errText(error) };
  if (!data?.length) return { error: 'Dòng này không còn trong bảng.' };
  revalidatePath('/core/tkb');
  return { ok: '' };
}

export async function deleteTkb(id: string): Promise<FormState> {
  if (!uuid(id)) return { error: 'Dòng không hợp lệ.' };
  const { supabase, uid } = await me();
  if (!uid) return EXPIRED;
  const { error } = await supabase.from('core_tkb').delete().eq('id', id).eq('user_id', uid);
  if (error) return { error: errText(error) };
  revalidatePath('/core/tkb');
  return { ok: 'Đã xoá.' };
}

// Dọn các lớp chưa xếp của kỳ; lớp đã xếp luôn được giữ.
export async function clearUnplaced(term: string): Promise<FormState> {
  if (!isTerm(term)) return { error: 'Học kỳ không hợp lệ.' };
  const { supabase, uid } = await me();
  if (!uid) return EXPIRED;
  const { data, error } = await supabase.from('core_tkb').delete().eq('user_id', uid).eq('term', term).is('kind', null).select('id');
  if (error) return { error: errText(error) };
  revalidatePath('/core/tkb');
  return { ok: `Đã xoá ${data?.length ?? 0} lớp chưa xếp.` };
}

/* ---------- Xuất lên Lịch ---------- */
const AS_ITEM: Record<TkbKind, { kind: string; teach_kind: string | null; role: string | null }> = {
  tro_giang: { kind: 'giang_day', teach_kind: 'tro_giang', role: 'tro_giang' },
  tham_gia: { kind: 'giang_day', teach_kind: 'nghe_giang', role: 'tham_du' },
  giang_day: { kind: 'giang_day', teach_kind: 'dai_hoc', role: 'giang_vien_chinh' },
  khac: { kind: 'khac', teach_kind: null, role: null },
};
const NEED_SQL = { error: 'Phần xuất lên Lịch đang chờ cập nhật cơ sở dữ liệu (SQL 20261225100004_xuat_lich_tkb.sql).' };
const refreshCalendar = () => { revalidatePath('/core/tkb'); revalidatePath('/lich', 'layout'); };

// Mỗi buổi của các lớp đã xếp thành một lịch cá nhân dự kiến. Xuất lại thì cập nhật, không tạo trùng (hàm export_tkb).
export async function exportTkb(term: string, tw: TermWeeks): Promise<FormState> {
  if (!isTerm(term)) return { error: 'Học kỳ không hợp lệ.' };
  const weeks: TermWeeks = { from: isDay(tw?.from) ? tw.from : null, weeks: Math.min(30, Math.max(1, Math.round(Number(tw?.weeks)) || 15)) };
  const { supabase, uid } = await me();
  if (!uid) return EXPIRED;
  const [{ data: rows, error: e0 }, { data: regs }] = await Promise.all([
    supabase.from('core_tkb').select('id, title, course_code, class_code, lecturer, weekday, starts, ends, room, weeks, note, kind')
      .eq('user_id', uid).eq('term', term).not('kind', 'is', null).limit(TKB_MAX).returns<TkbRow[]>(),
    supabase.from('core_registrations').select('course_code, status').eq('user_id', uid).limit(2000).returns<{ course_code: string | null; status: string | null }[]>(),
  ]);
  if (e0) return { error: errText(e0) };
  const cores = new Map<string, string>();
  for (const r of regs ?? []) {
    const b = courseBase(r.course_code);
    if (b && !cores.has(b) && !['DELETED', 'REJECTED'].includes((r.status || '').toUpperCase())) cores.set(b, r.course_code!);
  }
  // Thiếu ngày tuần 1 mà vẫn xuất thì các buổi đã xuất của lớp đó sẽ bị gỡ nhầm.
  if ((rows ?? []).some((r) => sessionsOf(r, term, weeks).issue === 'need_start')) return { error: 'Hãy chọn ngày bắt đầu tuần 1 của kỳ.' };
  const items = (rows ?? []).flatMap((r) => sessionsOf(r, term, weeks).days.map((day) => ({
    ...AS_ITEM[r.kind!], tkb_id: r.id, tkb_day: day, title: r.title,
    starts_at: `${day}T${r.starts!.slice(0, 5)}:00+07:00`, ends_at: `${day}T${r.ends!.slice(0, 5)}:00+07:00`,
    location: r.room, core_course: cores.get(courseBase(r.course_code) ?? '')?.slice(0, 60) ?? null,
    description: [[r.course_code, r.class_code].filter(Boolean).join(' · '), r.lecturer && `Giảng viên: ${r.lecturer}`, r.note, `Xuất từ bảng xếp lịch ${termLabel(term)}`].filter(Boolean).join('\n'),
  })));
  if (!items.length) return { error: 'Chưa có buổi nào để xuất. Hãy kiểm tra thứ, giờ và tuần học của các lớp đã xếp.' };
  if (items.length > 3000) return { error: 'Quá nhiều buổi (tối đa 3000). Hãy bớt lớp đã xếp.' };
  const { data, error } = await supabase.rpc('export_tkb', { p_term: term, p_items: items });
  if (error) return error.code === 'PGRST202' ? NEED_SQL : { error: errText(error) };
  const { added, removed, total } = data as { added: number; removed: number; total: number };
  refreshCalendar();
  if (!added && !removed) return { ok: `Lịch đã khớp với bảng này, không có gì thay đổi (đang có ${total} buổi).` };
  return { ok: `Đã xuất lên Lịch: thêm ${added} buổi${removed ? `, thay hoặc gỡ ${removed} buổi cũ` : ''}. Hiện có ${total} buổi của kỳ này trên Lịch.` };
}

export async function unexportTkb(term: string): Promise<FormState> {
  if (!isTerm(term)) return { error: 'Học kỳ không hợp lệ.' };
  const { supabase, uid } = await me();
  if (!uid) return EXPIRED;
  const { data, error } = await supabase.rpc('export_tkb', { p_term: term, p_items: [] });
  if (error) return error.code === 'PGRST202' ? NEED_SQL : { error: errText(error) };
  const { removed, total } = data as { removed: number; total: number };
  refreshCalendar();
  return { ok: `Đã gỡ ${removed} buổi khỏi Lịch${total ? `, giữ ${total} buổi đã qua, đã xác nhận hoặc bạn đã sửa tay` : ''}.` };
}
