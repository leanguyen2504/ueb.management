// Báo cáo ngày: giờ đã log theo từng mã, phần còn thiếu so với 8 giờ, gợi ý chia giờ, mã có nguy cơ không đạt
// và bản nháp báo cáo (hàm thuần, không gọi mạng). Web chỉ gợi ý; giờ ghi lên Jira là giờ làm thật do chính người dùng nhập.
import { buildDays, isLeaveIssue, isOvertimeIssue, jiraRequests } from '@/lib/attendance';
import { addDays, fmtDate, vnDay } from '@/lib/format';
import { daysBetween, fmtHours, hours, isJiraBot, isMine, numberOf, type Worklog } from './report';
import type { JiraIssueRow } from './types';

// Mã đang mở phải có bình luận của mình ít nhất một lần trong chừng này ngày.
export const COMMENT_EVERY_DAYS = 5;
const WORKDAY_HOURS = 8;

const nfc = (s: string | null | undefined) => (s ?? '').normalize('NFC');
const isRequest = (i: JiraIssueRow) => isLeaveIssue(i) || isOvertimeIssue(i);
const isOpen = (i: JiraIssueRow) => i.status_category !== 'done' && !i.resolved_at;
const isWeekend = (day: string) => [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());
const round2 = (n: number) => Math.round(n * 100) / 100;

// Mã dùng để báo cáo hằng ngày ("Báo cáo công việc hàng ngày theo Đề án…"): không log giờ, không xét nguy cơ.
export const isReportIssue = (i: JiraIssueRow) => /báo cáo (công việc )?(hằng|hàng) ngày/i.test(nfc(i.summary));
export const findReportIssue = (issues: JiraIssueRow[]) => issues.find((i) => isOpen(i) && isReportIssue(i) && (isMine(i) || i.is_reporter)) ?? null;

// Tên việc gọn: bỏ tiền tố đơn vị, họ tên và ngày ở cuối.
export function shortTitle(summary: string, displayName: string | null) {
  let s = nfc(summary).trim().replace(/^[A-Z]{2,8}_/, '');
  const name = nfc(displayName).trim();
  if (name && s.toLowerCase().startsWith(name.toLowerCase())) s = s.slice(name.length).replace(/^[\s_\-–:]+/, '');
  return s.replace(/\s+ngày\s+\d{1,2}\/\d{1,2}\/\d{4}\s*$/i, '').trim() || summary;
}

export function nextWorkday(day: string) {
  let d = addDays(day, 1);
  while (isWeekend(d)) d = addDays(d, 1);
  return d;
}

// Giờ ước tính còn lại: theo Jira; mã chưa đặt ước tính thì lấy giờ định mức của sản phẩm trừ giờ mình đã log.
export function remainingHours(i: JiraIssueRow, field: string | null): number | null {
  if (i.remaining_estimate != null) return hours(Math.max(0, i.remaining_estimate));
  const norm = field ? numberOf(i.custom?.[field]) : null;
  return norm == null ? null : round2(Math.max(0, norm - i.my_seconds / 3600));
}

export type DayHours = { day: string; hours: number; target: number; leave: boolean };

// Giờ log từng ngày. Ngày nghỉ phép (đơn trên Jira) giảm chỉ tiêu; cuối tuần chỉ tiêu 0.
export function dayHours(issues: JiraIssueRow[], worklogs: Worklog[], me: { username: string | null; displayName: string | null }, from: string, today: string): DayHours[] {
  return buildDays({
    from, to: addDays(today, 1), today, checkins: [], items: [], requests: jiraRequests(issues, me), worklogs, issues, convertedField: null,
  }).map((d) => ({ day: d.day, hours: d.worklogHours, target: d.target, leave: d.leaveFraction > 0 }));
}

export type LoggedLine = { key: string; title: string; hours: number; notes: string[]; files: number };

// Ghi chú worklog tự sinh hoặc không có nội dung thì không đưa vào báo cáo.
const EMPTY_NOTE = /^(ok|log\s.*định mức.*)$/is;

export function loggedOn(day: string, issues: JiraIssueRow[], worklogs: Worklog[], displayName: string | null): LoggedLine[] {
  const byKey = new Map(issues.map((i) => [i.issue_key, i]));
  const map = new Map<string, { sec: number; notes: string[] }>();
  for (const w of worklogs) {
    if (vnDay(w.started_at) !== day) continue;
    const r = map.get(w.issue_key) ?? { sec: 0, notes: [] };
    r.sec += w.seconds;
    const note = nfc(w.comment).trim();
    if (note && !EMPTY_NOTE.test(note) && !r.notes.includes(note)) r.notes.push(note);
    map.set(w.issue_key, r);
  }
  return [...map].map(([key, r]) => {
    const i = byKey.get(key);
    return { key, title: i ? shortTitle(i.summary, displayName) : key, hours: hours(r.sec), notes: r.notes, files: i?.my_attachment_count ?? 0 };
  }).sort((a, b) => b.hours - a.hours);
}

export type Suggestion = { key: string; title: string; hours: number; remaining: number | null; due: string | null; commented: boolean };

const commentedOn = (i: JiraIssueRow, day: string) => Boolean(i.my_last_comment_at) && vnDay(i.my_last_comment_at!) === day;

// Mã có thể đã làm trong ngày: đang mở, đã bắt đầu. Mã có bình luận của mình trong ngày lên trước, rồi theo hạn.
function candidates(day: string, issues: JiraIssueRow[]) {
  return issues
    .filter((i) => isMine(i) && isOpen(i) && !isRequest(i) && !isReportIssue(i) && (!i.start_date || i.start_date.slice(0, 10) <= day))
    .sort((a, b) => Number(commentedOn(b, day)) - Number(commentedOn(a, day)) || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'));
}

// Chia phần giờ còn thiếu cho các mã, không vượt giờ ước tính còn lại của mã. Không đủ thì để thiếu, không ép cho tròn 8 giờ.
export function suggestHours(day: string, gap: number, issues: JiraIssueRow[], field: string | null, displayName: string | null): Suggestion[] {
  let left = Math.max(0, gap);
  return candidates(day, issues).map((i) => {
    const remaining = remainingHours(i, field);
    const h = round2(Math.min(left, remaining ?? 0));
    left = round2(left - h);
    return { key: i.issue_key, title: shortTitle(i.summary, displayName), hours: h, remaining, due: i.due_date, commented: commentedOn(i, day) };
  });
}

export type Risk = { issue: JiraIssueRow; level: 'cao' | 'vua'; reasons: string[] };

function workdaysUntil(today: string, due: string) {
  let n = 0;
  for (let d = today; d <= due && n < 400; d = addDays(d, 1)) if (!isWeekend(d)) n += 1;
  return n;
}

// Bot rà soát của trường kết luận chưa đạt ở comment mới nhất (bỏ dòng chú thích quy ước).
function botFailed(i: JiraIssueRow) {
  const c = i.last_comment;
  if (!c || !isJiraBot(c.author)) return false;
  return /(không|chưa)\s+đạt|đạt\s+một\s+phần/iu.test(nfc(c.body).replace(/\(\s*quy ước:[^\n]*/giu, ' '));
}

// Mã đang mở có khả năng không đạt. "cao": đã trễ, đã bị trả lại hoặc trừ điểm, hoặc sát hạn mà còn thiếu minh chứng.
export function riskList(issues: JiraIssueRow[], today: string, field: string | null, username: string | null): Risk[] {
  const out: Risk[] = [];
  for (const i of issues) {
    if (!isMine(i) || !isOpen(i) || isRequest(i) || isReportIssue(i)) continue;
    const high: string[] = [];
    const mid: string[] = [];
    const left = i.due_date ? daysBetween(today, i.due_date) : null;
    if (left != null && left < 0) high.push(`Quá hạn ${-left} ngày`);
    if (botFailed(i)) high.push('Bot rà soát kết luận chưa đạt');
    if (i.reopen_count > 0) high.push(`Bị trả lại ${i.reopen_count} lần`);
    const u = (username ?? '').toLowerCase();
    const minus = u ? Object.entries(i.custom ?? {}).filter(([k, v]) => /^trừ 0[.,]5/i.test(nfc(k)) && String(v).toLowerCase().split(/[\s,;]+/).includes(u)).length : 0;
    if (minus) high.push(`Có tên bạn ở mục "Trừ 0.5" (${minus} lần)`);

    const missing = [!i.my_last_comment_at && 'comment', i.my_attachment_count === 0 && 'file sản phẩm'].filter(Boolean).join(' và ');
    const near = left != null && left >= 0 && left <= 3;
    if (near) (missing ? high : mid).push(left === 0 ? 'Đến hạn hôm nay' : `Còn ${left} ngày đến hạn`);
    if (missing) (near ? high : mid).push(`Chưa có ${missing}`);

    const need = remainingHours(i, field);
    if (left != null && left >= 0 && need) {
      const room = workdaysUntil(today, i.due_date!) * WORKDAY_HOURS;
      if (need > room) high.push(`Còn ${fmtHours(need)} giờ, chỉ còn ${fmtHours(room)} giờ làm việc đến hạn`);
    }
    const since = i.my_last_comment_at ?? i.created_at_jira;
    const quiet = since ? daysBetween(vnDay(since), today) : 0;
    if (quiet >= COMMENT_EVERY_DAYS) mid.push(`${quiet} ngày chưa bình luận tiến độ`);

    if (high.length || mid.length) out.push({ issue: i, level: high.length ? 'cao' : 'vua', reasons: [...high, ...mid] });
  }
  return out.sort((a, b) => Number(b.level === 'cao') - Number(a.level === 'cao') || (a.issue.due_date ?? '9999').localeCompare(b.issue.due_date ?? '9999'));
}

export type DailyDraft = {
  day: string;
  next: string;
  logged: LoggedLine[];
  /** Mã có bình luận của mình trong ngày nhưng chưa log giờ. */
  touched: { key: string; title: string }[];
  plan: { key: string; title: string; due: string | null }[];
};

export function dailyDraft(day: string, issues: JiraIssueRow[], logged: LoggedLine[], displayName: string | null): DailyDraft {
  const has = new Set(logged.map((l) => l.key));
  const next = nextWorkday(day);
  const line = (i: JiraIssueRow) => ({ key: i.issue_key, title: shortTitle(i.summary, displayName) });
  return {
    day, next, logged,
    touched: issues.filter((i) => commentedOn(i, day) && !has.has(i.issue_key) && !isReportIssue(i) && !isRequest(i)).map(line),
    plan: candidates(next, issues).sort((a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999')).slice(0, 5).map((i) => ({ ...line(i), due: i.due_date })),
  };
}

// Nội dung comment Jira (wiki markup). Mã viết trơn để Jira tự thành link. "extra" là giờ người dùng vừa nhập, chưa log trên Jira.
export function reportText(d: DailyDraft, extra: { key: string; title: string; hours: number }[], recipient: string) {
  const more = new Map(extra.filter((e) => e.hours > 0).map((e) => [e.key, e]));
  const who = recipient.trim().replace(/^\[~|\]$/g, '');
  const lines = d.logged.map((l) => {
    const e = more.get(l.key);
    more.delete(l.key);
    const info = [l.files ? `minh chứng: ${l.files} tệp trên mã` : '', `thực hiện ${fmtHours(round2(l.hours + (e?.hours ?? 0)))} giờ`].filter(Boolean).join(', ');
    return `- ${l.key}: ${l.title}${l.notes.length ? `. ${l.notes.join('; ')}` : ''} (${info}).`;
  });
  for (const e of more.values()) lines.push(`- ${e.key}: ${e.title} (thực hiện ${fmtHours(e.hours)} giờ).`);
  for (const t of d.touched) if (!extra.some((e) => e.key === t.key && e.hours > 0)) lines.push(`- ${t.key}: ${t.title} (đã cập nhật bình luận trên mã).`);
  return [
    who ? `Kính gửi anh/chị [~${who}],` : 'Kính gửi anh/chị,',
    `Em xin báo cáo công việc ngày ${fmtDate(d.day)} và kế hoạch ngày ${fmtDate(d.next)} ạ.`,
    '',
    `*1. Kết quả ngày ${fmtDate(d.day)}*`,
    ...(lines.length ? lines : ['- ']),
    '',
    `*2. Kế hoạch ngày ${fmtDate(d.next)}*`,
    ...(d.plan.length ? d.plan.map((p) => `- ${p.key}: ${p.title}${p.due ? ` (hạn ${fmtDate(p.due)})` : ''}.`) : ['- ']),
    '',
    'Em cảm ơn anh/chị.',
  ].join('\n');
}

// Dạng thời gian ô "Time Spent" của Jira nhận: 1.6 → "1h 36m".
export function jiraTime(h: number) {
  const m = Math.round(h * 60);
  return [Math.floor(m / 60) && `${Math.floor(m / 60)}h`, m % 60 && `${m % 60}m`].filter(Boolean).join(' ') || '0m';
}
