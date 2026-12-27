import Link from 'next/link';
import { addDays, fmtDate, fmtDateTime, vnDay, weekdayShort } from '@/lib/format';
import { parseDay } from '@/lib/attendance';
import { fmtHours, type Worklog } from '@/lib/jira/report';
import { COMMENT_EVERY_DAYS, dailyDraft, dayHours, findReportIssue, loggedOn, suggestHours, type Risk } from '@/lib/jira/daily';
import type { JiraIssueRow } from '@/lib/jira/types';
import { DailyForm } from './DailyForm';

const DAYS_SHOWN = 14;

export function DailyTab({ ngay, issues, worklogs, risks, field, me, syncedAt, today, browse }: {
  ngay?: string; issues: JiraIssueRow[]; worklogs: Worklog[]; risks: Risk[]; field: string | null;
  me: { username: string | null; displayName: string | null }; syncedAt: string; today: string; browse: (k: string) => string | null;
}) {
  const from = addDays(today, 1 - DAYS_SHOWN);
  const days = dayHours(issues, worklogs, me, from, today);
  const picked = parseDay(ngay);
  const cur = days.find((d) => d.day === picked) ?? days[days.length - 1];
  const day = cur.day;
  const logged = loggedOn(day, issues, worklogs, me.displayName);
  const gap = Math.max(0, Math.round((cur.target - cur.hours) * 100) / 100);
  const suggestions = suggestHours(day, gap, issues, field, me.displayName);
  const report = findReportIssue(issues);
  const lackDays = days.filter((d) => d.day < today && d.hours < d.target);
  const stale = vnDay(syncedAt) < today || vnDay(syncedAt) < day;

  return (
    <div className="space-y-4">
      {stale && (
        <p role="status" className="rounded-xl bg-orange-50 px-4 py-2.5 text-sm text-orange-800 dark:bg-orange-950 dark:text-orange-300">
          Số liệu lấy lúc {fmtDateTime(syncedAt)}, giờ log sau đó chưa có ở đây. <Link href="/jira?muc=ket-noi" className="font-semibold underline">Cập nhật dữ liệu</Link> trước khi chép báo cáo.
        </p>
      )}

      <section className="card">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold">Giờ log {DAYS_SHOWN} ngày gần nhất</h2>
          <p className="text-xs muted">{lackDays.length ? `${lackDays.length} ngày làm việc chưa đủ giờ` : 'Các ngày trước đều đủ giờ'}</p>
        </div>
        <nav className="mt-3 grid grid-cols-7 gap-1.5 xl:grid-cols-[repeat(14,minmax(0,1fr))]" aria-label="Chọn ngày báo cáo">
          {days.map((d) => {
            const lack = d.hours < d.target;
            const over = d.hours > 8;
            const note = over ? 'vượt 8 giờ' : d.target === 0 ? (d.leave ? 'nghỉ phép' : 'cuối tuần') : lack ? `thiếu ${fmtHours(Math.round((d.target - d.hours) * 100) / 100)} giờ` : 'đủ giờ';
            return (
              <Link key={d.day} href={`/jira?muc=bao-cao-ngay&ngay=${d.day}`} scroll={false} aria-current={d.day === day ? 'date' : undefined}
                title={`${fmtDate(d.day)}: ${fmtHours(d.hours)} giờ, ${note}`} aria-label={`${weekdayShort(d.day)} ${fmtDate(d.day)}: ${fmtHours(d.hours)} giờ, ${note}`}
                className={`min-w-0 rounded-xl border px-0.5 py-2 text-center ${d.day === day ? 'border-brand-600 bg-brand-50 dark:border-brand-300 dark:bg-brand-900/30' : 'border-slate-200 hover:border-brand-600 dark:border-slate-800 dark:hover:border-brand-300'}`}>
                <span className="block text-[11px] muted">{weekdayShort(d.day)} {d.day.slice(8)}/{d.day.slice(5, 7)}</span>
                <span className={`block text-xs font-semibold tabular-nums sm:text-sm ${over || (lack && d.day < today) ? 'text-orange-700 dark:text-orange-300' : d.target === 0 && !d.hours ? 'muted' : ''}`}>{d.target === 0 && !d.hours ? '–' : `${fmtHours(d.hours)}h`}</span>
              </Link>
            );
          })}
        </nav>
      </section>

      <section className="card">
        <h2 className="font-semibold">{weekdayShort(day)} {fmtDate(day)}: đã log {fmtHours(cur.hours)}{cur.target > 0 && `/${fmtHours(cur.target)}`} giờ</h2>
        <p className="mt-0.5 text-xs muted">
          {cur.target === 0 ? (cur.leave ? 'Ngày nghỉ phép, không tính chỉ tiêu.' : 'Cuối tuần, không tính chỉ tiêu.') : gap ? `Còn thiếu ${fmtHours(gap)} giờ.` : 'Đã đủ giờ.'}
          {report && ` Bình luận gần nhất của bạn trên ${report.issue_key}: ${report.my_last_comment_at ? fmtDate(vnDay(report.my_last_comment_at)) : 'chưa có'}.`}
        </p>
        {logged.length > 0 ? (
          <div className="mt-3 overflow-x-auto">
            <table className="table">
              <thead><tr><th>Mã</th><th>Công việc</th><th className="text-right">Đã log</th></tr></thead>
              <tbody>
                {logged.map((l) => (
                  <tr key={l.key}><td className="whitespace-nowrap"><Key k={l.key} href={browse(l.key)} /></td><td className="min-w-32">{l.title}</td><td className="whitespace-nowrap text-right tabular-nums">{fmtHours(l.hours)} giờ</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="mt-3 text-sm muted">Chưa có giờ log nào trong ngày này.</p>}
      </section>

      <DailyForm key={`${day}:${cur.hours}`} draft={dailyDraft(day, issues, logged, me.displayName)} items={suggestions.map((s) => ({ ...s, href: browse(s.key) }))}
        logged={cur.hours} target={cur.target} reportKey={report?.issue_key ?? null} reportHref={report ? browse(report.issue_key) : null} />

      <section id="nguy-co" className="card scroll-mt-20">
        <h2 className="font-semibold">Mã có khả năng không đạt<span className="ml-2 text-sm font-normal muted">{risks.length}</span></h2>
        <p className="mt-0.5 text-xs muted">Tính tại hôm nay theo hạn, minh chứng, lần bị trả lại, giờ còn lại và {COMMENT_EVERY_DAYS} ngày chưa bình luận. Đây là cảnh báo sớm, không phải kết quả đánh giá.</p>
        {risks.length === 0 ? <p className="mt-3 text-sm muted">Chưa thấy mã nào có dấu hiệu.</p> : (
          <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {risks.map(({ issue: i, level, reasons }) => (
              <li key={i.issue_key} className="py-2.5 text-sm">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className={`chip ${level === 'cao' ? '!bg-red-100 !text-red-800 dark:!bg-red-950 dark:!text-red-200' : '!bg-gold-100 !text-gold-600 dark:!bg-gold-600/20 dark:!text-gold-500'}`}>{level === 'cao' ? 'Nguy cơ cao' : 'Cần chú ý'}</span>
                  <Key k={i.issue_key} href={browse(i.issue_key)} />
                  {i.due_date && <span className="text-xs tabular-nums muted">Hạn {fmtDate(i.due_date)}</span>}
                </div>
                <p className="mt-1 font-medium">{i.summary}</p>
                <p className="text-xs muted">{reasons.join(' · ')}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Key({ k, href }: { k: string; href: string | null }) {
  return href ? <a className="link whitespace-nowrap" href={href} target="_blank" rel="noreferrer">{k}</a> : <span className="font-medium">{k}</span>;
}
