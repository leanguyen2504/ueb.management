'use server';

// Báo cáo lỗi / Đề xuất. RLS: ai đang hoạt động cũng gửi được; chỉ quản trị đổi trạng thái, phản hồi.
import { revalidatePath } from 'next/cache';
import { requireSession } from '@/lib/session';
import { errText } from '@/lib/format';
import type { FormState } from '@/components/FormMessage';
import { STATUS } from './labels';

const PATH = '/bao-loi';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function sendReport(_prev: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireSession();
  const title = String(form.get('title') || '').trim().slice(0, 160);
  if (title.length < 3) return { error: 'Hãy ghi ngắn gọn lỗi hoặc đề xuất.' };
  const page = String(form.get('page') || '').trim().split(/[?#]/)[0].slice(0, 200);
  const { error } = await supabase.from('feedback_reports').insert({
    kind: form.get('kind') === 'de_xuat' ? 'de_xuat' : 'loi',
    title,
    body: String(form.get('body') || '').trim().slice(0, 4000) || null,
    page: page.startsWith('/') ? page : null,
  });
  if (error) return { error: errText(error) };
  revalidatePath(PATH);
  return { ok: 'Đã gửi. Bạn sẽ nhận thông báo khi có phản hồi.' };
}

export async function answerReport(_prev: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireSession();
  const id = String(form.get('id') || '');
  const status = String(form.get('status') || '');
  if (!uuid.test(id) || !(status in STATUS)) return { error: 'Trạng thái không hợp lệ.' };
  const { error, count } = await supabase.from('feedback_reports')
    .update({ status, reply: String(form.get('reply') || '').trim().slice(0, 2000) || null }, { count: 'exact' }).eq('id', id);
  if (error) return { error: errText(error) };
  if (!count) return { error: 'Chỉ quản trị hệ thống được cập nhật.' };
  revalidatePath(PATH);
  return { ok: 'Đã lưu và báo cho người gửi.' };
}
