import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/session';
import { fmtDate } from '@/lib/format';
import { cwLink } from '@/lib/common-workspace';
import { FORMATS, SECTION_STATUS, STATUS, WORK_COLUMNS, isUuid, myIds, stores, type Section, type Work } from '@/lib/research';
import { PageHead } from '@/components/PageHead';
import { SectionForm, WorkForm } from '../forms';

export const metadata: Metadata = { title: 'Công trình nghiên cứu' };

type Row = Section & { id: string; content: string; status: string; updated_at: string; created_by: string | null };

export default async function WorkPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ muc?: string }> }) {
  const [{ supabase, userId }, { id }, { muc }] = await Promise.all([requireSession(), params, searchParams]);
  if (!isUuid(id)) notFound();
  const [found, mine] = await Promise.all([
    stores(supabase).then((places) => Promise.all(places.map(async (p) => {
      const [item, secs] = await Promise.all([
        p.db.from('research_items').select(WORK_COLUMNS).eq('id', id).maybeSingle<Work>(),
        p.db.from('research_sections').select('*').eq('research_id', id).order('position').returns<Row[]>(),
      ]);
      if (item.error) throw new Error(item.error.message);
      return { work: item.data, secs: secs.data, atCw: p.cw };
    }))),
    myIds(supabase, userId),
  ]);
  const hit = found.find((f) => f.work);
  if (!hit?.work) notFound();
  const { work, secs, atCw } = hit;
  const owner = mine.has(work.owner_id);
  const list = secs ?? [];
  const cur = list.find((s) => s.id === muc) ?? list.find((s) => s.status !== 'done') ?? list[0];
  return (
    <>
      <PageHead eyebrow={<Link href="/nghien-cuu">← Công cụ nghiên cứu</Link>} title={work.title}
        sub={[FORMATS[work.format]?.label ?? work.format, STATUS[work.status], work.target_venue && `Nơi nộp: ${work.target_venue}`].filter(Boolean).join(' · ')}
        actions={atCw && <a href={cwLink(`research/${work.id}`)} target="_blank" rel="noopener noreferrer" className="btn-secondary" title="Mời người cùng nghiên cứu, kế hoạch nộp bài, tài liệu, xuất Word">Mở bản đầy đủ ↗</a>} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="card">
          {cur ? (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[210px_minmax(0,1fr)]">
              <nav aria-label="Các mục" className="flex max-h-60 flex-col gap-0.5 overflow-y-auto md:max-h-none">
                {list.map((s) => (
                  <Link key={s.id} href={`/nghien-cuu/${id}?muc=${s.id}`} scroll={false} aria-current={s.id === cur.id ? 'page' : undefined}
                    className={`flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-sm ${s.id === cur.id ? 'bg-brand-50 font-semibold text-brand-600 dark:bg-brand-900/30 dark:text-brand-100' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                    <span title={SECTION_STATUS[s.status]} aria-label={SECTION_STATUS[s.status]}>{s.status === 'done' ? '✓' : s.status === 'draft' ? '…' : '○'}</span><span>{s.title}</span>
                  </Link>
                ))}
              </nav>
              <div className="min-w-0">
                <h2 className="font-semibold">{cur.title}</h2>
                {cur.guide && <p className="mb-3 mt-1 text-sm muted">{cur.guide}</p>}
                <SectionForm key={cur.id} work={id} section={cur} statuses={SECTION_STATUS} canEdit={owner || cur.created_by === userId} />
                {cur.checklist?.length > 0 && (
                  <details className="mt-4 text-sm"><summary className="cursor-pointer font-medium">Cần kiểm trước khi xong ({cur.checklist.length})</summary>
                    <ul className="mt-2 space-y-1">{cur.checklist.map((c, i) => <li key={i}>{c.done ? '✓' : '○'} {c.text}</li>)}</ul>
                  </details>
                )}
              </div>
            </div>
          ) : <p className="text-sm muted">Công trình chưa có khung soạn.{atCw && ' Mở bản đầy đủ để tạo khung.'}</p>}
        </section>
        <section className="card h-fit">
          <h2 className="mb-3 font-semibold">Thông tin</h2>
          {owner ? <WorkForm work={work} statuses={STATUS} /> : (
            <div className="space-y-2 text-sm">
              <p className="muted">Bạn được mời cùng nghiên cứu. Chỉ chủ công trình sửa được thông tin này.</p>
              {work.deadline && <p>Hạn: {fmtDate(work.deadline)}</p>}
              {work.research_question && <p className="whitespace-pre-line">{work.research_question}</p>}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
