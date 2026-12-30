'use client';

// Thẻ Trợ lý công việc ở trang Hôm nay. Hội thoại chỉ giữ trên màn hình, tải lại trang là hết.
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { askAssistant } from '@/lib/assistant/actions';
import { SUGGESTIONS, type Answer, type AnswerItem } from '@/lib/assistant/intents';

type Turn = { id: number; q: string; a: Answer | null };
const FAILED: Answer = { title: 'Chưa gửi được câu hỏi', text: 'Hãy kiểm tra mạng rồi hỏi lại.', items: [], source: '' };

export function Assistant() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [pending, start] = useTransition();
  const log = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  // Có câu mới hoặc câu trả lời mới: đưa câu hỏi cuối lên đầu khung, không cuộn cả trang.
  useEffect(() => {
    const box = log.current;
    const last = box?.lastElementChild as HTMLElement | null;
    if (box && last) box.scrollTop = last.offsetTop - box.offsetTop;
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
      <h2 id="tro-ly" className="text-lg font-semibold">Trợ lý công việc</h2>
      <p className="text-xs muted">Chỉ đọc. Trả lời từ dữ liệu bạn được phép xem, kèm nguồn.</p>
      <div ref={log} aria-live="polite" className={turns.length ? 'mt-3 max-h-96 space-y-4 overflow-y-auto pr-1' : undefined}>
        {turns.map((t) => (
          <div key={t.id} className="space-y-2">
            <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-brand-600 px-3.5 py-2 text-sm text-white [overflow-wrap:anywhere] dark:bg-brand-300 dark:text-brand-900">{t.q}</p>
            <div className="w-fit max-w-full rounded-2xl rounded-bl-md bg-slate-100 px-3.5 py-2.5 text-sm [overflow-wrap:anywhere] sm:max-w-[90%] dark:bg-slate-800">
              {t.a ? <Reply a={t.a} /> : <span className="muted">Đang tra…</span>}
            </div>
          </div>
        ))}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} autoComplete="off" aria-label="Câu hỏi cho trợ lý" placeholder="Hỏi về việc, lịch, mục chờ duyệt, thủ tục…" />
        <button className="btn shrink-0" disabled={pending || !text.trim()}>Hỏi</button>
      </form>
      <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0" aria-label="Câu hỏi gợi ý">
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" disabled={pending} onClick={() => ask(s)} className="shrink-0 rounded-full border border-slate-200 px-3 py-1 text-sm hover:border-brand-600 disabled:opacity-50 dark:border-slate-700 dark:hover:border-brand-300">{s}</button>
        ))}
      </div>
    </section>
  );
}

function Reply({ a }: { a: Answer }) {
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
      {a.source && <p className="mt-2 text-xs muted">{a.source}</p>}
    </>
  );
}

function ItemText({ i }: { i: AnswerItem }) {
  if (!i.href) return <>{i.text}</>;
  if (/^https?:/.test(i.href)) return <a href={i.href} target="_blank" rel="noreferrer" className="link">{i.text}</a>;
  return <Link href={i.href} className="link">{i.text}</Link>;
}
