'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { FormMessage } from '@/components/FormMessage';
import { SubmitButton } from '@/components/SubmitButton';
import { ConfirmButton } from '@/components/ConfirmButton';
import { deleteBranch, placeTask, saveBranch } from '@/lib/flow-actions';
import { setTaskStatus } from '@/lib/work';

export type Branch = { id: string; group_id: string; name: string; sort: number; parent_id: string | null; procedure_key: string | null };

function Box({ done, title }: { done: boolean; title: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      role="checkbox"
      aria-checked={done}
      aria-label={`${done ? 'Mở lại' : 'Đánh dấu hoàn thành'}: ${title}`}
      title={done ? 'Mở lại việc này' : 'Đánh dấu hoàn thành'}
      disabled={pending}
      className={`grid size-5 place-items-center rounded-md border-2 text-xs font-bold leading-none disabled:animate-pulse ${done ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-400 bg-white text-transparent hover:border-emerald-600 hover:text-emerald-600 dark:bg-slate-950'}`}
    >✓</button>
  );
}

/** Ô đánh dấu hoàn thành; bấm lần nữa để mở lại việc. */
export function DoneCheck({ id, done, title }: { id: string; done: boolean; title: string }) {
  return (
    <form action={setTaskStatus} className="mt-0.5 shrink-0">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={done ? 'todo' : 'done'} />
      <Box done={done} title={title} />
    </form>
  );
}

export function PlaceTaskForm({ taskId, branchId, step, branches }: { taskId: string; branchId: string | null; step: number; branches: Branch[] }) {
  const [state, action] = useActionState(placeTask, null);
  return (
    <form action={action} className="space-y-1.5">
      <input type="hidden" name="task_id" value={taskId} />
      <div className="flex gap-1.5">
        <select name="branch_id" defaultValue={branchId ?? ''} className="input min-w-0 flex-1 px-2 py-1 text-xs" aria-label="Nhánh">
          <option value="">Chưa xếp nhánh</option>
          {branches.map((b) => {
            const up = branches.find((x) => x.id === b.parent_id);
            return <option key={b.id} value={b.id}>{up ? `${up.name} › ` : ''}{b.name}</option>;
          })}
        </select>
        <input name="step" type="number" min={0} max={999} defaultValue={step} className="input w-14 px-2 py-1 text-xs" aria-label="Bước trong nhánh" title="Bước trong nhánh" />
        <SubmitButton className="btn px-2.5 py-1 text-xs" pendingText="…">Lưu</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function BranchForm({ groupId, branch, nextSort = 0, parents }: { groupId: string; branch?: Branch; nextSort?: number; /** Nhánh lớn có thể chứa nhánh này. */ parents: Branch[] }) {
  const [state, action] = useActionState(saveBranch, null);
  const [delState, delAction] = useActionState(deleteBranch, null);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        <form action={action} className="flex min-w-0 flex-1 gap-1.5">
          <input type="hidden" name="group_id" value={groupId} />
          {branch && <input type="hidden" name="id" value={branch.id} />}
          <input name="sort" type="number" min={0} max={999} defaultValue={branch?.sort ?? nextSort} className="input w-16 px-2 py-1 text-sm" aria-label="Thứ tự nhánh" />
          <input name="name" required maxLength={120} defaultValue={branch?.name} placeholder="Tên nhánh mới, ví dụ: Coi thi" className="input min-w-0 flex-1 px-2 py-1 text-sm" aria-label="Tên nhánh" />
          <select name="parent_id" defaultValue={branch?.parent_id ?? ''} className="input w-32 px-2 py-1 text-sm" aria-label="Nằm trong nhánh lớn">
            <option value="">Nhánh lớn</option>
            {parents.map((p) => <option key={p.id} value={p.id}>Trong: {p.name}</option>)}
          </select>
          <SubmitButton className="btn-secondary px-3 py-1 text-sm">{branch ? 'Lưu' : 'Thêm'}</SubmitButton>
        </form>
        {branch && (
          <form action={delAction}>
            <input type="hidden" name="id" value={branch.id} />
            <ConfirmButton message={`Bỏ nhánh “${branch.name}”? Các việc trong nhánh vẫn còn.`} className="px-2 py-1 text-xs text-orange-700 hover:underline dark:text-orange-400">Bỏ nhánh</ConfirmButton>
          </form>
        )}
      </div>
      <FormMessage state={state?.error || state?.ok ? state : delState} />
    </div>
  );
}
