import type { Metadata } from 'next';
import { serverEnv } from '@/lib/env';
import { requireSession } from '@/lib/session';
import { PageHead, SectionTabs } from '@/components/PageHead';
import { addDays, dayStartIso, vnDay } from '@/lib/format';
import { isWeek, viTriOf, weekOf, type Cham, type Diem, type DuLieu, type Khung, type MaJira, type Ngay } from '@/lib/chi-so';
import { RoadmapView, WeekView, type Issue } from './view';
import type { TienDo } from './forms';

export const metadata: Metadata = { title: 'Bộ chỉ số giảng viên' };

const MAX_WEEKS = 12;
type Row = Omit<Issue, 'url' | 'ai'> & { ai: string | null; is_assignee: boolean; is_reporter: boolean };

// Tự theo dõi theo bộ chỉ số đánh giá hằng tuần. Chỉ chủ xem được. Nội dung khung nằm ở bảng gv_khung.
export default async function ChiSoPage({ searchParams }: { searchParams: Promise<{ tuan?: string; xem?: string }> }) {
  const sp = await searchParams;
  const { supabase, userId } = await requireSession();
  const { data: khung, error } = await supabase.from('gv_khung').select('key, kind, nhom, code, title, weights, method, source, auto_rule, meta, sort').order('sort').returns<Khung[]>();
  const info = khung?.find((k) => k.kind === 'khung');
  if (error || !info) return <><PageHead title="Bộ chỉ số giảng viên" /><p className="card text-sm">Chưa có nội dung bộ chỉ số trong cơ sở dữ liệu.</p></>;

  const roadmap = sp.xem === 'lo-trinh';
  const tabs = (
    <SectionTabs current={roadmap ? 'lo-trinh' : 'tuan'} tabs={[
      { key: 'tuan', href: '/chi-so', label: 'Điểm theo tuần' },
      { key: 'lo-trinh', href: '/chi-so?xem=lo-trinh', label: 'Lộ trình lên giảng viên' },
    ]} />
  );
  const head = (
    <>
      {tabs}
      <PageHead title="Bộ chỉ số giảng viên" sub={`${info.source ?? ''} Chỉ bạn xem được.`} />
      {info.method && <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">{info.method}</p>}
    </>
  );
  const today = vnDay();
  const { data: viTri } = await supabase.from('gv_vi_tri').select('tu_ngay, vi_tri').eq('user_id', userId).returns<DuLieu['viTri']>();

  if (roadmap) {
    const { data: tienDo } = await supabase.from('gv_tien_do').select('muc, trang_thai, muc_do, han, minh_chung, ghi_chu').eq('user_id', userId).returns<TienDo[]>();
    return <div>{head}<RoadmapView khung={khung!} tienDo={tienDo ?? []} viTri={viTriOf(viTri ?? [], weekOf(today))} /></div>;
  }

  const thisWeek = weekOf(today);
  const first = isWeek(info.meta.tuan_dau) ? info.meta.tuan_dau : thisWeek;
  const weeks: string[] = [];
  for (let w = thisWeek; w >= first && weeks.length < MAX_WEEKS; w = addDays(w, -7)) weeks.push(w);
  if (!weeks.length) weeks.push(thisWeek);
  const week = isWeek(sp.tuan) && weeks.includes(sp.tuan) ? sp.tuan : thisWeek;
  const from = weeks[weeks.length - 1];
  const to = addDays(thisWeek, 7);

  const [ngay, diem, ma, viec, log, cham, sync] = await Promise.all([
    supabase.from('gv_ngay').select('ngay, yeu_cau, da_bao_cao, ghi_chu').eq('user_id', userId).gte('ngay', from).lt('ngay', to).returns<Ngay[]>(),
    supabase.from('gv_diem').select('tuan, chi_so, khong_ap_dung, diem, nguoi_xac_nhan, minh_chung, ghi_chu').eq('user_id', userId).gte('tuan', from).returns<Diem[]>(),
    supabase.from('gv_ma_jira').select('issue_key, nhom, chat_luong, nguoi_nghiem_thu, ghi_chu').eq('user_id', userId).limit(5000).returns<MaJira[]>(),
    supabase.from('jira_issues').select('issue_key, summary, status_category, due_date, resolved_at, original_estimate, is_assignee, is_reporter, ai:custom->>AI_Đánh giá sản phẩm')
      .eq('user_id', userId).or(`due_date.gte.${from},resolved_at.gte.${dayStartIso(from)},status_category.neq.done`).limit(3000).returns<Row[]>(),
    supabase.from('jira_worklogs').select('issue_key, started_at, seconds').eq('user_id', userId).gte('started_at', dayStartIso(from)).lt('started_at', dayStartIso(to)).limit(10000)
      .returns<{ issue_key: string; started_at: string; seconds: number }[]>(),
    supabase.from('attendance_punches').select('day, in_am, out_am, in_pm, out_pm, excuse_am, excuse_pm').eq('user_id', userId).gte('day', from).lt('day', to).returns<Cham[]>(),
    supabase.from('attendance_punch_sync').select('range_to').eq('user_id', userId).maybeSingle<{ range_to: string }>(),
  ]);
  const failed = [ngay, diem, ma, viec, log, cham].find((r) => r.error);
  if (failed) return <div>{head}<p role="alert" className="card text-sm">Không đọc được dữ liệu: {failed.error!.message}</p></div>;

  const d: DuLieu = {
    khung: khung!, viTri: viTri ?? [], ngay: ngay.data ?? [], diem: diem.data ?? [], ma: ma.data ?? [], viec: viec.data ?? [],
    gioLog: log.data ?? [], cham: cham.data ?? [], chamDen: sync.data?.range_to ?? null, today,
  };
  const jira = serverEnv.jiraBaseUrl();
  const end = addDays(week, 6);
  const inWeek = (x: string | null) => !!x && x >= week && x <= end;
  const worked = new Set(d.gioLog.length ? log.data!.filter((w) => inWeek(vnDay(w.started_at))).map((w) => w.issue_key) : []);
  const linked = new Set(d.ma.map((m) => m.issue_key));
  const issues: Issue[] = (viec.data ?? [])
    .filter((i) => worked.has(i.issue_key) || ((linked.has(i.issue_key) || i.is_assignee || i.is_reporter) && (inWeek(i.due_date) || inWeek(i.resolved_at && vnDay(i.resolved_at)))))
    .sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999') || a.issue_key.localeCompare(b.issue_key))
    .map((i) => ({ ...i, url: jira ? `${jira}/browse/${encodeURIComponent(i.issue_key)}` : null }));
  return <div>{head}<WeekView d={d} week={week} weeks={weeks} issues={issues} /></div>;
}
