'use client';

// Thẻ Trợ lý công việc ở trang Hôm nay. Hội thoại chỉ giữ trên màn hình, tải lại trang là hết.
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { askAssistant } from '@/lib/assistant/actions';
import type { Answer, AnswerItem } from '@/lib/assistant/intents';

type Turn = { id: number; q: string; a: Answer | null };
const CHIP = 'rounded-2xl border border-slate-200 px-3 py-1 text-left text-sm hover:border-brand-600 disabled:opacity-50 dark:border-slate-700 dark:hover:border-brand-300';
const FAILED: Answer = { title: 'Chưa gửi được câu hỏi', text: 'Hãy kiểm tra mạng rồi hỏi lại.', items: [], source: '' };

export function Assistant({ suggestions, topics }: { suggestions: string[]; topics: { title: string; questions: string[] }[] }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [topic, setTopic] = useState(0);
  const [pending, start] = useTransition();
  const log = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  // Có câu mới hoặc câu trả lời mới: đưa câu hỏi cuối lên đầu khung. Chỉ cuộn cả trang khi khung nằm ngoài màn hình
  // (bấm câu hỏi ở cuối danh sách chủ đề trên điện thoại).
  useEffect(() => {
    const box = log.current;
    const last = box?.lastElementChild as HTMLElement | null;
    if (!box || !last) return;
    box.scrollTop = last.offsetTop - box.offsetTop;
    const top = box.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight - 160) box.scrollIntoView({ block: 'start' });
  }, [turns]);

  const ask = (raw: string) => {
    const q = raw.trim();
    if (!q || pending) return;
    const id = nextId.current++;
    setText('');
    setTurns((t) => [...t.slice(-19), { id, q, a: null }]);
    start(async () => {
      const a = await askAssistant(q).catch(() => FAILED);
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, a } : x)));
    });
  };

  return (
    <section className="card mt-5" aria-labelledby="tro-ly">
      <h2 id="tro-ly" className="scroll-mt-20 text-lg font-semibold">Trợ lý công việc</h2>
      <p className="text-xs muted">Chỉ đọc. Trả lời từ dữ liệu bạn được phép xem, kèm nguồn.</p>
      <div ref={log} aria-live="polite" className={turns.length ? 'mt-3 max-h-96 scroll-mt-20 space-y-4 overflow-y-auto pr-1' : undefined}>
        {turns.map((t) => (
          <div key={t.id} className="space-y-2">
            <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2 text-sm text-white [overflow-wrap:anywhere] dark:bg-brand-300 dark:text-brand-900">{t.q}</p>
            <div className="w-fit max-w-full rounded-2xl rounded-bl-md bg-slate-100 px-3.5 py-2.5 text-sm [overflow-wrap:anywhere] sm:max-w-[90%] dark:bg-slate-800">
              {t.a ? <Reply a={t.a} ask={ask} busy={pending} /> : <span className="muted">Đang tra…</span>}
            </div>
          </div>
        ))}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} autoComplete="off" aria-label="Câu hỏi cho trợ lý" placeholder="Hỏi về việc, lịch, thủ tục, cách dùng web…" />
        <button className="btn shrink-0" disabled={pending || !text.trim()}>Hỏi</button>
      </form>
      <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0" aria-label="Câu hỏi gợi ý">
        {suggestions.map((s) => (
          <button key={s} type="button" disabled={pending} onClick={() => ask(s)} className={`shrink-0 ${CHIP}`}>{s}</button>
        ))}
      </div>
      <details className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
        <summary className="cursor-pointer text-sm font-medium">Mới dùng web? Chọn câu hỏi theo chủ đề</summary>
        <label className="mt-2.5 flex flex-wrap items-center gap-2 text-sm">Chủ đề
          <select className="input w-auto min-w-0 max-w-full py-1" value={topic} onChange={(e) => setTopic(Number(e.target.value))}>
            {topics.map((t, i) => <option key={t.title} value={i}>{t.title}</option>)}
          </select>
        </label>
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {topics[topic]?.questions.map((q) => <li key={q}><button type="button" disabled={pending} onClick={() => ask(q)} className={CHIP}>{q}</button></li>)}
        </ul>
      </details>
    </section>
  );
}

function Reply({ a, ask, busy }: { a: Answer; ask: (q: string) => void; busy: boolean }) {
  return (
    <>
      <p><b className="font-semibold">{a.title}</b>{a.period && <span className="muted"> · {a.period}</span>}</p>
      {a.text && <p className="mt-1">{a.text}</p>}
      {a.items.length > 0 && (
        <ul className="mt-1.5 list-disc space-y-1 pl-5">
          {a.items.map((i, n) => <li key={n}><ItemText i={i} />{i.meta && <span className="block text-xs muted">{i.meta}</span>}</li>)}
        </ul>
      )}
      {(a.more || a.link) && (
        <p className="mt-2">{a.more ? <span className="muted">Còn {a.more} mục nữa. </span> : null}{a.link && <Link href={a.link.href} className="link">{a.link.label}</Link>}</p>
      )}
      {a.asks && a.asks.length > 0 && (
        <div className="mt-2.5">
          <p className="text-xs muted">Hỏi tiếp</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {a.asks.map((q) => <button key={q} type="button" disabled={busy} onClick={() => ask(q)} className={CHIP}>{q}</button>)}
          </div>
        </div>
      )}
      {a.source && <p className="mt-2 text-xs muted">{a.source}</p>}
    </>
  );
}

function ItemText({ i }: { i: AnswerItem }) {
  if (!i.href) return <>{i.text}</>;
  if (/^https?:/.test(i.href)) return <a href={i.href} target="_blank" rel="noreferrer" className="link">{i.text}</a>;
  return <Link href={i.href} className="link">{i.text}</Link>;
}
