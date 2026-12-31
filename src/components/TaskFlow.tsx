import Link from 'next/link';
import { DoneCheck, BranchForm, PlaceTaskForm, type Branch } from '@/components/FlowForms';
import { DragTask, DropLane, FlowBoard } from '@/components/FlowDnd';
import { ProgressBar, progressOf } from '@/components/TaskProgress';
import { fmtDate, vnDay } from '@/lib/format';
import type { Task } from '@/lib/types';

export type BranchItem = { task_id: string; branch_id: string; step: number };

/** Quy trình theo key: tên và các bước chính. */
export type FlowProcedures = Record<string, { title: string; steps: string[] }>;

/** Mỗi nhánh hiện tối đa từng này việc chưa xong; phần còn lại nằm trong "việc nữa". */
const SHOW = 3;

const Arrow = () => <span aria-hidden className="shrink-0 self-center text-lg leading-none text-slate-400 max-sm:rotate-90">→</span>;

// Sơ đồ việc của một nhóm: nhóm → các nhánh việc lớn → việc còn phải làm theo thứ tự bước.
export function TaskFlow({ groupId, title, tasks, branches, items, procs = {}, canEdit, canCheck }: {
  groupId: string;
  title: string;
  tasks: Task[];
  branches: Branch[];
  items: BranchItem[];
  procs?: FlowProcedures;
  canEdit: boolean;
  canCheck: (t: Task) => boolean;
}) {
  const today = vnDay();
  const known = new Set(branches.map((b) => b.id));
  const place = new Map(items.filter((i) => known.has(i.branch_id)).map((i) => [i.task_id, i]));
  const inOrder = (list: Task[]) => [...list].sort((a, b) =>
    (place.get(a.id)?.step ?? 0) - (place.get(b.id)?.step ?? 0) || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || a.title.localeCompare(b.title, 'vi'));
  const inBranch = (id: string) => inOrder(tasks.filter((t) => place.get(t.id)?.branch_id === id));
  const tops = branches.filter((b) => !b.parent_id || !known.has(b.parent_id));
  // list: việc nằm thẳng trong nhánh; kids: nhánh con (ví dụ từng học phần) cùng việc của nó.
  const lanes = [
    ...tops.map((b) => ({ branch: b as Branch | null, list: inBranch(b.id), kids: branches.filter((k) => k.parent_id === b.id).map((k) => ({ branch: k, list: inBranch(k.id) })) })),
    { branch: null as Branch | null, list: inOrder(tasks.filter((t) => !place.has(t.id))), kids: [] as { branch: Branch; list: Task[] }[] },
  ].filter((l) => l.branch || l.list.length);
  const stepsOf = (b?: Branch | null) => {
    const key = b?.procedure_key ?? branches.find((x) => x.id === b?.parent_id)?.procedure_key;
    return (key && procs[key]?.steps) || [];
  };
  const stepLabel = (t: Task) => {
    const at = place.get(t.id);
    const name = at && stepsOf(branches.find((b) => b.id === at.branch_id))[at.step - 1];
    return name ? `Bước ${at.step} · ${name}` : '';
  };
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
            {stepLabel(t) && <span className="block text-xs muted">{stepLabel(t)}</span>}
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

  // Thẻ việc kéo thả được trong nhánh `lane` (null là chưa xếp nhánh).
  const drag = (t: Task, lane: string | null, laneName: string, order: string[], next = false) => <DragTask id={t.id} title={t.title} lane={lane} laneName={laneName} order={order}>{node(t, next)}</DragTask>;

  const doneList = (done: Task[], cls = '') => (
    <details className={`text-xs ${cls}`}>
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
  );

  // Các bước của quy trình Hành chính, kèm số việc xong ở từng bước (cộng mọi nhánh con).
  const procStrip = (b: Branch, list: Task[]) => {
    const proc = b.procedure_key ? procs[b.procedure_key] : undefined;
    if (!proc?.steps.length) return null;
    return (
      <div className="mt-3">
        <p className="mb-1.5 text-xs muted">Theo quy trình <Link href={`/hanh-chinh?quy_trinh=${b.procedure_key}`} className="link">{proc.title}</Link></p>
        <ol className="flex flex-wrap gap-1.5 text-xs">
          {proc.steps.map((s, i) => {
            const p = progressOf(list.filter((t) => place.get(t.id)?.step === i + 1));
            const cls = !p.total ? 'border-dashed border-slate-300 muted dark:border-slate-700'
              : p.done === p.total ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
              : 'border-gold-500 bg-gold-50 dark:bg-gold-600/15';
            return <li key={s} className={`rounded-lg border px-2 py-1 ${cls}`}><b>{i + 1}.</b> {s}{p.total > 0 && <span className="tabular-nums"> ({p.done}/{p.total})</span>}</li>;
          })}
        </ol>
      </div>
    );
  };

  // Nhánh con: một dòng, bấm để mở các việc. Mở sẵn nhánh đang làm hoặc có việc quá hạn.
  const subLane = ({ branch: b, list }: { branch: Branch; list: Task[] }) => {
    const open = list.filter((t) => t.status !== 'done');
    const done = list.filter((t) => t.status === 'done');
    const p = progressOf(list);
    const finished = list.length > 0 && !open.length;
    const order = list.map((t) => t.id);
    const next = open.map((t) => t.due_date).filter(Boolean).sort()[0];
    return (
      <li key={b.id} className="relative pl-5 before:absolute before:left-0 before:top-5 before:h-0.5 before:w-5 before:bg-slate-300 dark:before:bg-slate-700">
        <DropLane lane={b.id} name={b.name} order={order}>
        <details open={p.overdue > 0 || open.some((t) => t.status !== 'todo')} className={`rounded-xl border px-3 py-2 ${finished ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' : list.length ? 'border-slate-300 dark:border-slate-700' : 'border-dashed border-slate-300 dark:border-slate-700'}`}>
          <summary className="cursor-pointer text-sm">
            <span className="font-semibold">{finished && '✓ '}{b.name}</span>
            <span className="text-xs muted">
              {' · '}{!list.length ? 'chưa có việc' : finished ? `xong ${p.done}/${p.total}` : `còn ${open.length} việc · xong ${p.done}/${p.total}`}
              {!finished && next && ` · hạn gần nhất ${fmtDate(next)}`}
              {p.overdue > 0 && <span className="font-semibold text-orange-600 dark:text-orange-400"> · {p.overdue} quá hạn</span>}
            </span>
          </summary>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start">
            {open.map((t, i) => (
              <div key={t.id} className="flex flex-col gap-2 sm:flex-row">
                {i > 0 && <Arrow />}
                {drag(t, b.id, b.name, order, i === 0)}
              </div>
            ))}
            {!list.length && <p className="text-xs muted">Chưa có việc riêng cho nhánh này.</p>}
          </div>
          {done.length > 0 && doneList(done, 'mt-2')}
        </details>
        </DropLane>
      </li>
    );
  };

  return (
    <FlowBoard enabled={canEdit}>
      <div className="w-full rounded-2xl bg-brand-600 px-4 py-3 text-white sm:w-72 dark:bg-brand-800">
        <div className="font-display font-semibold leading-snug">{title}</div>
        <div className="mt-0.5 text-xs">Xong {all.done}/{all.total} việc{all.overdue ? ` · ${all.overdue} quá hạn` : ''}</div>
      </div>
      <ol className="ml-5 border-l-2 border-slate-300 pt-4 dark:border-slate-700">
        {lanes.map(({ branch, list, kids }) => {
          const whole = [...list, ...kids.flatMap((k) => k.list)];
          const p = progressOf(whole);
          const open = list.filter((t) => t.status !== 'done');
          const done = list.filter((t) => t.status === 'done');
          const finished = p.total > 0 && p.done === p.total;
          const lane = branch?.id ?? null;
          const laneName = branch?.name ?? 'Chưa xếp nhánh';
          const order = list.map((t) => t.id);
          const card = (t: Task, next = false) => drag(t, lane, laneName, order, next);
          return (
            <li key={branch?.id ?? 'none'} className="relative pb-4 pl-6 before:absolute before:left-0 before:top-7 before:h-0.5 before:w-6 before:bg-slate-300 dark:before:bg-slate-700">
              <DropLane lane={lane} name={laneName} order={order} className="flex flex-col items-stretch gap-2 sm:flex-row sm:flex-wrap sm:items-start">
                <div className={`w-full rounded-xl border-2 sm:w-60 ${finished ? 'px-3 py-2 border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40' : branch ? 'p-3 border-brand-600 bg-white dark:border-brand-300 dark:bg-slate-900' : 'p-3 border-dashed border-slate-400 bg-white dark:bg-slate-900'}`}>
                  <h3 className="font-semibold leading-snug">{finished && '✓ '}{laneName}</h3>
                  {!finished && <ProgressBar pct={p.pct} className="mt-2 h-1.5" />}
                  {!finished && <p className="mt-1 text-xs muted">
                    {p.total ? `Còn ${p.total - p.done} việc · xong ${p.done}/${p.total}` : 'Chưa có việc'}
                    {p.overdue > 0 && <span className="font-semibold text-orange-600 dark:text-orange-400"> · {p.overdue} quá hạn</span>}
                  </p>}
                  {done.length > 0 && doneList(done, finished ? '' : 'mt-1.5')}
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
              {branch && procStrip(branch, whole)}
              {kids.length > 0 && <ol className="ml-4 mt-3 space-y-2 border-l-2 border-slate-300 dark:border-slate-700">{kids.map(subLane)}</ol>}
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
            {[...tops.flatMap((b) => [b, ...branches.filter((k) => k.parent_id === b.id)])].map((b) => <div key={`${b.id}:${b.name}:${b.sort}:${b.parent_id}`} className={b.parent_id ? 'pl-6' : ''}><BranchForm groupId={groupId} branch={b} parents={branches.some((k) => k.parent_id === b.id) ? [] : tops.filter((x) => x.id !== b.id)} /></div>)}
            <BranchForm key={`new:${branches.length}`} groupId={groupId} nextSort={(branches.at(-1)?.sort ?? 0) + 1} parents={tops} />
            <p className="text-xs muted">Chuyển việc sang nhánh khác: kéo thẻ việc thả vào nhánh đó, hoặc bấm tên việc rồi chọn nhánh và bước. Bỏ nhánh không xóa việc.</p>
          </div>
        </details>
      )}
    </FlowBoard>
  );
}
