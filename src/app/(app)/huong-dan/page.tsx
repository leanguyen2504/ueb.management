import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/PageHead';
import { Icon } from '@/components/NavLinks';
import { GENERAL, MAIN, NEWCOMER, PERSONAL, START, type Guide, type Qa } from '@/lib/guide';

export const metadata: Metadata = { title: 'Hướng dẫn sử dụng' };

// Trang tĩnh: mỗi mục của hệ thống một thẻ, nói ngắn gọn làm được gì và mở ở đâu, kèm hỏi đáp của mục đó.
// Nội dung nằm ở src/lib/guide.ts, dùng chung với Trợ lý công việc.
function QaList({ qa }: { qa: Qa[] }) {
  return (
    <div className="divide-y divide-slate-200 dark:divide-slate-800">
      {qa.map((f) => (
        <details key={f.q} className="py-2.5">
          <summary className="cursor-pointer text-sm font-medium">{f.q}</summary>
          <p className="mt-1.5 text-sm muted">{f.a}</p>
          {f.href !== '/huong-dan' && <p className="mt-1 text-sm"><Link href={f.href} className="link">{f.open}</Link></p>}
        </details>
      ))}
    </div>
  );
}

function GuideCard({ g }: { g: Guide }) {
  return (
    <section className="card flex flex-col">
      <h3 className="flex items-center gap-2 font-semibold"><span className="text-brand-600 dark:text-brand-300"><Icon name={g.icon} /></span>{g.title}</h3>
      <ul className="mt-2 flex-1 list-disc space-y-1 pl-5 text-sm">
        {g.points.map((p) => <li key={p}>{p}</li>)}
      </ul>
      {g.qa.length > 0 && (
        <details className="mt-3 border-t border-slate-200 pt-2.5 dark:border-slate-800">
          <summary className="cursor-pointer text-sm font-medium">Hỏi đáp ({g.qa.length})</summary>
          <div className="mt-1 pl-3"><QaList qa={g.qa} /></div>
        </details>
      )}
      <div className="mt-3"><Link href={g.href} className="btn-secondary px-3 py-1.5 text-sm">{g.open}</Link></div>
    </section>
  );
}

export default function GuidePage() {
  return (
    <>
      <PageHead title="Hướng dẫn sử dụng" sub="Mỗi mục của hệ thống làm được gì và mở ở đâu. Trên điện thoại, các mục Soạn thảo, Hành chính và Hướng dẫn nằm trong menu Tài khoản." />

      <section className="card mb-6" aria-labelledby="hd-bat-dau">
        <h2 id="hd-bat-dau" className="text-lg font-semibold">Bắt đầu trong 4 bước</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {START.map((s, i) => (
            <li key={s.title} className="flex flex-col rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <div className="flex items-center gap-2 font-medium"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600 dark:bg-brand-900 dark:text-brand-100">{i + 1}</span>{s.title}</div>
              <p className="mt-1 flex-1 text-sm muted">{s.text}</p>
              <Link href={s.href} className="mt-2 text-sm link">{s.open}</Link>
            </li>
          ))}
        </ol>
      </section>

      <h2 className="mb-3 text-lg font-semibold">Các mục trên thanh bên</h2>
      <div className="mb-6 grid gap-3 md:grid-cols-2">{MAIN.map((g) => <GuideCard key={g.href} g={g} />)}</div>

      <h2 className="mb-3 text-lg font-semibold">Trong menu Tài khoản và đầu trang</h2>
      <div className="mb-6 grid gap-3 md:grid-cols-2">{PERSONAL.map((g) => <GuideCard key={g.href} g={g} />)}</div>

      <section className="card" aria-labelledby="hd-hoi-dap">
        <h2 id="hd-hoi-dap" className="text-lg font-semibold">Câu hỏi thường gặp</h2>
        <p className="text-sm muted">Có thể gõ thẳng câu hỏi cho <Link href="/#tro-ly" className="link">Trợ lý công việc</Link> ở trang Hôm nay.</p>
        {[NEWCOMER, ...GENERAL].map((t) => (
          <div key={t.title} className="mt-4">
            <h3 className="font-semibold">{t.title}</h3>
            <QaList qa={t.qa} />
          </div>
        ))}
      </section>
    </>
  );
}
