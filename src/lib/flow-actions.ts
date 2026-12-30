'use server';

// Sơ đồ việc theo nhánh. Quyền sửa do RLS kiểm tra (quyền Sửa của nhóm); xóa nhánh không xóa việc.
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { errText } from '@/lib/format';
import type { FormState } from '@/components/FormMessage';

const text = (f: FormData, k: string) => String(f.get(k) || '').trim();
const uuid = (v: string) => (/^[0-9a-f-]{36}$/i.test(v) ? v : null);

export async function saveBranch(_prev: FormState, form: FormData): Promise<FormState> {
  const id = uuid(text(form, 'id'));
  const groupId = uuid(text(form, 'group_id'));
  const name = text(form, 'name').slice(0, 120);
  const sort = Math.round(Number(text(form, 'sort') || 0));
  if (!groupId || !name) return { error: 'Nhập tên nhánh.' };
  if (!(sort >= 0 && sort <= 999)) return { error: 'Thứ tự phải từ 0 đến 999.' };
  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from('task_branches').update({ name, sort }).eq('id', id).select('id')
    : await supabase.from('task_branches').insert({ group_id: groupId, name, sort }).select('id');
  if (error) return { error: errText(error) };
  if (!data?.length) return { error: 'Bạn không có quyền sửa nhánh này.' };
  revalidatePath(`/nhom/${groupId}`);
  return { ok: id ? 'Đã lưu nhánh.' : 'Đã thêm nhánh.' };
}

export async function deleteBranch(_prev: FormState, form: FormData): Promise<FormState> {
  const id = uuid(text(form, 'id'));
  if (!id) return { error: 'Thiếu nhánh.' };
  const supabase = await createClient();
  const { data, error } = await supabase.from('task_branches').delete().eq('id', id).select('group_id');
  if (error) return { error: errText(error) };
  if (!data?.length) return { error: 'Bạn không có quyền bỏ nhánh này.' };
  revalidatePath(`/nhom/${data[0].group_id}`);
  return { ok: 'Đã bỏ nhánh, các việc vẫn còn.' };
}

/** Xếp việc vào nhánh ở bước đã chọn; để trống nhánh là bỏ khỏi nhánh. */
export async function placeTask(_prev: FormState, form: FormData): Promise<FormState> {
  const taskId = uuid(text(form, 'task_id'));
  const branchId = uuid(text(form, 'branch_id'));
  const step = Math.round(Number(text(form, 'step') || 0));
  if (!taskId) return { error: 'Thiếu việc.' };
  if (!(step >= 0 && step <= 999)) return { error: 'Bước phải từ 0 đến 999.' };
  const supabase = await createClient();
  const { data, error } = branchId
    ? await supabase.from('task_branch_items').upsert({ task_id: taskId, branch_id: branchId, step }).select('task_id')
    : await supabase.from('task_branch_items').delete().eq('task_id', taskId).select('task_id');
  if (error) return { error: errText(error) };
  if (!data?.length) return { error: 'Chưa lưu được: việc chưa ở nhánh nào hoặc bạn không có quyền sửa.' };
  revalidatePath('/nhom/[id]', 'page');
  return { ok: 'Đã xếp nhánh.' };
}
