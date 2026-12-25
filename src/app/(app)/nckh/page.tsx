import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/lib/session';
import { errText, fmtDateTime } from '@/lib/format';
import { PageHead, SectionTabs } from '@/components/PageHead';
import { PROGRESS_COLUMNS, ProgressSummary, progressCells } from '@/components/NckhProgress';
import { FormMessage } from '@/components/FormMessage';
import { DataTable } from '@/components/table/DataTable';
import type { Column, Row } from '@/components/table/types';
import { NCKH_ORIGIN, khoaColumn, numberOf, progressOf } from '@/lib/nckh/parse';

export const metadata: Metadata = { title: 'Cổng NCKH' };

type PageRow = { page: string; title: string; columns: string[]; row_count: number; synced_at: string; by: { full_name: string | null } | null };
type Item = { row_key: string; khoa: string | null; link: string | null; cells: Record<string, string>; first_seen_at: string; seen_at: string };
const NONE = 'Chưa rõ khoa';
const CHUNK = 1000;
const MAX = 20000;

// Dữ liệu tổng của Cổng NCKH theo từng khoa, dùng chung cả website. Ai bấm nút đồng bộ trên Cổng thì cập nhật cho mọi người.
export default async function NckhPage({ searchParams }: { searchParams: Promise<{ trang?: string; khoa?: string }> }) {
  const { supabase } = await requireSession();
  const sp = await searchParams;
  const { data: pages, error } = await supabase.from('nckh_pages')
    .select('page, title, columns, row_count, synced_at, by:profiles(full_name)').order('page').returns<PageRow[]>();
  const cur = pages?.find((p) => p.page === sp.trang) ?? pages?.[0];
  const items: Item[] = [];
  let loadError: string | null = null;
  if (cur) {
    for (let from = 0; from < MAX; from += CHUNK) {
      const res = await supabase.from('nckh_rows').select('row_key, khoa, link, cells, first_seen_at, seen_at')
        .eq('page', cur.page).order('row_key').range(from, from + CHUNK - 1).returns<Item[]>();
      if (res.error) { loadError = errText(res.error); break; }
      items.push(...(res.data ?? []));
      if ((res.data ?? []).length < CHUNK) break;
    }
  }
  const latest = (r: Item) => !!cur && r.seen_at >= cur.synced_at;
  const byKhoa = new Map<string, { all: number; old: number }>();
  for (const r of items) {
    const k = r.khoa || NONE;
    const c = byKhoa.get(k) ?? { all: 0, old: 0 };
    c.all++;
    if (!latest(r)) c.old++;
    byKhoa.set(k, c);
  }
  const khoas = [...byKhoa].sort(([a], [b]) => (a === NONE ? 1 : b === NONE ? -1 : a.localeCompare(b, 'vi')));
  const khoa = sp.khoa && byKhoa.has(sp.khoa) ? sp.khoa : null;
  const href = (k: string | null) => `/nckh?${new URLSearchParams({ trang: cur?.page ?? '', ...(k ? { khoa: k } : {}) })}`;

  // Bảng tổng hợp theo khoa (mỗi khoa một dòng): tên khoa dẫn sang danh sách giảng viên của khoa đó.
  const summary = khoas.length > 1 && khoas.every(([, c]) => c.all === 1);
  const people = pages?.find((p) => p.page !== cur?.page && p.columns.includes('Giảng viên'));
  const view = items.filter((r) => !khoa || (r.khoa || NONE) === khoa);

  const names = cur?.columns ?? [];
  const progCol = names.find((n) => items.some((r) => progressOf(r.cells[n])));
  const isNum = (n: string) => items.some((r) => numberOf(r.cells[n]) !== null) && items.every((r) => !r.cells[n] || r.cells[n] === '—' || numberOf(r.cells[n]) !== null);
  const khoaCol = khoaColumn(names);
  const shown = names.filter((n) => n !== khoaCol && n !== progCol);
  const columns: Column[] = [
    { key: 'khoa', label: 'Khoa', type: 'enum', width: 150 },
    ...shown.map((n, i): Column => (isNum(n)
      ? { key: `c${i}`, label: n, type: 'number', align: 'right', nowrap: true, hidden: i > 7 }
      : { key: `c${i}`, label: n, width: i === 0 ? 200 : 120, maxWidth: 360, hidden: i > 7 })),
    ...(progCol ? PROGRESS_COLUMNS : []),
    { key: 'state', label: 'Lần mới nhất', type: 'enum', nowrap: true },
    { key: 'first', label: 'Lần đầu thấy', type: 'date', nowrap: true, hidden: true },
  ];
  const rows: Row[] = view.map((r) => ({
    id: r.row_key,
    cells: {
      khoa: summary && people && r.khoa && !/^toàn/i.test(r.khoa)
        ? { v: r.khoa, href: `/nckh?${new URLSearchParams({ trang: people.page, khoa: r.khoa })}` } : r.khoa || NONE,
      ...(progCol ? progressCells(progressOf(r.cells[progCol])) : {}),
      ...Object.fromEntries(shown.map((n, i) => [`c${i}`, i === 0 && r.link ? { v: r.cells[n] || 'Mở', href: r.link, ext: true } : isNum(n) ? { v: numberOf(r.cells[n]), t: r.cells[n] || '' } : r.cells[n] || null])),
      state: latest(r) ? { v: 'Có', tone: 'ok' as const } : { v: 'Không thấy', tone: 'muted' as const, title: `Thấy lần cuối ${fmtDateTime(r.seen_at)}` },
      first: r.first_seen_at.slice(0, 10),
    },
  }));

  return (
    <div>
      <PageHead title="Cổng NCKH"
        sub={cur
          ? `Cập nhật lúc ${fmtDateTime(cur.synced_at)}${cur.by?.full_name ? ` bởi ${cur.by.full_name}` : ''}, đọc được ${cur.row_count} dòng. Dữ liệu dùng chung cho cả website.`
          : 'Chưa có dữ liệu. Mở Cổng NCKH, đăng nhập, rồi bấm nút “Đồng bộ Jira → UEB” trên thanh dấu trang.'}
        actions={<a className="btn" href={`${NCKH_ORIGIN}${cur ? cur.page.split('#')[0] : '/chua-xac-dinh'}`} target="_blank" rel="noopener noreferrer">Mở Cổng NCKH ↗</a>} />

      {error && <FormMessage state={{ error: /nckh_pages|schema cache/i.test(error.message) ? 'Chưa bật mục Cổng NCKH: quản trị cần chạy SQL 20261225000001_cong_nckh.sql.' : errText(error) }} />}
      {loadError && <FormMessage state={{ error: loadError }} />}
      {cur && pages && pages.length > 1 && (
        <SectionTabs current={cur.page} tabs={pages.map((p) => ({ key: p.page, href: `/nckh?trang=${encodeURIComponent(p.page)}`, label: p.title }))} />
      )}
      {cur && (
        <>
          {!summary && <nav className="mb-4 flex flex-wrap gap-2 text-sm" aria-label="Lọc theo khoa">
            <Link href={href(null)} aria-current={khoa ? undefined : 'true'} className={`chip ${khoa ? '' : 'font-semibold ring-1 ring-brand-600'}`}>Tất cả {items.length}</Link>
            {khoas.map(([k, c]) => (
              <Link key={k} href={href(k)} aria-current={k === khoa ? 'true' : undefined} title={c.old ? `${c.old} dòng không thấy ở lần cập nhật mới nhất` : undefined}
                className={`chip ${k === khoa ? 'font-semibold ring-1 ring-brand-600' : ''}`}>{k} {c.all}</Link>
            ))}
          </nav>}
          {progCol && (
            <ProgressSummary label={khoa} list={view.map((r) => progressOf(r.cells[progCol]))} />
          )}
          <DataTable key={`${cur.page}|${khoa ?? ''}`} id={`nckh:${cur.page}`} columns={columns} rows={rows} exportName="cong-nckh" empty="Chưa có dòng nào." />
        </>
      )}

      <details className="mt-6 text-sm muted" open={!cur}>
        <summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-300">Cách cập nhật</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Mở Cổng NCKH, đăng nhập, bấm nút “Đồng bộ Jira → UEB”, chờ đọc xong rồi bấm “Gửi về web UEB”. Nút tạo ở <Link className="underline" href="/jira">Jira của tôi</Link>; nút đang có dùng được luôn.</li>
          <li>Mỗi lần bấm, nút đọc hai bảng tiến độ ở trang chủ, trang “Chưa xác định hồ sơ” và trang đang mở (cả các trang số tiếp theo). Phần tài liệu riêng của người bấm ở trang chủ không được lấy.</li>
          <li>Ai bấm cũng cập nhật cho cả website. Người bấm thấy ít dữ liệu hơn thì dòng cũ vẫn giữ, cột “Lần mới nhất” ghi “Không thấy”: có thể đã xử lý xong, hoặc người bấm không được xem.</li>
          <li>Mở nhóm của khoa hoặc bộ môn trong Nhóm và Dự án, thẻ NCKH, để xem riêng từng đơn vị. Cổng chỉ ghi khoa, nên trưởng nhóm gán giảng viên vào bộ môn ở đó một lần.</li>
          <li>Không lưu các cột email, điện thoại, ngày sinh, căn cước, địa chỉ, tài khoản. Web không ghi gì lên Cổng NCKH.</li>
        </ul>
      </details>
    </div>
  );
}
