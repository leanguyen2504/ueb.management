import type { Metadata } from 'next';
import { requireSession } from '@/lib/session';
import { errText, fmtDate, vnDay } from '@/lib/format';
import { VENUE_KIND, cw } from '@/lib/research';
import { PageHead } from '@/components/PageHead';
import { FormMessage } from '@/components/FormMessage';
import { NghienCuuTabs } from '../tabs';

export const metadata: Metadata = { title: 'Nơi nhận bài' };

type Venue = {
  id: string; kind: string; name: string; short_name: string | null; publisher: string | null; issn: string | null; indexing: string[]; quartile: string | null; fields: string[];
  hdgsnn_points: string | null; apc: string | null; review_time: string | null; submission_deadline: string | null; url: string | null; verified_at: string;
};
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();

export default async function VenuesPage({ searchParams }: { searchParams: Promise<{ q?: string; loai?: string }> }) {
  const [{ supabase }, { q = '', loai = '' }] = await Promise.all([requireSession(), searchParams]);
  const { data, error } = await cw(supabase).from('venues')
    .select('id, kind, name, short_name, publisher, issn, indexing, quartile, fields, hdgsnn_points, apc, review_time, submission_deadline, url, verified_at')
    .eq('active', true).order('name').returns<Venue[]>();
  const all = data ?? [], today = vnDay(), needle = plain(q.trim());
  const rows = all.filter((v) => (!loai || v.kind === loai)
    && (!needle || plain([v.name, v.short_name, v.publisher, v.issn, ...v.indexing, v.quartile, ...v.fields].filter(Boolean).join(' ')).includes(needle)));
  return (
    <>
      <PageHead title="Nơi nhận bài" sub="Tạp chí và hội thảo trong danh mục chung với Common Workspace. Kiểm tra lại trên trang của tạp chí trước khi nộp." />
      <NghienCuuTabs current="noi-nhan-bai" />
      <form className="mb-4 flex flex-wrap gap-2">
        <input type="search" name="q" defaultValue={q} aria-label="Tìm nơi nhận bài" placeholder="Tên, lĩnh vực, Scopus, Q1…" className="input max-w-xs" />
        <select name="loai" defaultValue={loai} aria-label="Loại" className="input max-w-48"><option value="">Mọi loại</option>{Object.entries(VENUE_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn-secondary">Lọc</button>
        <span className="self-center text-xs muted">{rows.length}/{all.length} nơi</span>
      </form>
      {error && <FormMessage state={{ error: errText(error) }} />}
      <ul className="grid gap-3 md:grid-cols-2">
        {rows.map((v) => (
          <li key={v.id} className="card">
            <div className="flex flex-wrap gap-1.5">
              <span className="chip">{VENUE_KIND[v.kind] ?? v.kind}</span>
              {[v.quartile, ...v.indexing].filter(Boolean).map((x) => <span key={x} className="chip">{x}</span>)}
              {v.hdgsnn_points && <span className="chip">HĐGSNN: {v.hdgsnn_points} điểm</span>}
            </div>
            <div className="mt-2 font-semibold">{v.url && /^https?:\/\//i.test(v.url) ? <a href={v.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{v.name} ↗</a> : v.name}</div>
            <p className="text-sm muted">{[v.publisher, v.issn && `ISSN ${v.issn}`].filter(Boolean).join(' · ')}</p>
            <p className="mt-1.5 text-xs">{[v.submission_deadline && `Hạn nộp ${fmtDate(v.submission_deadline)}${v.submission_deadline < today ? ' (đã qua)' : ''}`, v.apc && `Phí: ${v.apc}`, v.review_time && `Xét: ${v.review_time}`].filter(Boolean).join(' · ')}</p>
            <p className="mt-1 text-xs muted">{v.fields.join(', ')}{v.fields.length ? ' · ' : ''}Kiểm tra {fmtDate(v.verified_at)}</p>
          </li>
        ))}
      </ul>
      {!error && !rows.length && <p className="card text-sm muted">Không có nơi phù hợp.</p>}
    </>
  );
}
