import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/lib/session';
import { PageHead } from '@/components/PageHead';
import { FlowBuilder } from '@/components/FlowBuilder';
import type { Branch } from '@/components/FlowForms';
import { loadFlowTemplates } from '@/lib/flow-templates';
import { loadPeople } from '@/lib/people';
import type { Group } from '@/lib/types';

export const metadata: Metadata = { title: 'Tạo sơ đồ công việc' };

type G = Pick<Group, 'id' | 'name' | 'parent_id' | 'owner_id'>;

// Mở từ nút Tạo mới: chọn không gian rồi tạo sơ đồ. Quyền tạo do cơ sở dữ liệu kiểm tra lại khi lưu.
export default async function CreateFlowPage({ searchParams }: { searchParams: Promise<{ nhom?: string }> }) {
  const { nhom } = await searchParams;
  const { supabase, userId, ctx } = await requireSession();
  await supabase.rpc('my_personal_group');
  const [{ data: groups }, { data: mine }] = await Promise.all([
    supabase.from('groups').select('id, name, parent_id, owner_id').is('archived_at', null).order('name').returns<G[]>(),
    supabase.from('group_members').select('group_id').eq('user_id', userId).eq('can_create', true),
  ]);
  const can = new Set((mine ?? []).map((m) => m.group_id as string));
  const byId = new Map((groups ?? []).map((g) => [g.id, g]));
  const label = (g: G) => {
    const up = g.parent_id ? byId.get(g.parent_id) : undefined;
    if (g.owner_id) return up ? `Cá nhân › ${g.name}` : 'Cá nhân';
    return up ? `${up.name} › ${g.name}` : g.name;
  };
  const options = (groups ?? [])
    .filter((g) => (g.owner_id ? g.owner_id === userId : can.has(g.id) || ctx.is_admin || ctx.all_groups_secretary))
    .map((g) => ({ id: g.id, label: label(g), personal: Boolean(g.owner_id) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  const cur = options.find((o) => o.id === nhom);

  const [{ data: branches }, { data: members }, templates] = cur
    ? await Promise.all([
        supabase.from('task_branches').select('id, group_id, name, sort, parent_id, procedure_key').eq('group_id', cur.id).order('sort').returns<Branch[]>(),
        supabase.from('group_members').select('user_id').eq('group_id', cur.id),
        loadFlowTemplates(supabase),
      ])
    : [{ data: [] as Branch[] }, { data: [] as { user_id: string }[] }, []];
  const { name } = await loadPeople(supabase, (members ?? []).map((m) => m.user_id as string));
  const people = (members ?? []).map((m) => ({ id: m.user_id as string, label: name(m.user_id) || 'Người dùng' })).sort((a, b) => a.label.localeCompare(b.label, 'vi'));

  return (
    <>
      <PageHead title="Tạo sơ đồ công việc" sub="Chọn không gian, chọn loại công việc có sẵn các bước (lập dự trù, kiến tập, thanh toán đề cương…) hoặc tự nhập, rồi giao người và đặt hạn." />
      <form method="get" className="card mb-5 flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1 basis-64">
          <span className="mb-1 block text-sm font-semibold">Không gian làm việc</span>
          <select name="nhom" required defaultValue={cur?.id ?? ''} key={cur?.id ?? ''} className="input w-full">
            <option value="" disabled>Chọn không gian…</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </label>
        <button className="btn-secondary">{cur ? 'Đổi không gian' : 'Tiếp tục'}</button>
      </form>
      {nhom && !cur && <p className="mb-5 text-sm muted">Bạn chưa có quyền tạo việc ở không gian vừa mở. Chọn không gian khác ở trên.</p>}
      {cur && (
        <section className="card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">{cur.label}</h2>
            <Link href={`/nhom/${cur.id}?tab=viec`} className="link text-sm">Xem sơ đồ của không gian</Link>
          </div>
          <FlowBuilder key={cur.id} groupId={cur.id} people={people} self={cur.personal ? userId : undefined} branches={branches ?? []} templates={templates} />
        </section>
      )}
    </>
  );
}
