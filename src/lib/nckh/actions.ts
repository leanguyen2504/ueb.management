'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { errText } from '@/lib/format';
import type { FormState } from '@/components/FormMessage';

// Gán hoặc gỡ giảng viên (Cổng NCKH) khỏi bộ môn. Cơ sở dữ liệu kiểm tra quyền (nckh_set_unit).
export async function setNckhUnit(groupId: string, keys: string[], on: boolean): Promise<FormState> {
  if (!/^[0-9a-f-]{36}$/i.test(groupId) || !Array.isArray(keys) || !keys.every((k) => typeof k === 'string')) return { error: 'Dữ liệu không hợp lệ.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('nckh_set_unit', { p_group: groupId, p_keys: keys, p_on: on });
  if (error) return { error: errText(error) };
  revalidatePath('/nhom', 'layout');
  const n = Number(data ?? 0);
  if (n < keys.length) return { ok: `Đã ${on ? 'gán' : 'gỡ'} ${n}/${keys.length} người; người còn lại vừa được đổi ở nơi khác.` };
  return { ok: `Đã ${on ? 'gán' : 'gỡ'} ${n} người.` };
}
