'use client';

// Tạo cả sơ đồ việc một lần: nhập các nhánh và việc trong từng nhánh rồi lưu cùng lúc.
import { useActionState, useEffect, useRef, useState } from 'react';
import { FormMessage } from '@/components/FormMessage';
import { SubmitButton } from '@/components/SubmitButton';
import { createFlow } from '@/lib/flow-actions';

type Row = { k: number; title: string; assignee_id: string; due_date: string };
type Lane = { k: number; name: string; tasks: Row[] };

let seq = 0;
const row = (title = '', assignee_id = ''): Row => ({ k: ++seq, title, assignee_id, due_date: '' });
const lane = (): Lane => ({ k: ++seq, name: '', tasks: [row()] });
// Bỏ gạch đầu dòng, số thứ tự khi dán danh sách từ Word, Excel.
const clean = (s: string) => s.replace(/^\s*(?:[-–•*+]|\d{1,3}[.)])\s+/, '').replace(/\t+/g, ' ').trim().slice(0, 300);

/** people: thành viên để giao việc; self: không gian cá nhân, việc giao luôn cho chính mình. */
export function FlowBuilder({ groupId, people, self, branches }: { groupId: string; people: { id: string; label: string }[]; self?: string; branches: string[] }) {
  const [lanes, setLanes] = useState<Lane[]>([]);
  const [state, action] = useActionState(createFlow, null);
  const box = useRef<HTMLFormElement>(null);
  const focus = useRef<number | null>(null);
  // Khung trống ban đầu tạo sau khi trang đã chạy trên máy, và tạo lại sau mỗi lần lưu xong.
  useEffect(() => { if (!state?.error) setLanes([lane()]); }, [state]);
  useEffect(() => {
    if (focus.current == null) return;
    box.current?.querySelector<HTMLInputElement>(`[data-k="${focus.current}"]`)?.focus();
    focus.current = null;
  }, [lanes]);

  const edit = (k: number, f: (l: Lane) => Lane) => setLanes((all) => all.map((l) => (l.k === k ? f(l) : l)));
  const setRow = (lk: number, rk: number, patch: Partial<Row>) => edit(lk, (l) => ({ ...l, tasks: l.tasks.map((t) => (t.k === rk ? { ...t, ...patch } : t)) }));
  const insertAfter = (lk: number, rk: number, titles: string[]) => {
    const add = titles.map((t) => row(t));
    focus.current = add[add.length - 1].k;
    edit(lk, (l) => { const i = l.tasks.findIndex((t) => t.k === rk) + 1; return { ...l, tasks: [...l.tasks.slice(0, i), ...add, ...l.tasks.slice(i)] }; });
  };
  const addLane = () => { const l = lane(); focus.current = l.k; setLanes((all) => [...all, l]); };
  const count = lanes.reduce((n, l) => n + l.tasks.filter((t) => t.title.trim()).length, 0);
  const x = 'shrink-0 px-2 py-1 text-xs text-orange-700 hover:underline dark:text-orange-400';

  return (
    // React tự xóa trắng biểu mẫu sau khi gửi; ở đây trạng thái tự quản nên chặn, để lỗi thì còn nguyên người thực hiện đã chọn.
    <form ref={box} action={action} onReset={(e) => e.preventDefault()} className="space-y-4">
      <input type="hidden" name="group_id" value={groupId} />
      <input type="hidden" name="flow" value={JSON.stringify(lanes.map((l) => ({ name: l.name, tasks: l.tasks.map((t) => ({ title: t.title, assignee_id: self && t.title.trim() ? self : t.assignee_id, due_date: t.due_date })) })))} />
      <p className="text-sm muted">Mỗi nhánh là một việc lớn, các việc bên trong làm theo thứ tự từ trên xuống. Bấm Enter để thêm việc, hoặc dán cả danh sách từ Word, Excel vào ô tên việc.</p>
      <datalist id="fb-branches">{branches.map((b) => <option key={b} value={b} />)}</datalist>
      {lanes.map((l, li) => (
        <fieldset key={l.k} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <legend className="px-1 text-sm font-semibold">Nhánh {li + 1}</legend>
          <div className="flex items-center gap-2">
            <input data-k={l.k} list="fb-branches" maxLength={120} className="input min-w-0 flex-1 font-semibold" placeholder="Tên nhánh, ví dụ: Coi thi" aria-label={`Tên nhánh ${li + 1}`} value={l.name}
              onChange={(e) => edit(l.k, (c) => ({ ...c, name: e.target.value }))}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); box.current?.querySelector<HTMLInputElement>(`[data-k="${l.tasks[0]?.k}"]`)?.focus(); } }} />
            {lanes.length > 1 && <button type="button" className={x} onClick={() => setLanes((all) => all.filter((c) => c.k !== l.k))}>Bỏ nhánh</button>}
          </div>
          <ol className="ml-3 mt-3 space-y-3 border-l-2 border-slate-300 pl-4 sm:space-y-2 dark:border-slate-700">
            {l.tasks.map((t, i) => (
              <li key={t.k} className="flex flex-wrap items-center gap-2">
                <span className="w-5 shrink-0 text-right text-sm tabular-nums muted">{i + 1}.</span>
                <input data-k={t.k} maxLength={300} className="input min-w-0 flex-1 basis-40" placeholder="Tên việc" aria-label={`Nhánh ${li + 1}, việc ${i + 1}`} value={t.title}
                  onChange={(e) => setRow(l.k, t.k, { title: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); insertAfter(l.k, t.k, ['']); } }}
                  onPaste={(e) => {
                    const lines = e.clipboardData.getData('text').split(/\r?\n/).map(clean).filter(Boolean);
                    if (lines.length < 2) return;
                    e.preventDefault();
                    // Ô đang có chữ thì giữ nguyên, cả danh sách dán thành các dòng mới bên dưới.
                    if (t.title.trim()) return insertAfter(l.k, t.k, lines);
                    setRow(l.k, t.k, { title: lines[0] });
                    insertAfter(l.k, t.k, lines.slice(1));
                  }} />
                <div className="flex w-full flex-wrap items-center gap-2 pl-7 sm:w-auto sm:flex-nowrap sm:pl-0">
                  {!self && (
                    <select className="input sm:w-44" aria-label={`Người thực hiện việc ${i + 1}`} value={t.assignee_id} onChange={(e) => setRow(l.k, t.k, { assignee_id: e.target.value })}>
                      <option value="">Chưa giao</option>
                      {people.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </select>
                  )}
                  <input type="date" className="input min-w-0 flex-1 sm:w-40 sm:flex-none" aria-label={`Hạn việc ${i + 1}`} value={t.due_date} onChange={(e) => setRow(l.k, t.k, { due_date: e.target.value })} />
                  <button type="button" className={x} aria-label={`Bỏ việc ${i + 1}`} title="Bỏ dòng này" onClick={() => edit(l.k, (c) => ({ ...c, tasks: c.tasks.filter((r) => r.k !== t.k) }))}>✕</button>
                </div>
              </li>
            ))}
            <li><button type="button" className="link text-sm" onClick={() => { const r = row(); focus.current = r.k; edit(l.k, (c) => ({ ...c, tasks: [...c.tasks, r] })); }}>+ Thêm việc</button></li>
          </ol>
        </fieldset>
      ))}
      <FormMessage state={state} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-secondary" onClick={addLane}>+ Thêm nhánh</button>
        <SubmitButton pendingText="Đang tạo…">Tạo sơ đồ{count ? ` (${count} việc)` : ''}</SubmitButton>
      </div>
      {branches.length > 0 && <p className="text-xs muted">Nhập đúng tên một nhánh đã có thì việc được nối vào cuối nhánh đó.</p>}
    </form>
  );
}
