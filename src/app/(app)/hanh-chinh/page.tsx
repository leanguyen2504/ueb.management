import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/lib/session';
import { PageHead } from '@/components/PageHead';
import { createClient } from '@/lib/supabase/server';
import { ContractChecklist } from './ContractChecklist';
import { Flowchart, FormLinks } from './Flowchart';
import { Library, type LibRow } from './Library';
import { DanhBa, type StaffRow } from './DanhBa';
import { KEY_DEADLINES, PROCEDURES as CODE_PROCEDURES, SOURCES, type Procedure, type Source, type Step } from './quy-trinh';

type DbProcedure = { key: string; title: string; nhom: string; summary: string | null; deadline: string | null; steps: Step[] | null; rules: string[] | null; sources: Omit<Source, 'key'>[] | null };

export const metadata: Metadata = { title: 'Hành chính' };

export default async function HanhChinhPage({ searchParams }: { searchParams: Promise<{ quy_trinh?: string; xem?: string }> }) {
  await requireSession();
  const { quy_trinh, xem } = await searchParams;
  const key = quy_trinh === 'kien-tap' ? 'hoat-dong-co-kinh-phi' : quy_trinh; // link cũ
  const supabase = await createClient();

  // Quy trình nhân sự, đào tạo… tổng hợp từ văn bản nội bộ: lưu trong CSDL (bảng hc_procedures, chỉ người dùng đăng nhập đọc được), không để trong mã nguồn công khai.
  let PROCEDURES: Procedure[] = CODE_PROCEDURES;
  if (xem !== 'thu-vien' && xem !== 'danh-ba') {
    const { data } = await supabase.from('hc_procedures').select('key,title,nhom,summary,deadline,steps,rules,sources').order('sort');
    const fromDb: Procedure[] = ((data ?? []) as DbProcedure[])
      .filter((p) => !CODE_PROCEDURES.some((c) => c.key === p.key))
      .map((p) => ({
        key: p.key, title: p.title, group: p.nhom, summary: p.summary ?? '', deadline: p.deadline ?? undefined,
        steps: Array.isArray(p.steps) ? p.steps : [], rules: Array.isArray(p.rules) ? p.rules : [],
        srcList: (Array.isArray(p.sources) ? p.sources : []).map((s, i) => ({ ...s, key: `${p.key}-${i}` })),
      }));
    PROCEDURES = [...CODE_PROCEDURES, ...fromDb];
  }
  const cur = PROCEDURES.find((p) => p.key === key) ?? PROCEDURES[0];
  const groups = [...new Set(PROCEDURES.map((p) => p.group))];
  const sources = [...SOURCES.filter((s) => cur.sources?.includes(s.key)), ...(cur.srcList ?? [])];

  let libRows: LibRow[] = [];
  if (xem === 'thu-vien') {
    const { data } = await supabase.from('hc_library').select('id,kind,nhom,so,ngay,don_vi,tieu_de,ghi_chu,url,hieu_luc,che_do,nguon,sort').order('sort');
    libRows = (data ?? []) as LibRow[];
  }

  // Danh bạ cán bộ (bảng staff_directory).
  let staffRows: StaffRow[] = [];
  if (xem === 'danh-ba') {
    const { data } = await supabase.from('staff_directory').select('id,full_name,unit,work_status,staff_type,position,phone,email,source').order('unit').order('full_name').limit(2000);
    staffRows = (data ?? []) as StaffRow[];
  }

  return (
    <>
      <PageHead title="Hành chính" sub="Quy trình các thủ tục hành chính, tài chính, nhân sự của Trường (dự trù, tạm ứng, thanh toán, chấm công, nghỉ phép, công tác, đào tạo…): làm gì, ai làm, hạn bao lâu và dùng biểu mẫu nào." />

      <div className="mb-5 flex flex-wrap gap-1.5" aria-label="Phần của trang Hành chính">
        {[{ k: '', label: 'Quy trình thủ tục', href: '/hanh-chinh' }, { k: 'thu-vien', label: 'Văn bản, biểu mẫu, liên hệ', href: '/hanh-chinh?xem=thu-vien' }, { k: 'danh-ba', label: 'Danh bạ cán bộ', href: '/hanh-chinh?xem=danh-ba' }].map((t) => (
          <Link key={t.k} href={t.href} aria-current={(xem ?? '') === t.k ? 'page' : undefined}
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${(xem ?? '') === t.k ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 hover:border-brand-300 dark:border-slate-700'}`}>
            {t.label}
          </Link>
        ))}
      </div>

      {xem === 'danh-ba' ? <DanhBa rows={staffRows} /> : xem === 'thu-vien' ? <Library rows={libRows} /> : (<>
      <div className="mb-5 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
        {KEY_DEADLINES.map((d) => (
          <div key={d.label} className="card !py-3">
            <div className="text-xs muted">{d.label}</div>
            <div className="mt-0.5 font-semibold text-brand-600 dark:text-brand-300">{d.value}</div>
          </div>
        ))}
      </div>

      <div className="card mb-5 grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-3" aria-label="Chọn thủ tục">
        {groups.map((g) => (
          <div key={g}>
            <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide muted">{g}</div>
            <div className="flex flex-wrap gap-1.5">
              {PROCEDURES.filter((p) => p.group === g).map((p) => (
                <Link
                  key={p.key}
                  href={`/hanh-chinh?quy_trinh=${p.key}`}
                  aria-current={p.key === cur.key ? 'page' : undefined}
                  className={`rounded-full border px-3 py-1 text-sm transition ${p.key === cur.key ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 hover:border-brand-300 dark:border-slate-700'}`}
                >
                  {p.title}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>

      {cur.widget === 'contract' && <div className="mb-5"><ContractChecklist /></div>}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 [overflow-wrap:anywhere] lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className="card">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">
                {cur.title}
                {cur.draft && <span className="ml-2 rounded-full bg-gold-100 px-2 py-0.5 align-middle text-xs font-medium text-gold-600 dark:bg-gold-600/20 dark:text-gold-500">Đang bổ sung</span>}
              </h2>
              <p className="mt-1 text-sm muted">{cur.summary}</p>
            </div>
            {cur.deadline && <span className="chip shrink-0">{cur.deadline}</span>}
          </div>

          <Flowchart key={cur.key} steps={cur.steps} />
        </section>

        <aside className="space-y-5">
          {cur.rules && cur.rules.length > 0 && (
            <section className="card">
              <h3 className="mb-2 font-semibold">Lưu ý, quy định</h3>
              <ul className="list-disc space-y-1.5 pl-5 text-sm">
                {cur.rules.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </section>
          )}
          {cur.forms && cur.forms.length > 0 && (
            <section className="card">
              <h3 className="mb-2 font-semibold">Biểu mẫu</h3>
              <FormLinks forms={cur.forms} />
            </section>
          )}
          {cur.samples?.map((g) => (
            <section key={g.title} className="card">
              <h3 className="font-semibold">Bộ hồ sơ mẫu: {g.title}</h3>
              {g.note && <p className="mb-2 text-xs muted">{g.note}</p>}
              <ul className="space-y-1.5 text-sm">
                {g.items.map((f) => <li key={f.href}><a href={f.href} target="_blank" rel="noreferrer" className="link">{f.label} ↗</a></li>)}
              </ul>
            </section>
          ))}
          {sources.length > 0 && (
            <section className="card">
              <h3 className="mb-2 font-semibold">Văn bản căn cứ</h3>
              <ul className="space-y-2.5 text-sm">
                {sources.map((s) => (
                  <li key={s.key}>
                    {s.href ? <a href={s.href} target="_blank" rel="noreferrer" className="link font-medium">{s.so}</a> : <span className="font-medium">{s.so}</span>}
                    {s.date && <span className="muted"> ngày {s.date}</span>}
                    <div className="muted">{s.title}</div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
      </>)}
    </>
  );
}
