import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/lib/session';
import { errText, fmtDate, vnDay } from '@/lib/format';
import { cwLink } from '@/lib/common-workspace';
import { FORMATS, STATUS, WORK_COLUMNS, cw, formatOptions, myIds, stores, type Work } from '@/lib/research';
import { PageHead } from '@/components/PageHead';
import { AiThay } from '@/components/AiThay';
import { FormMessage } from '@/components/FormMessage';
import { NghienCuuTabs } from './tabs';
import { NewWorkForm } from './forms';

export const metadata: Metadata = { title: 'Công cụ nghiên cứu' };

// Đang làm trước, đã xong và tạm dừng sau.
const GROUPS = [
  { key: 'dang-lam', label: 'Đang làm', status: ['writing', 'revision', 'analysis', 'data', 'design'] },
  { key: 'da-nop', label: 'Đã nộp', status: ['submitted'] },
  { key: 'y-tuong', label: 'Ý tưởng', status: ['idea'] },
  { key: 'da-cong-bo', label: 'Đã công bố', status: ['accepted', 'published'] },
  { key: 'tam-dung', label: 'Tạm dừng', status: ['paused'] },
];

export default async function ResearchPage() {
  const { supabase, userId } = await requireSession();
  const places = await stores(supabase);
  const atCw = places[0].cw;
  const [works, secs, { data: venues }, mine] = await Promise.all([
    Promise.all(places.map(({ db }) => db.from('research_items').select(WORK_COLUMNS).order('updated_at', { ascending: false }).returns<Work[]>())),
    Promise.all(places.map(({ db }) => db.from('research_sections').select('research_id, status').limit(5000).returns<{ research_id: string; status: string }[]>())),
    cw(supabase).from('venues').select('name').eq('active', true).order('name').returns<{ name: string }[]>(),
    myIds(supabase, userId),
  ]);
  const prog = new Map<string, { all: number; done: number }>();
  for (const s of secs.flatMap((r) => r.data ?? [])) {
    const p = prog.get(s.research_id) ?? { all: 0, done: 0 };
    p.all++;
    if (s.status === 'done') p.done++;
    prog.set(s.research_id, p);
  }
  const today = vnDay();
  const list = works.flatMap((r) => r.data ?? []);
  const error = works.find((r) => r.error)?.error;
  return (
    <>
      <PageHead title="Công cụ nghiên cứu" sub={<span className="flex flex-wrap items-center gap-2"><AiThay rieng>{atCw ? 'Chỉ bạn và người bạn mời thấy' : undefined}</AiThay>{atCw ? 'Dữ liệu lưu ở Common Workspace, sửa ở đây là sửa thẳng bên đó.' : 'Đồng nghiệp và quản trị không xem được công trình của bạn.'}</span>}
        actions={atCw && <a href={cwLink('research')} target="_blank" rel="noopener noreferrer" className="btn-secondary">Bản đầy đủ ↗</a>} />
      <NghienCuuTabs current="cong-trinh" />
      {error && <FormMessage state={{ error: `Chưa tải được công trình: ${errText(error)}` }} />}
      <details className="card mb-5" open={!error && !list.length}>
        <summary className="cursor-pointer font-semibold">Thêm công trình</summary>
        <div className="mt-4"><NewWorkForm formats={formatOptions()} statuses={STATUS} venues={(venues ?? []).map((v) => v.name)} /></div>
      </details>
      <div className="space-y-6">
        {GROUPS.map((g) => ({ ...g, rows: list.filter((w) => g.status.includes(w.status)) })).filter((g) => g.rows.length).map((g) => (
          <section key={g.key}>
            <h2 className="mb-2 font-semibold">{g.label} <span className="font-normal muted">({g.rows.length})</span></h2>
            <ul className="grid gap-3 md:grid-cols-2">
              {g.rows.map((w) => {
                const p = prog.get(w.id);
                return (
                  <li key={w.id}>
                    <Link href={`/nghien-cuu/${w.id}`} className="card block h-full hover:border-brand-600">
                      <div className="flex flex-wrap gap-1.5"><span className="chip">{STATUS[w.status] ?? w.status}</span><span className="chip">{FORMATS[w.format]?.short ?? w.format}</span>{!mine.has(w.owner_id) && <span className="chip">Được mời</span>}</div>
                      <div className="mt-2 font-semibold">{w.title}</div>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs muted">
                        {w.target_venue && <span>Nơi nộp: {w.target_venue}</span>}
                        {p && <span>{p.done}/{p.all} mục xong</span>}
                        {w.deadline && <span className={w.deadline < today && !['accepted', 'published', 'paused'].includes(w.status) ? 'font-semibold text-orange-700 dark:text-orange-300' : ''}>Hạn {fmtDate(w.deadline)}</span>}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
