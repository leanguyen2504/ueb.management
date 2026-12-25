'use client';

import { useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormMessage, type FormState } from '@/components/FormMessage';
import { DAY_LABEL, PERIOD_NOTE, TKB_KINDS, courseBase, fold, overlaps, parseTable, periodTimes, sessionsOf, splitText, toMin, usesTermWeeks, type TermWeeks, type TkbInput, type TkbKind, type TkbParse, type TkbRow } from '@/lib/tkb';
import { addTkb, clearUnplaced, deleteTkb, exportTkb, setTkbKind, unexportTkb, updateTkb } from '@/lib/tkb-actions';

type Core = { code: string; name: string };
const KINDS = Object.entries(TKB_KINDS) as [TkbKind, string][];
const KIND_TONE: Record<TkbKind, string> = {
  tro_giang: 'border-sky-500 bg-sky-50 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
  tham_gia: 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  giang_day: 'border-violet-500 bg-violet-50 text-violet-900 dark:bg-violet-950 dark:text-violet-200',
  khac: 'border-slate-400 bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
};
const EMPTY: TkbInput = { title: '', course_code: null, class_code: null, lecturer: null, weekday: null, starts: null, ends: null, room: null, weeks: null, note: null, kind: null };
const slotText = (r: TkbInput) => [r.weekday ? DAY_LABEL[r.weekday] : 'Chưa có thứ', r.starts ? `${r.starts}–${r.ends}` : 'chưa có giờ'].join(', ');
const SHOW = 200;

export function TkbDraft({ term, terms, rows, cores, exported, today }: { term: string; terms: { value: string; label: string }[]; rows: TkbRow[]; cores: Core[]; exported: number; today: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<FormState>(null);
  const [panel, setPanel] = useState<'paste' | 'add' | 'export' | null>(rows.length ? null : 'paste');
  const [editing, setEditing] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [onlyCore, setOnlyCore] = useState(false);
  const [state, setState] = useState<'all' | 'placed' | 'free' | 'clash'>('all');
  const [more, setMore] = useState(false);

  const coreSet = useMemo(() => new Set(cores.map((c) => c.code)), [cores]);
  const isCore = (r: TkbInput) => { const b = courseBase(r.course_code); return !!b && coreSet.has(b); };
  const placed = useMemo(() => rows.filter((r) => r.kind), [rows]);
  const clash = useMemo(() => new Map(rows.map((r) => [r.id, placed.filter((p) => p.id !== r.id && overlaps(p, r))])), [rows, placed]);
  const clashing = placed.filter((r) => clash.get(r.id)!.length).length;

  const act = (fn: () => Promise<FormState>, after?: () => void) => start(async () => {
    setMsg(null);
    try {
      const res = await fn();
      setMsg(res);
      if (!res?.error) { after?.(); router.refresh(); }
    } catch {
      setMsg({ error: 'Không kết nối được máy chủ, hãy thử lại.' });
    }
  });

  const needle = fold(q);
  const shown = rows.filter((r) => {
    if (onlyCore && !isCore(r)) return false;
    if (state === 'placed' && !r.kind) return false;
    if (state === 'free' && (r.kind || !r.weekday || !r.starts || clash.get(r.id)!.length)) return false;
    if (state === 'clash' && !clash.get(r.id)!.length) return false;
    return !needle || fold([r.title, r.course_code, r.class_code, r.lecturer, r.room, r.note].filter(Boolean).join(' ')).includes(needle);
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Học kỳ" value={term} onChange={(e) => router.push(`/core/tkb?ky=${e.target.value}`)} className="input !w-auto font-semibold">
          {terms.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <button type="button" className={panel === 'paste' ? 'btn' : 'btn-secondary'} aria-expanded={panel === 'paste'} onClick={() => setPanel(panel === 'paste' ? null : 'paste')}>Dán thời khóa biểu</button>
        <button type="button" className={panel === 'add' ? 'btn' : 'btn-secondary'} aria-expanded={panel === 'add'} onClick={() => setPanel(panel === 'add' ? null : 'add')}>＋ Thêm một lịch</button>
        {(placed.length > 0 || exported > 0) && <button type="button" className={panel === 'export' ? 'btn-secondary' : 'btn'} aria-expanded={panel === 'export'} onClick={() => setPanel(panel === 'export' ? null : 'export')}>{exported > 0 ? 'Cập nhật lên Lịch' : 'Xuất lên Lịch'}</button>}
        <span className="chip">{exported > 0 ? `Đang có ${exported} buổi trên Lịch` : 'Bản nháp, chưa lên Lịch'}</span>
        {rows.length > 0 && <span className="text-sm muted">{rows.length} lớp · đã xếp {placed.length}{clashing > 0 && <b className="text-orange-700 dark:text-orange-300"> · {clashing} lịch bị trùng giờ</b>}</span>}
      </div>

      <FormMessage state={msg} />
      {panel === 'paste' && <PastePanel busy={busy} isCore={isCore} hasCore={cores.length > 0} onAdd={(list) => act(() => addTkb(term, list), () => setPanel(null))} />}
      {panel === 'export' && <ExportPanel term={term} rows={placed} clashing={clashing} exported={exported} today={today} busy={busy}
        onExport={(tw) => act(() => exportTkb(term, tw), () => setPanel(null))} onRemove={() => act(() => unexportTkb(term), () => setPanel(null))} />}
      {panel === 'add' && (
        <div className="card">
          <h2 className="mb-3 font-semibold">Thêm một lịch vào bảng nháp</h2>
          <RowForm init={{ ...EMPTY, kind: 'tro_giang' }} cores={cores} busy={busy} label="Thêm vào bảng" onSave={(r) => act(() => addTkb(term, [r]), () => setPanel(null))} onCancel={() => setPanel(null)} />
        </div>
      )}

      {rows.length > 0 && (
        <>
          <WeekGrid rows={placed} clash={clash} />

          <section className="card !p-0" aria-label="Danh sách lớp của kỳ">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm môn, mã, giảng viên, phòng…" aria-label="Tìm trong danh sách" className="input !w-64 max-w-full !py-1.5" />
              <select value={state} onChange={(e) => setState(e.target.value as typeof state)} aria-label="Lọc theo tình trạng" className="input !w-auto !py-1.5">
                <option value="all">Tất cả lớp</option>
                <option value="placed">Đã xếp</option>
                <option value="free">Chưa xếp, không trùng giờ</option>
                <option value="clash">Trùng giờ với lịch đã xếp</option>
              </select>
              {cores.length > 0 && <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={onlyCore} onChange={(e) => setOnlyCore(e.target.checked)} /> Chỉ học phần CORE của tôi</label>}
              <span className="text-sm muted">{shown.length} lớp</span>
              {rows.length > placed.length && (
                <button type="button" disabled={busy} className="ml-auto text-sm text-orange-700 hover:underline disabled:opacity-50 dark:text-orange-300"
                  onClick={() => { if (window.confirm(`Xoá ${rows.length - placed.length} lớp chưa xếp khỏi bảng nháp kỳ này? Các lịch đã xếp vẫn được giữ.`)) act(() => clearUnplaced(term)); }}>
                  Xoá các lớp chưa xếp
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead><tr className="text-left muted">
                  {['Xếp là', 'Học phần', 'Thời gian', 'Phòng', 'Giảng viên', 'Trùng giờ', ''].map((h, i) => <th key={i} className="px-3 py-2 font-medium whitespace-nowrap">{h}</th>)}
                </tr></thead>
                <tbody>
                  {(more ? shown : shown.slice(0, SHOW)).map((r) => {
                    const hits = clash.get(r.id)!;
                    return editing === r.id ? (
                      <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800"><td colSpan={7} className="p-3">
                        <RowForm init={r} cores={cores} busy={busy} label="Lưu" onSave={(v) => act(() => updateTkb(r.id, v), () => setEditing(null))} onCancel={() => setEditing(null)} />
                      </td></tr>
                    ) : (
                      <tr key={r.id} className="border-t border-slate-100 align-top dark:border-slate-800">
                        <td className="px-3 py-2">
                          <select value={r.kind ?? ''} disabled={busy} aria-label={`Xếp ${r.title} là`} onChange={(e) => { const k = e.target.value; act(() => setTkbKind(r.id, k)); }}
                            className={`input !w-36 !py-1 ${r.kind ? `!border-l-4 ${KIND_TONE[r.kind]}` : ''}`}>
                            <option value="">Chưa xếp</option>
                            {KINDS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <span className="font-medium">{r.title}</span>{isCore(r) && <span className="chip ml-1.5 !px-1.5 !py-0 text-[11px]">CORE của tôi</span>}
                          <span className="block text-xs muted">{[r.course_code, r.class_code].filter(Boolean).join(' · ')}</span>
                          {r.note && <span className="block text-xs muted">{r.note}</span>}
                        </td>
                        <td className="px-3 py-2"><span className="whitespace-nowrap">{slotText(r)}</span>{r.weeks && <span className="block max-w-[200px] text-xs muted">{/^\d/.test(r.weeks) && !r.weeks.includes('/') ? `Tuần ${r.weeks}` : r.weeks}</span>}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{r.room}</td>
                        <td className="min-w-[200px] px-3 py-2">{r.lecturer}</td>
                        <td className="min-w-[96px] px-3 py-2">{hits.length ? <span className="text-orange-700 dark:text-orange-300">Trùng: {hits.map((h) => h.title).join(', ')}</span> : r.weekday && r.starts ? <span className="muted">Không</span> : <span className="muted">Chưa rõ giờ</span>}</td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <button type="button" className="link text-xs" onClick={() => setEditing(r.id)}>Sửa</button>
                          <button type="button" disabled={busy} className="ml-3 text-xs text-orange-700 hover:underline dark:text-orange-300"
                            onClick={() => { if (window.confirm(`Xoá "${r.title}" khỏi bảng nháp?`)) act(() => deleteTkb(r.id)); }}>Xoá</button>
                        </td>
                      </tr>
                    );
                  })}
                  {!shown.length && <tr><td colSpan={7} className="px-3 py-6 text-center muted">Không có lớp nào khớp bộ lọc.</td></tr>}
                </tbody>
              </table>
            </div>
            {!more && shown.length > SHOW && <button type="button" className="link w-full p-3 text-sm" onClick={() => setMore(true)}>Xem cả {shown.length} lớp</button>}
          </section>
        </>
      )}
    </div>
  );
}

/* ---------- Xuất lên Lịch ---------- */
const dm = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
const ISSUE = { no_time: 'Chưa rõ thứ hoặc giờ', need_start: 'Cần chọn ngày bắt đầu tuần 1', unread: 'Không đọc được cột Tuần học, hãy sửa thành “1-15” hoặc “15/2–5/6/2027”' } as const;

function ExportPanel({ term, rows, clashing, exported, today, busy, onExport, onRemove }: {
  term: string; rows: TkbRow[]; clashing: number; exported: number; today: string; busy: boolean; onExport: (tw: TermWeeks) => void; onRemove: () => void;
}) {
  const [tw, setTw] = useState<TermWeeks>({ from: null, weeks: 15 });
  const needWeeks = rows.some((r) => r.weekday && r.starts && usesTermWeeks(r));
  const list = rows.map((r) => ({ r, ...sessionsOf(r, term, tw) })).map((x) => ({ ...x, next: x.days.filter((d) => d >= today) }));
  const total = list.reduce((n, x) => n + x.next.length, 0);
  const bad = list.filter((x) => x.issue).length;
  return (
    <section className="card space-y-3" aria-label="Xuất lên Lịch">
      <div>
        <h2 className="font-semibold">Xuất các lớp đã xếp lên Lịch</h2>
        <p className="mt-1 text-sm muted">Mỗi buổi thành một “Lịch dự kiến” trên trang Lịch, chưa tính giờ. Từ 30 ngày trước buổi học, lịch hiện ở Common Workspace với chữ “Dự kiến:”. Học xong, bấm “✓ Đã diễn ra” bên đó thì buổi mới được tính giờ.</p>
      </div>
      {needWeeks && (
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-sm"><span className="label">Tuần 1 bắt đầu từ ngày</span><input type="date" className="input !w-auto !py-1.5" value={tw.from ?? ''} onChange={(e) => setTw({ ...tw, from: e.target.value || null })} /></label>
          <label className="block text-sm"><span className="label">Số tuần học</span><input type="number" min={1} max={30} className="input !w-24 !py-1.5" value={tw.weeks} onChange={(e) => setTw({ ...tw, weeks: Math.min(30, Math.max(1, Number(e.target.value) || 1)) })} /></label>
          <p className="text-xs muted">Dùng cho lớp ghi số tuần hoặc để trống cột Tuần học.</p>
        </div>
      )}
      {list.length > 0 && (
        <div className="max-h-72 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="sticky top-0 bg-slate-50 text-left dark:bg-slate-800"><tr>{['Học phần', 'Xếp là', 'Thời gian', 'Số buổi', 'Từ ngày – đến ngày'].map((h) => <th key={h} className="px-3 py-1.5 font-medium">{h}</th>)}</tr></thead>
            <tbody>{list.map(({ r, next, issue }) => (
              <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="px-3 py-1.5">{r.title}<span className="block text-xs muted">{r.course_code}</span></td>
                <td className="px-3 py-1.5">{TKB_KINDS[r.kind!]}</td>
                <td className="px-3 py-1.5 whitespace-nowrap">{slotText(r)}</td>
                <td className="px-3 py-1.5">{next.length}</td>
                <td className="px-3 py-1.5">{issue ? <span className="text-orange-700 dark:text-orange-300">{ISSUE[issue]}</span> : next.length ? `${dm(next[0])} – ${dm(next[next.length - 1])}` : <span className="muted">Đã qua hết</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {bad > 0 && <p className="text-sm text-orange-700 dark:text-orange-300">{bad} lớp chưa đủ thông tin nên sẽ không lên Lịch.</p>}
      {clashing > 0 && <p className="text-sm text-orange-700 dark:text-orange-300">Còn {clashing} lịch bị trùng giờ. Vẫn xuất được, nhưng nên xem lại trước.</p>}
      <p className="text-xs muted">Web chưa tự bỏ ngày nghỉ lễ, Tết: hãy xoá các buổi đó trên trang Lịch sau khi xuất. Xuất lại thì buổi đã xoá sẽ hiện lại; buổi bạn đã sửa tay, đã qua hoặc đã xác nhận được giữ nguyên.</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn" disabled={busy || !total || list.some((x) => x.issue === 'need_start')} onClick={() => onExport(tw)}>{busy ? 'Đang xuất…' : exported ? `Cập nhật ${total} buổi lên Lịch` : `Xuất ${total} buổi lên Lịch`}</button>
        {exported > 0 && <Link href={`/lich?ngay=${list.flatMap((x) => x.next).sort()[0] ?? today}`} className="link text-sm">Mở trang Lịch</Link>}
        {exported > 0 && <button type="button" disabled={busy} className="ml-auto text-sm text-orange-700 hover:underline disabled:opacity-50 dark:text-orange-300"
          onClick={() => { if (window.confirm('Gỡ các buổi dự kiến sắp tới của kỳ này khỏi Lịch? Bảng nháp vẫn còn. Buổi đã qua, đã xác nhận hoặc đã sửa tay được giữ.')) onRemove(); }}>Gỡ khỏi Lịch</button>}
      </div>
    </section>
  );
}

/* ---------- Lưới tuần ---------- */
function WeekGrid({ rows, clash }: { rows: TkbRow[]; clash: Map<string, TkbRow[]> }) {
  const timed = rows.filter((r) => r.weekday && r.starts && r.ends);
  const loose = rows.filter((r) => !timed.includes(r));
  const days = timed.some((r) => r.weekday === 8) ? [2, 3, 4, 5, 6, 7, 8] : [2, 3, 4, 5, 6, 7];
  const from = Math.min(7, ...timed.map((r) => Math.floor(toMin(r.starts!) / 60)));
  const to = Math.max(18, ...timed.map((r) => Math.ceil(toMin(r.ends!) / 60)));
  const H = 44; // px mỗi giờ
  return (
    <section className="card !p-0" aria-label="Tuần mẫu của kỳ">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
        <h2 className="mr-2 font-semibold">Tuần mẫu</h2>
        {KINDS.map(([k, v]) => <span key={k} className={`rounded border-l-4 px-2 py-0.5 text-xs ${KIND_TONE[k]}`}>{v}</span>)}
        {!rows.length && <span className="text-sm muted">Chọn “Xếp là” ở danh sách bên dưới để đưa lớp lên đây.</span>}
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[760px]" style={{ gridTemplateColumns: `3.25rem repeat(${days.length}, minmax(0, 1fr))` }}>
          <div />
          {days.map((d) => <div key={d} className="border-l border-slate-200 py-1.5 text-center text-sm font-medium dark:border-slate-800">{DAY_LABEL[d]}</div>)}
          <div className="relative" style={{ height: (to - from) * H }}>
            {Array.from({ length: to - from }, (_, i) => <span key={i} className="absolute right-1.5 text-[11px] muted" style={{ top: i * H + 1 }}>{from + i}:00</span>)}
          </div>
          {days.map((d) => (
            <div key={d} className="relative border-l border-slate-200 dark:border-slate-800" style={{ height: (to - from) * H }}>
              {Array.from({ length: to - from }, (_, i) => <span key={i} className="absolute inset-x-0 border-t border-slate-100 dark:border-slate-800" style={{ top: i * H }} />)}
              {lanes(timed.filter((r) => r.weekday === d)).map(({ r, lane, of }) => {
                const bad = clash.get(r.id)!.length > 0;
                return (
                  <div key={r.id} title={[r.title, r.class_code, slotText(r), r.room, r.lecturer, bad && `Trùng giờ: ${clash.get(r.id)!.map((c) => c.title).join(', ')}`].filter(Boolean).join('\n')}
                    className={`absolute overflow-hidden rounded border-l-4 px-1.5 py-1 text-xs leading-tight ${KIND_TONE[r.kind!]} ${bad ? 'ring-2 ring-orange-600' : ''}`}
                    style={{ top: (toMin(r.starts!) / 60 - from) * H + 1, height: Math.max(20, ((toMin(r.ends!) - toMin(r.starts!)) / 60) * H - 2), left: `calc(${(lane / of) * 100}% + 2px)`, width: `calc(${100 / of}% - 4px)` }}>
                    <b className="block">{bad && '⚠ '}{r.title}</b>
                    <span className="block">{r.starts}–{r.ends}</span>
                    {r.room && <span className="block truncate">{r.room}</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {loose.length > 0 && <p className="border-t border-slate-200 p-3 text-sm dark:border-slate-800">Đã xếp nhưng chưa rõ thứ hoặc giờ: {loose.map((r) => r.title).join(', ')}. Bấm “Sửa” ở danh sách để bổ sung.</p>}
    </section>
  );
}

// Các lịch chồng giờ nằm cạnh nhau, chia đều bề ngang trong cụm chồng.
function lanes(list: TkbRow[]) {
  const sorted = [...list].sort((a, b) => toMin(a.starts!) - toMin(b.starts!) || toMin(b.ends!) - toMin(a.ends!));
  const out: { r: TkbRow; lane: number; of: number }[] = [];
  let group: typeof out = [], ends: number[] = [];
  const close = () => { for (const g of group) g.of = ends.length; group = []; ends = []; };
  for (const r of sorted) {
    const s = toMin(r.starts!);
    if (ends.every((e) => e <= s)) close();
    let lane = ends.findIndex((e) => e <= s);
    if (lane < 0) lane = ends.length;
    ends[lane] = toMin(r.ends!);
    const item = { r, lane, of: 1 };
    group.push(item); out.push(item);
  }
  close();
  return out;
}

/* ---------- Dán thời khóa biểu ---------- */
function PastePanel({ busy, isCore, hasCore, onAdd }: { busy: boolean; isCore: (r: TkbInput) => boolean; hasCore: boolean; onAdd: (rows: TkbInput[]) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [fromFile, setFromFile] = useState<{ name: string; parsed: TkbParse } | null>(null);
  const [only, setOnly] = useState(false);
  const [err, setErr] = useState('');
  const parsed = useMemo(() => fromFile?.parsed ?? (text.trim() ? parseTable(splitText(text)) : null), [fromFile, text]);
  const picked = (parsed?.rows ?? []).filter((r) => !only || isCore(r));
  const noTime = picked.filter((r) => !r.weekday || !r.starts).length;

  async function open(f: File) {
    setErr('');
    try {
      if (/\.xls$/i.test(f.name)) { setErr('Tệp .xls kiểu cũ chưa đọc được. Hãy lưu lại thành .xlsx, hoặc sao chép bảng rồi dán vào ô bên dưới.'); return; }
      let best: TkbParse | null = null;
      if (/\.xlsx$/i.test(f.name)) {
        const { readXlsxSheets } = await import('@/lib/tkb-xlsx');
        // Tệp nhiều trang tính: gộp các trang có dòng tiêu đề nhận ra được, không có thì lấy trang đọc được nhiều lớp nhất.
        const all = (await readXlsxSheets(new Uint8Array(await f.arrayBuffer()))).map(parseTable);
        const good = all.filter((p) => p.header && p.rows.length);
        best = good.length ? { rows: good.flatMap((p) => p.rows), skipped: good.reduce((n, p) => n + p.skipped, 0), header: true } : [...all].sort((a, b) => b.rows.length - a.rows.length)[0] ?? null;
      } else best = parseTable(splitText(await f.text()));
      if (!best?.rows.length) { setErr(`Không tìm thấy lớp nào trong "${f.name}".`); return; }
      setFromFile({ name: f.name, parsed: best });
    } catch {
      setErr(`Không đọc được "${f.name}". Hãy mở tệp, sao chép bảng rồi dán vào ô bên dưới.`);
    } finally {
      if (file.current) file.current.value = '';
    }
  }

  return (
    <section className="card space-y-3" aria-label="Dán thời khóa biểu">
      <div>
        <h2 className="font-semibold">Dán thời khóa biểu của kỳ</h2>
        <p className="mt-1 text-sm muted">Sao chép cả bảng từ Excel hoặc Google Sheets (kèm dòng tiêu đề như Mã học phần, Tên học phần, Thứ, Tiết, Phòng, Giảng viên) rồi dán vào đây, hoặc chọn tệp .xlsx. Cột Tiết đổi ra giờ: {PERIOD_NOTE}. Nếu Trường dùng khung giờ khác, hãy dán giờ dạng 07:00-09:50.</p>
      </div>
      {fromFile
        ? <p className="text-sm">Tệp <b>{fromFile.name}</b> <button type="button" className="link ml-2" onClick={() => setFromFile(null)}>Bỏ tệp</button></p>
        : <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} aria-label="Nội dung thời khóa biểu" className="input font-mono !text-xs" placeholder={'Mã học phần\tTên học phần\tThứ\tTiết\tPhòng\tGiảng viên\nINE1052\tKinh tế lượng\t2\t1-3\t801 E4\t…'} />}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-secondary" onClick={() => file.current?.click()}>Chọn tệp Excel</button>
        <input ref={file} type="file" accept=".xlsx,.xls,.csv,.txt" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) open(f); }} />
        {hasCore && <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={only} onChange={(e) => setOnly(e.target.checked)} /> Chỉ lấy học phần CORE của tôi</label>}
      </div>
      {err && <p role="alert" className="text-sm text-orange-700 dark:text-orange-300">{err}</p>}
      {parsed && (
        <>
          <p className="text-sm">Đọc được <b>{picked.length}</b> lớp{noTime > 0 && <>, trong đó <b className="text-orange-700 dark:text-orange-300">{noTime} lớp chưa rõ thứ hoặc giờ</b> (sửa được sau khi thêm)</>}{parsed.skipped > 0 && <span className="muted">, bỏ qua {parsed.skipped} dòng không phải lớp học</span>}.{!parsed.header && ' Không thấy dòng tiêu đề nên web tự đoán cột, hãy xem kỹ bảng dưới.'}</p>
          {picked.length > 0 && (
            <div className="max-h-64 overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full min-w-[640px] text-xs">
                <thead className="sticky top-0 bg-slate-50 text-left dark:bg-slate-800"><tr>{['Mã', 'Học phần', 'Lớp', 'Thời gian', 'Phòng', 'Giảng viên'].map((h) => <th key={h} className="px-2 py-1.5 font-medium">{h}</th>)}</tr></thead>
                <tbody>{picked.slice(0, 50).map((r, i) => (
                  <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-2 py-1">{r.course_code}</td><td className="px-2 py-1">{r.title}</td><td className="px-2 py-1">{r.class_code}</td>
                    <td className={`px-2 py-1 ${r.weekday && r.starts ? '' : 'text-orange-700 dark:text-orange-300'}`}>{slotText(r)}</td><td className="px-2 py-1">{r.room}</td><td className="px-2 py-1">{r.lecturer}</td>
                  </tr>
                ))}</tbody>
              </table>
              {picked.length > 50 && <p className="p-2 text-xs muted">… và {picked.length - 50} lớp nữa</p>}
            </div>
          )}
          <button type="button" className="btn" disabled={busy || !picked.length} onClick={() => onAdd(picked)}>{busy ? 'Đang thêm…' : `Thêm ${picked.length} lớp vào bảng nháp`}</button>
        </>
      )}
    </section>
  );
}

/* ---------- Thêm, sửa một dòng ---------- */
function RowForm({ init, cores, busy, label, onSave, onCancel }: { init: TkbInput; cores: Core[]; busy: boolean; label: string; onSave: (r: TkbInput) => void; onCancel: () => void }) {
  const [v, setV] = useState<TkbInput>(init);
  const [err, setErr] = useState('');
  const set = (p: Partial<TkbInput>) => setV((o) => ({ ...o, ...p }));
  const field = (k: 'class_code' | 'lecturer' | 'room' | 'weeks' | 'note', name: string, placeholder?: string) => (
    <label className="block text-sm"><span className="label">{name}</span><input className="input !py-1.5" value={v[k] ?? ''} placeholder={placeholder} onChange={(e) => set({ [k]: e.target.value || null })} /></label>
  );
  return (
    <form className="space-y-3" onSubmit={(e) => {
      e.preventDefault();
      if (!!v.starts !== !!v.ends || (v.starts && v.ends && toMin(v.ends) <= toMin(v.starts))) { setErr('Giờ kết thúc phải sau giờ bắt đầu.'); return; }
      setErr(''); onSave(v);
    }}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm"><span className="label">Xếp là</span>
          <select aria-label="Xếp là" className="input !py-1.5" value={v.kind ?? ''} onChange={(e) => set({ kind: (e.target.value || null) as TkbKind | null })}>
            <option value="">Chưa xếp</option>{KINDS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select></label>
        <label className="block text-sm"><span className="label">Mã học phần</span>
          <input className="input !py-1.5" list="tkb-cores" value={v.course_code ?? ''} placeholder="Ví dụ: INE1052" onChange={(e) => {
            const code = e.target.value, hit = cores.find((c) => c.code === courseBase(code));
            set({ course_code: code || null, ...(hit && !v.title ? { title: hit.name } : {}) });
          }} />
          <datalist id="tkb-cores">{cores.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</datalist></label>
        <label className="block text-sm lg:col-span-2"><span className="label">Tên học phần hoặc lịch</span><input className="input !py-1.5" required maxLength={300} value={v.title} onChange={(e) => set({ title: e.target.value })} /></label>
        <label className="block text-sm"><span className="label">Thứ</span>
          <select aria-label="Thứ" className="input !py-1.5" value={v.weekday ?? ''} onChange={(e) => set({ weekday: Number(e.target.value) || null })}>
            <option value="">Chưa rõ</option>{Object.entries(DAY_LABEL).map(([d, n]) => <option key={d} value={d}>{n}</option>)}
          </select></label>
        <label className="block text-sm"><span className="label">Bắt đầu</span><input type="time" className="input !py-1.5" value={v.starts ?? ''} onChange={(e) => set({ starts: e.target.value || null })} /></label>
        <label className="block text-sm"><span className="label">Kết thúc</span><input type="time" className="input !py-1.5" value={v.ends ?? ''} onChange={(e) => set({ ends: e.target.value || null })} /></label>
        <label className="block text-sm"><span className="label">Hoặc chọn tiết</span>
          <select aria-label="Hoặc chọn tiết" className="input !py-1.5" value="" title={PERIOD_NOTE} onChange={(e) => { const [a, b] = e.target.value.split('-').map(Number); if (a) set(periodTimes(a, b)); }}>
            <option value="">Điền nhanh giờ</option>{['1-3', '4-5', '1-5', '6-8', '9-10', '6-10', '11-13'].map((p) => <option key={p} value={p}>Tiết {p}</option>)}
          </select></label>
        {field('class_code', 'Mã lớp học phần')}
        {field('room', 'Phòng')}
        {field('lecturer', 'Giảng viên')}
        {field('weeks', 'Tuần học', 'Ví dụ: 1-8')}
      </div>
      {field('note', 'Ghi chú')}
      {err && <p role="alert" className="text-sm text-orange-700 dark:text-orange-300">{err}</p>}
      <div className="flex gap-2"><button className="btn" disabled={busy}>{busy ? 'Đang lưu…' : label}</button><button type="button" className="btn-secondary" onClick={onCancel}>Huỷ</button></div>
    </form>
  );
}
