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

/** Kéo thả: đưa việc vào nhánh (null là bỏ khỏi nhánh) theo thứ tự `order` đang hiện trên màn hình. */
export async function moveTask(taskId: string, branchId: string | null, order: string[]): Promise<FormState> {
  if (!uuid(String(taskId)) || (branchId !== null && !uuid(String(branchId))) || !Array.isArray(order)) return { error: 'Dữ liệu kéo thả không hợp lệ.' };
  const supabase = await createClient();
  let saved: { task_id: string }[] | null;
  if (branchId === null) {
    const { data, error } = await supabase.from('task_branch_items').delete().eq('task_id', taskId).select('task_id');
    if (error) return { error: errText(error) };
    saved = data;
  } else {
    // Chỉ đánh lại bước cho việc còn ở trong nhánh, vì người khác có thể vừa chuyển đi hoặc thêm vào.
    const { data: now, error: readErr } = await supabase.from('task_branch_items').select('task_id').eq('branch_id', branchId).order('step');
    if (readErr) return { error: errText(readErr) };
    const inBranch = new Set((now ?? []).map((i) => i.task_id as string));
    inBranch.add(taskId);
    const ids = [...new Set([...order.filter((id) => inBranch.has(id)), ...inBranch])];
    if (ids.length > 999) return { error: 'Nhánh đã có quá nhiều việc.' };
    const { data, error } = await supabase.from('task_branch_items')
      .upsert(ids.map((task_id, i) => ({ task_id, branch_id: branchId, step: i + 1 }))).select('task_id');
    if (error) return { error: errText(error) };
    saved = data;
  }
  if (!saved?.length) return { error: 'Chưa chuyển được: việc đã đổi chỗ hoặc bạn không có quyền sửa.' };
  revalidatePath('/nhom/[id]', 'page');
  return { ok: 'Đã chuyển việc.' };
}

type FlowInput = { name?: unknown; tasks?: { title?: unknown; assignee_id?: unknown; due_date?: unknown }[] }[];

/** Tạo cả sơ đồ một lần: nhiều nhánh, mỗi nhánh nhiều việc theo thứ tự. Nhánh trùng tên nhánh đã có thì nối việc vào cuối nhánh đó. */
export async function createFlow(_prev: FormState, form: FormData): Promise<FormState> {
  const groupId = uuid(text(form, 'group_id'));
  if (!groupId) return { error: 'Thiếu nhóm.' };
  let input: FlowInput;
  try { input = JSON.parse(text(form, 'flow')); } catch { return { error: 'Dữ liệu sơ đồ không hợp lệ.' }; }
  if (!Array.isArray(input)) return { error: 'Dữ liệu sơ đồ không hợp lệ.' };

  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const lanes = input.map((b) => ({
    name: str(b?.name),
    tasks: (Array.isArray(b?.tasks) ? b.tasks : [])
      .map((t) => ({ title: str(t?.title), assignee: str(t?.assignee_id), due: str(t?.due_date) }))
      .filter((t) => t.title || t.assignee || t.due),
  })).filter((b) => b.name || b.tasks.length);
  if (!lanes.length) return { error: 'Hãy nhập ít nhất một nhánh.' };
  if (lanes.length > 30 || lanes.reduce((n, b) => n + b.tasks.length, 0) > 200) return { error: 'Mỗi lần tạo tối đa 30 nhánh và 200 việc.' };
  const key = (s: string) => s.normalize('NFC').toLocaleLowerCase('vi');
  const seen = new Set<string>();
  for (const b of lanes) {
    if (!b.name) return { error: `Nhánh có việc “${b.tasks[0].title}” chưa có tên.` };
    if (b.name.length > 120) return { error: `Tên nhánh “${b.name.slice(0, 40)}…” dài quá 120 ký tự.` };
    if (seen.has(key(b.name))) return { error: `Nhánh “${b.name}” bị nhập hai lần.` };
    seen.add(key(b.name));
    for (const t of b.tasks) {
      if (!t.title) return { error: `Nhánh “${b.name}” có dòng chưa nhập tên việc.` };
      if (t.title.length > 300) return { error: `Tên việc “${t.title.slice(0, 40)}…” dài quá 300 ký tự.` };
      if (t.assignee && !uuid(t.assignee)) return { error: `Người thực hiện của việc “${t.title}” không hợp lệ.` };
      if (t.due && !/^\d{4}-\d{2}-\d{2}$/.test(t.due)) return { error: `Hạn của việc “${t.title}” không hợp lệ.` };
    }
  }

  const supabase = await createClient();
  const { data: old, error: oldErr } = await supabase.from('task_branches').select('id, name, sort').eq('group_id', groupId);
  if (oldErr) return { error: errText(oldErr) };
  const byName = new Map((old ?? []).map((b) => [key(b.name), b.id as string]));
  const fresh = lanes.filter((b) => !byName.has(key(b.name)));
  const lastSort = Math.max(0, ...(old ?? []).map((b) => b.sort as number));
  const oldIds = lanes.map((b) => byName.get(key(b.name))).filter((x): x is string => Boolean(x));
  const { data: steps, error: stepErr } = oldIds.length
    ? await supabase.from('task_branch_items').select('branch_id, step').in('branch_id', oldIds)
    : { data: [], error: null };
  if (stepErr) return { error: errText(stepErr) };

  let newIds: string[] = [];
  if (fresh.length) {
    const { data, error } = await supabase.from('task_branches')
      .insert(fresh.map((b, i) => ({ group_id: groupId, name: b.name, sort: Math.min(999, lastSort + 1 + i) }))).select('id, name');
    if (error) return { error: errText(error) };
    newIds = data.map((b) => b.id);
    data.forEach((b) => byName.set(key(b.name), b.id));
  }
  // Tạo việc hoặc xếp nhánh lỗi thì gỡ các nhánh vừa thêm, để bấm lại không bị dở dang.
  const undo = async () => { if (newIds.length) await supabase.from('task_branches').delete().in('id', newIds); };

  const rows = lanes.flatMap((b) => {
    const branch_id = byName.get(key(b.name))!;
    const from = Math.max(0, ...(steps ?? []).filter((s) => s.branch_id === branch_id).map((s) => s.step as number));
    return b.tasks.map((t, i) => ({ id: crypto.randomUUID() as string, branch_id, step: Math.min(999, from + 1 + i), t }));
  });
  if (rows.length) {
    const { error } = await supabase.from('tasks').insert(rows.map(({ id, t }) => ({ id, group_id: groupId, title: t.title, assignee_id: t.assignee || null, due_date: t.due || null })));
    if (error) { await undo(); return { error: errText(error) }; }
    const { error: placeErr } = await supabase.from('task_branch_items').insert(rows.map(({ id, branch_id, step }) => ({ task_id: id, branch_id, step })));
    if (placeErr) {
      revalidatePath('/', 'layout');
      return { error: `Đã tạo ${rows.length} việc nhưng chưa xếp được vào nhánh (${errText(placeErr)}). Đừng tạo lại: các việc đang ở mục “Chưa xếp nhánh”.` };
    }
  }
  revalidatePath('/', 'layout');
  return { ok: `Đã tạo sơ đồ: ${fresh.length} nhánh mới, ${rows.length} việc.` };
}
