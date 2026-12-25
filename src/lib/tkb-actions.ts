'use server';

// Thời khóa biểu nháp ở trang Thông tin CORE (bảng core_tkb, SQL 20261225100003). RLS: chỉ chủ xem và sửa.
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { errText } from '@/lib/format';
import type { FormState } from '@/components/FormMessage';
import { TKB_KINDS, TKB_MAX, isTerm, tkbKey, toMin, type TkbInput, type TkbKind } from '@/lib/tkb';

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
