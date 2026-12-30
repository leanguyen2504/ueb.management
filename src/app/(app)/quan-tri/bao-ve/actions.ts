'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { errText } from '@/lib/format';
import type { FormState } from '@/components/FormMessage';

// Quyền quản trị do hàm admin_khoi_phuc trong cơ sở dữ liệu kiểm tra.
export async function restoreDeleted(_: FormState, form: FormData): Promise<FormState> {
  const id = Number(form.get('id'));
  if (!Number.isSafeInteger(id) || id <= 0) return { error: 'Mục không hợp lệ.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('admin_khoi_phuc', { p_log: id });
  if (error) return { error: errText(error) };
  const r = data as { xong: number; loi: number };
  revalidatePath('/', 'layout');
  return { ok: `Đã khôi phục ${r.xong} mục${r.loi ? `, ${r.loi} mục không khôi phục được` : ''}.` };
}
