import { DoneCheck, BranchForm, PlaceTaskForm, type Branch } from '@/components/FlowForms';
import { DragTask, DropLane, FlowBoard } from '@/components/FlowDnd';
import { ProgressBar, progressOf } from '@/components/TaskProgress';
import { fmtDate, vnDay } from '@/lib/format';
import type { Task } from '@/lib/types';

export type BranchItem = { task_id: string; branch_id: string; step: number };

/** Mỗi nhánh hiện tối đa từng này việc chưa xong; phần còn lại nằm trong "việc nữa". */
const SHOW = 3;

const Arrow = () => <span aria-hidden className="shrink-0 self-center text-lg leading-none text-slate-400 max-sm:rotate-90">→</span>;

// Sơ đồ việc của một nhóm: nhóm → các nhánh việc lớn → việc còn phải làm theo thứ tự bước.
export function TaskFlow({ groupId, title, tasks, branches, items, canEdit, canCheck }: {
  groupId: string;
  title: string;
  tasks: Task[];
  branches: Branch[];
  items: BranchItem[];
  canEdit: boolean;
  canCheck: (t: Task) => boolean;
}) {
  const today = vnDay();
  const known = new Set(branches.map((b) => b.id));
  const place = new Map(items.filter((i) => known.has(i.branch_id)).map((i) => [i.task_id, i]));
  const inOrder = (list: Task[]) => [...list].sort((a, b) =>
    (place.get(a.id)?.step ?? 0) - (place.get(b.id)?.step ?? 0) || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || a.title.localeCompare(b.title, 'vi'));
  const lanes: { branch: Branch | null; list: Task[] }[] = [
    ...branches.map((b) => ({ branch: b, list: inOrder(tasks.filter((t) => place.get(t.id)?.branch_id === b.id)) })),
    { branch: null, list: inOrder(tasks.filter((t) => !place.has(t.id))) },
  ].filter((l) => l.branch || l.list.length);
  const all = progressOf(tasks);

  const node = (t: Task, next = false) => {
    const late = t.status !== 'done' && t.due_date && t.due_date < today;
    const cls = next
      ? 'border-gold-500 bg-gold-50 dark:bg-gold-600/15'
      : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900';
    return (
      <div className={`flex w-full gap-2 rounded-xl border p-2.5 sm:w-56 ${cls}`}>
        {canCheck(t) && <DoneCheck id={t.id} done={t.status === 'done'} title={t.title} />}
        <details className="min-w-0 flex-1 text-sm">
          <summary className="list-none cursor-pointer" title="Bấm để xem chi tiết">
            {next && <span className="block text-xs font-semibold text-gold-600 dark:text-gold-500">Làm tiếp</span>}
            <span className="block break-words font-medium leading-snug">{t.title}</span>
            <span className={`text-xs ${late ? 'font-semibold text-orange-600 dark:text-orange-400' : 'muted'}`}>
              {[t.due_date ? `Hạn ${fmtDate(t.due_date)}${late ? ' (quá hạn)' : ''}` : '', t.status === 'doing' ? 'Đang làm' : t.status === 'review' ? 'Chờ duyệt' : ''].filter(Boolean).join(' · ') || 'Chưa có hạn'}
            </span>
          </summary>
          {t.description && <p className="mt-1.5 max-h-48 overflow-y-auto whitespace-pre-line break-words text-xs">{t.description}</p>}
          {canEdit && <div className="mt-2"><PlaceTaskForm key={`${place.get(t.id)?.branch_id}:${place.get(t.id)?.step}`} taskId={t.id} branchId={place.get(t.id)?.branch_id ?? null} step={place.get(t.id)?.step ?? 0} branches={branches} /></div>}
        </details>
      </div>
    );
  };

  return (
    <FlowBoard enabled={canEdit}>
      <div className="w-full rounded-2xl bg-brand-600 px-4 py-3 text-white sm:w-72 dark:bg-brand-800">
        <div className="font-display font-semibold leading-snug">{title}</div>
        <div className="mt-0.5 text-xs">Xong {all.done}/{all.total} việc{all.overdue ? ` · ${all.overdue} quá hạn` : ''}</div>
      </div>
      <ol className="ml-5 border-l-2 border-slate-300 pt-4 dark:border-slate-700">
        {lanes.map(({ branch, list }) => {
          const p = progressOf(list);
          const open = list.filter((t) => t.status !== 'done');
          const done = list.filter((t) => t.status === 'done');
          const finished = list.length > 0 && !open.length;
          const lane = branch?.id ?? null;
          const laneName = branch?.name ?? 'Chưa xếp nhánh';
          const order = list.map((t) => t.id);
          const card = (t: Task, next = false) => <DragTask id={t.id} title={t.title} lane={lane} laneName={laneName} order={order}>{node(t, next)}</DragTask>;
          return (
            <li key={branch?.id ?? 'none'} className="relative pb-4 pl-6 before:absolute before:left-0 before:top-7 before:h-0.5 before:w-6 before:bg-slate-300 dark:before:bg-slate-700">
              <DropLane lane={lane} name={laneName} order={order} className="flex flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-start">
                <div className={`w-full rounded-xl border-2 sm:w-60 ${finished ? 'px-3 py-2 border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' : branch ? 'p-3 border-brand-600 bg-white dark:border-brand-300 dark:bg-slate-900' : 'p-3 border-dashed border-slate-400 bg-white dark:bg-slate-900'}`}>
                  <h3 className="font-semibold leading-snug">{finished && '✓ '}{laneName}</h3>
                  {!finished && <ProgressBar pct={p.pct} className="mt-2 h-1.5" />}
                  {!finished && <p className="mt-1 text-xs muted">
                    {list.length ? `Còn ${open.length} việc · xong ${p.done}/${p.total}` : 'Chưa có việc'}
                    {p.overdue > 0 && <span className="font-semibold text-orange-600 dark:text-orange-400"> · {p.overdue} quá hạn</span>}
                  </p>}
                  {done.length > 0 && (
                    <details className={`text-xs ${finished ? '' : 'mt-1.5'}`}>
                      <summary className="cursor-pointer text-emerald-600 dark:text-emerald-400">Xem {done.length} việc đã xong</summary>
                      <ul className="mt-1.5 space-y-1.5">
                        {done.map((t) => (
                          <li key={t.id} className="flex gap-2">
                            {canCheck(t) && <DoneCheck id={t.id} done title={t.title} />}
                            <span className="min-w-0 break-words muted">{t.title}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
                {open.slice(0, SHOW).map((t, i) => (
                  <div key={t.id} className="flex flex-col gap-2 sm:flex-row">
                    {branch && <Arrow />}
                    {card(t, i === 0 && Boolean(branch))}
                  </div>
                ))}
                {open.length > SHOW && (
                  <details className="w-full">
                    <summary className="cursor-pointer text-sm link">Còn {open.length - SHOW} việc nữa trong nhánh</summary>
                    <div className="mt-2 flex flex-wrap gap-2">{open.slice(SHOW).map((t) => <div key={t.id} className="w-full sm:w-auto">{card(t)}</div>)}</div>
                  </details>
                )}
              </DropLane>
            </li>
          );
        })}
        {lanes.every((l) => l.branch) && (
          <li className="list-none pl-6">
            <DropLane lane={null} name="Chưa xếp nhánh" order={[]} onlyWhileDragging className="mb-4 p-3 text-sm muted sm:w-72">Thả vào đây để bỏ khỏi nhánh</DropLane>
          </li>
        )}
      </ol>
      {canEdit && (
        <details className="mt-1 text-sm">
          <summary className="cursor-pointer link">Thêm, đổi tên, sắp xếp nhánh</summary>
          <div className="mt-2 max-w-xl space-y-2">
            {branches.map((b) => <BranchForm key={`${b.id}:${b.name}:${b.sort}`} groupId={groupId} branch={b} />)}
            <BranchForm key={`new:${branches.length}`} groupId={groupId} nextSort={(branches.at(-1)?.sort ?? 0) + 1} />
            <p className="text-xs muted">Chuyển việc sang nhánh khác: kéo thẻ việc thả vào nhánh đó, hoặc bấm tên việc rồi chọn nhánh và bước. Bỏ nhánh không xóa việc.</p>
          </div>
        </details>
      )}
    </FlowBoard>
  );
}
