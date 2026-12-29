'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { errText } from '@/lib/format';
import { cleanHidden } from '@/lib/account-menu';

// Lưu danh sách mục đã ẩn trong menu ảnh đại diện (SQL 20261229200001). RLS: chỉ dòng của mình.
export async function saveHiddenMenu(hidden: string[]): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: 'Phiên đăng nhập đã hết, hãy đăng nhập lại.' };
  const { error } = await supabase.from('menu_an').upsert({ user_id: data.user.id, muc: cleanHidden(hidden), updated_at: new Date().toISOString() });
  if (error) return { error: errText(error) };
  revalidatePath('/', 'layout');
  return {};
}
