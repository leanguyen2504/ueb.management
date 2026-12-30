'use server';

// Nơi lưu (UEB hay Common Workspace) do hàm trong CSDL quyết định theo người đăng nhập.
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { errText } from '@/lib/format';
import { CV_SECTIONS } from '@/lib/ho-so-cv';
import type { FormState } from '@/components/FormMessage';

const done = (ok: string) => { revalidatePath('/tai-khoan'); return { ok }; };

export async function saveCvItem(_: FormState, fd: FormData): Promise<FormState> {
  const sec = CV_SECTIONS.find((s) => s.key === fd.get('muc'));
  if (!sec) return { error: 'Mục hồ sơ không hợp lệ.' };
  const id = String(fd.get('id') ?? '');
  const item: Record<string, string | boolean | null> = id ? { id } : {};
  for (const f of sec.fields) {
    if (f.type === 'checkbox') { item[f.key] = fd.get(f.key) === 'on' || null; continue; }
    let v = String(fd.get(f.key) ?? '').replace(/\r\n/g, '\n').trim().slice(0, f.max ?? 160);
    if (f.required && !v) return { error: `Hãy nhập ${f.label.toLowerCase()}.` };
    if (v && f.type === 'month' && !/^\d{4}-\d{2}$/.test(v)) return { error: `${f.label}: hãy ghi dạng năm-tháng, ví dụ 2026-09.` };
    if (v && f.type === 'url') {
      if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
      if (/\s/.test(v) || !URL.canParse(v)) return { error: `${f.label} chưa đúng.` };
    }
    item[f.key] = v || null;
  }
  if (item.current) item.end = null;
  if (item.start && item.end && item.end < item.start) return { error: 'Thời gian kết thúc phải sau lúc bắt đầu.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('luu_ho_so_cv', { p_muc: sec.key, p_gia_tri: item });
  return error ? { error: errText(error) } : done('Đã lưu.');
}

export async function saveSkills(_: FormState, fd: FormData): Promise<FormState> {
  const list = [...new Set(String(fd.get('skills') ?? '').split(/[\n,;]/).map((x) => x.trim().slice(0, 100)).filter(Boolean))].slice(0, 100);
  const supabase = await createClient();
  const { error } = await supabase.rpc('luu_ho_so_cv', { p_muc: 'skills', p_gia_tri: list });
  return error ? { error: errText(error) } : done('Đã lưu.');
}

export async function removeCvItem(muc: string, id: string): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('xoa_muc_ho_so_cv', { p_muc: muc, p_id: id });
  return error ? { error: errText(error) } : done('Đã xóa.');
}
