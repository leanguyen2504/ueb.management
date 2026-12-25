import type { Metadata } from 'next';
import { requireSession } from '@/lib/session';
import { PageHead } from '@/components/PageHead';
import { vnDayOf } from '@/components/calendar/time';
import { TKB_MAX, courseBase, defaultTerm, isTerm, termLabel, termOptions, type TkbRow } from '@/lib/tkb';
import { CoreTabs } from '../tabs';
import { TkbDraft } from './TkbDraft';

export const metadata: Metadata = { title: 'Xếp lịch nháp theo kỳ' };

// Thời khóa biểu nháp của một học kỳ: chỉ để xếp thử, bấm Xuất thì mới lên Lịch. Chỉ chủ xem được (bảng core_tkb).
export default async function CoreTkbPage({ searchParams }: { searchParams: Promise<{ ky?: string }> }) {
  const { supabase, userId } = await requireSession();
  const { ky } = await searchParams;
  const today = vnDayOf(new Date().toISOString());
  const term = isTerm(ky) ? ky : defaultTerm(today);
  const [rowsRes, { data: regs }, exported] = await Promise.all([
    supabase.from('core_tkb').select('id, title, course_code, class_code, lecturer, weekday, starts, ends, room, weeks, note, kind')
      .eq('user_id', userId).eq('term', term).order('weekday').order('starts').order('title').order('id').limit(TKB_MAX).returns<TkbRow[]>(),
    supabase.from('core_registrations').select('course_code, course_name, status').limit(2000).returns<{ course_code: string | null; course_name: string | null; status: string | null }[]>(),
    // Chưa chạy SQL 20261225100004 thì count là null.
    supabase.from('personal_items').select('id', { count: 'exact', head: true }).eq('owner_id', userId).eq('tkb_term', term),
  ]);
  const rows = (rowsRes.data ?? []).map((r) => ({ ...r, starts: r.starts?.slice(0, 5) ?? null, ends: r.ends?.slice(0, 5) ?? null }));
  const cores = new Map<string, string>();
  for (const r of regs ?? []) {
    const b = courseBase(r.course_code);
    if (b && !cores.has(b) && !['DELETED', 'REJECTED'].includes((r.status || '').toUpperCase())) cores.set(b, r.course_name ?? b);
  }
  return (
    <div>
      <CoreTabs current="tkb" />
      <PageHead title="Xếp lịch nháp theo kỳ" sub="Dán thời khóa biểu của kỳ vào đây, chọn lớp để trợ giảng, tham gia, giảng dạy hoặc thêm lịch khác, rồi xem có trùng giờ không. Bảng này chỉ là nháp. Khi đã chốt, bấm “Xuất lên Lịch” để các buổi thành lịch dự kiến phải làm. Chỉ bạn xem được." />
      {rowsRes.error
        ? <p className="card text-sm">Phần này đang chờ cập nhật cơ sở dữ liệu (SQL 20261225100003_core_tkb_nhap.sql).</p>
        : <TkbDraft key={term} term={term} terms={termOptions(today, [term]).map((t) => ({ value: t, label: termLabel(t) }))} rows={rows} exported={exported.count ?? 0} today={today}
            cores={[...cores].map(([code, name]) => ({ code, name })).sort((a, b) => a.code.localeCompare(b.code))} />}
    </div>
  );
}
