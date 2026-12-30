'use server';

// Trợ lý công việc ở trang Hôm nay. Chỉ đọc: mọi truy vấn đi qua phiên đăng nhập của người hỏi (RLS),
// không ghi gì vào cơ sở dữ liệu và không gọi dịch vụ AI bên ngoài.
import type { SupabaseClient } from '@supabase/supabase-js';
import { PROCEDURES, type Step } from '@/app/(app)/hanh-chinh/quy-trinh';
import { addDays, dayStartIso, fmtDate, fmtDateTime, fmtTime, vnDay } from '@/lib/format';
import { isGoogleCalendarEnabled } from '@/lib/google-calendar';
import { meetingAnchor } from '@/lib/meeting-anchor';
import { areasOf, isMyCalendarMeeting, loadAreas, loadMeetings } from '@/lib/meetings';
import { getSession } from '@/lib/session';
import type { AppAlert, Booking, CalEvent, Profile, Task } from '@/lib/types';
import { detectIntent, matchGuide, matchScore, meetingSpan, nearGuide, relatedAsks, searchTerms, SUGGESTIONS, type Answer, type AnswerItem, type GuideHit } from './intents';

const MAX = 8;
type Ctx = { supabase: SupabaseClient; userId: string; profile: Profile; today: string };
type Dated = AnswerItem & { sort: string };

const cut = (items: AnswerItem[]) => ({ items: items.slice(0, MAX), more: Math.max(0, items.length - MAX) || undefined });
const strip = (list: Dated[]): AnswerItem[] => list.sort((a, b) => a.sort.localeCompare(b.sort)).map(({ sort: _, ...i }) => i);
// Lỗi truy vấn phải báo là lỗi, không được trả lời thành "không có việc nào".
function ok<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return (r.data ?? []) as T;
}

export async function askAssistant(question: string): Promise<Answer> {
  const q = String(question ?? '').trim().slice(0, 300);
  const s = await getSession();
  if (!s?.profile || !s.ctx?.is_active) return { title: 'Phiên đăng nhập đã hết', text: 'Hãy tải lại trang và đăng nhập lại.', items: [], source: '' };
  const ctx: Ctx = { supabase: s.supabase, userId: s.userId, profile: s.profile, today: vnDay() };
  try {
    const a = await answer(q, ctx);
    return { ...a, source: `${a.source} Tra lúc ${fmtDateTime(new Date().toISOString())}.` };
  } catch (e) {
    console.error('tro-ly', e);
    return { title: 'Chưa tra được dữ liệu', text: 'Có lỗi khi đọc dữ liệu nên trợ lý chưa trả lời được. Bạn thử hỏi lại sau ít phút.', items: [], source: '' };
  }
}

async function answer(q: string, c: Ctx): Promise<Answer> {
  const { today } = c;
  switch (detectIntent(q)) {
    case 'guide': return guideAnswer(matchGuide(q)!);
    case 'today': {
      const [work, cal] = await Promise.all([openWork(c, today), calendar(c, today, today)]);
      // Hạn hôm nay và lịch trong ngày đứng trước, để không bị danh sách việc quá hạn dài che mất.
      const late = work.filter((w) => w.sort < today);
      const items = [...strip(work.filter((w) => w.sort === today)), ...cal, ...strip(late)];
      return { title: 'Việc cần làm hôm nay', period: fmtDate(today), ...cut(items),
        text: items.length ? (late.length ? `Có ${late.length} việc quá hạn, xếp sau việc và lịch hôm nay.` : undefined) : 'Hôm nay bạn không có việc đến hạn, việc quá hạn hay lịch nào.',
        link: { label: 'Mở Việc', href: '/viec' }, source: 'Nguồn: việc và mã Jira giao cho bạn, lịch nhóm, lịch cá nhân, lịch hẹn và cuộc họp của bạn.' };
    }
    case 'overdue': {
      const items = strip(await openWork(c, addDays(today, -1)));
      return { title: 'Việc quá hạn của bạn', period: `Hạn trước ${fmtDate(today)}`, ...cut(items),
        text: items.length ? undefined : 'Bạn không có việc quá hạn.',
        link: { label: 'Mở Việc', href: '/viec' }, source: 'Nguồn: việc chưa xong giao cho bạn, gồm cả mã Jira (theo lần cập nhật Jira gần nhất).' };
    }
    case 'deadlines': {
      const to = addDays(today, 30);
      const [work, ev] = await Promise.all([openWork(c, to, today), myEvents(c, today, to, true)]);
      const items = strip([...ev.map(({ key: _, ...e }) => ({ ...e, sort: vnDay(e.sort) })), ...work]);
      return { title: 'Hạn trong 30 ngày tới', period: `${fmtDate(today)} – ${fmtDate(to)}`, ...cut(items),
        text: items.length ? undefined : 'Bạn không có hạn nào trong 30 ngày tới.',
        link: { label: 'Xem trên Gantt', href: '/viec?xem=gantt' }, source: 'Nguồn: việc và mã Jira giao cho bạn, hạn chót trong lịch của nhóm bạn.' };
    }
    case 'meetings': {
      const span = meetingSpan(q, new Date(`${today}T00:00:00Z`).getUTCDay());
      const from = addDays(today, span.from);
      const to = addDays(today, span.to);
      const items = await calendar(c, from, to);
      const period = from === to ? fmtDate(from) : `${fmtDate(from)} – ${fmtDate(to)}`;
      return { title: 'Lịch của bạn', period, ...cut(items),
        text: items.length ? undefined : 'Bạn không có cuộc họp hay lịch nào trong khoảng này.',
        link: { label: 'Mở Lịch', href: `/lich?xem=${from === to ? 'ngay' : 'tuan'}&ngay=${from}` }, source: 'Nguồn: lịch nhóm bạn tham gia, lịch cá nhân, lịch hẹn và cuộc họp có tên bạn hoặc nhóm của bạn.' };
    }
    case 'approvals': return approvals(c);
    case 'procedure': return (await procedure(q, c, 1)) ?? fallback(q, {
      title: 'Chưa tìm thấy quy trình phù hợp', text: 'Bạn thử ghi rõ tên thủ tục, ví dụ “thủ tục nghỉ phép”, hoặc xem danh sách ở trang Hành chính.', items: [],
      link: { label: 'Mở Hành chính', href: '/hanh-chinh' }, source: 'Nguồn: quy trình và thư viện văn bản ở trang Hành chính.',
    });
    default: return (await procedure(q, c, 3)) ?? fallback(q, {
      title: 'Mình chưa hiểu câu hỏi này', text: 'Trợ lý không tự đoán. Bạn thử một câu gần giống bên dưới, hoặc chọn câu hỏi theo chủ đề.', items: [], asks: SUGGESTIONS.slice(0, 4),
      link: q.length >= 2 ? { label: 'Tìm từ này trên toàn web', href: `/tim?q=${encodeURIComponent(q.slice(0, 100))}` } : undefined,
      source: 'Trợ lý chỉ trả lời từ dữ liệu bạn được phép xem.',
    });
  }
}

const guideAnswer = (g: GuideHit): Answer => ({
  title: g.q, text: g.a || undefined, items: (g.points ?? []).map((text) => ({ text })), link: { label: g.open, href: g.href }, asks: relatedAsks(g),
  source: 'Nguồn: trang Hướng dẫn sử dụng.',
});

// Không khớp chắc chắn: gần nghĩa rõ rệt thì trả lời, không thì chỉ gợi ý các câu gần giống.
function fallback(q: string, none: Answer): Answer {
  const near = nearGuide(q);
  if (near[0]?.score >= 4 && near[0].score > (near[1]?.score ?? 0)) return guideAnswer(near[0].hit);
  return near.length ? { ...none, asks: near.slice(0, 4).map((x) => x.hit.q) } : none;
}

// Việc và mã Jira chưa xong giao cho tôi, có hạn trong [from, to]; việc gắn mã Jira chỉ hiện một dòng.
async function openWork({ supabase, userId, today }: Ctx, to: string, from?: string): Promise<Dated[]> {
  let tq = supabase.from('tasks').select('id, group_id, title, due_date, jira_key').eq('assignee_id', userId).neq('status', 'done').lte('due_date', to);
  let jq = supabase.from('jira_issues').select('issue_key, summary, due_date, status_category').eq('user_id', userId).eq('is_assignee', true).is('resolved_at', null).lte('due_date', to);
  if (from) { tq = tq.gte('due_date', from); jq = jq.gte('due_date', from); }
  const [tr, jr] = await Promise.all([
    tq.order('due_date').limit(300).returns<Pick<Task, 'id' | 'group_id' | 'title' | 'due_date' | 'jira_key'>[]>(),
    jq.order('due_date').limit(300).returns<{ issue_key: string; summary: string; due_date: string; status_category: string | null }[]>(),
  ]);
  const tasks = ok(tr);
  const linked = new Set(tasks.map((t) => t.jira_key).filter(Boolean));
  const names = await groupNames(supabase, tasks.map((t) => t.group_id));
  const due = (d: string) => (d < today ? `quá hạn từ ${fmtDate(d)}` : d === today ? 'hạn hôm nay' : `hạn ${fmtDate(d)}`);
  return [
    ...tasks.map((t) => ({ sort: t.due_date!, text: t.title, meta: `${names.get(t.group_id) ?? 'Nhóm'} · ${due(t.due_date!)}`, href: `/nhom/${t.group_id}?tab=viec` })),
    ...ok(jr).filter((j) => j.status_category !== 'done' && !linked.has(j.issue_key))
      .map((j) => ({ sort: j.due_date, text: `${j.issue_key} · ${j.summary}`, meta: `Jira · ${due(j.due_date)}`, href: '/jira' })),
  ];
}

async function groupNames(supabase: SupabaseClient, ids: string[]) {
  const uniq = [...new Set(ids)];
  if (!uniq.length) return new Map<string, string>();
  return new Map(ok(await supabase.from('groups').select('id, name').in('id', uniq).returns<{ id: string; name: string }[]>()).map((g) => [g.id, g.name]));
}

async function myGroups({ supabase, userId }: Ctx) {
  const rows = ok(await supabase.from('group_members').select('group_id, is_manager').eq('user_id', userId).returns<{ group_id: string; is_manager: boolean }[]>());
  const names = await groupNames(supabase, rows.map((r) => r.group_id));
  return rows.filter((r) => names.has(r.group_id)).map((r) => ({ id: r.group_id, name: names.get(r.group_id)!, is_manager: r.is_manager }));
}

const when = (iso: string, allDay = false) => (allDay ? `${fmtDate(vnDay(iso))}, cả ngày` : `${fmtTime(iso)} ${fmtDate(vnDay(iso))}`);

async function myEvents(c: Ctx, from: string, to: string, deadlinesOnly = false, groups?: { id: string; name: string }[]): Promise<(Dated & { key: string })[]> {
  const gs = groups ?? (await myGroups(c));
  if (!gs.length) return [];
  let eq = c.supabase.from('events').select('id, group_id, title, location, kind, starts_at, ends_at').in('group_id', gs.map((g) => g.id))
    .gte('ends_at', dayStartIso(from)).lt('starts_at', dayStartIso(addDays(to, 1)));
  if (deadlinesOnly) eq = eq.eq('kind', 'deadline');
  const name = new Map(gs.map((g) => [g.id, g.name]));
  return ok(await eq.order('starts_at').limit(200).returns<CalEvent[]>())
    .map((e) => ({ key: slot(e.starts_at, e.title), sort: e.starts_at, text: e.title, meta: [when(e.starts_at), name.get(e.group_id), e.location].filter(Boolean).join(' · '), href: `/lich?xem=ngay&ngay=${vnDay(e.starts_at)}` }));
}
const slot = (iso: string, title: string) => `${Date.parse(iso)}|${title.trim().toLowerCase().replace(/\s+/g, ' ')}`;

// Lịch của tôi trong [from, to]: lịch nhóm, lịch cá nhân, lịch hẹn đã nhận, cuộc họp trên lịch Google dùng chung.
async function calendar(c: Ctx, from: string, to: string): Promise<AnswerItem[]> {
  const { supabase, userId, profile } = c;
  const fromIso = dayStartIso(from);
  const toIso = dayStartIso(addDays(to, 1));
  const groups = await myGroups(c);
  const [events, personal, bookings, areas, meetings] = await Promise.all([
    myEvents(c, from, to, false, groups),
    supabase.from('personal_items').select('id, title, location, starts_at, ends_at, all_day, status, planned').eq('owner_id', userId).neq('status', 'declined')
      .gte('ends_at', fromIso).lt('starts_at', toIso).order('starts_at').limit(200)
      .returns<{ id: string; title: string; location: string | null; starts_at: string; ends_at: string; all_day: boolean; status: string; planned: boolean | null }[]>(),
    supabase.from('bookings').select('id, topic, starts_at, ends_at').eq('status', 'accepted').or(`host_id.eq.${userId},requester_id.eq.${userId}`)
      .gte('ends_at', fromIso).lt('starts_at', toIso).limit(100).returns<Pick<Booking, 'id' | 'topic' | 'starts_at' | 'ends_at'>[]>(),
    loadAreas(supabase),
    isGoogleCalendarEnabled() ? loadMeetings(supabase, userId, fromIso, toIso) : Promise.resolve([]),
  ]);
  const me = { userId, fullName: profile.full_name, isPrincipal: profile.system_role === 'principal', groups, areas: areasOf(areas, profile.email) };
  const mine = meetings.filter((m) => !m.gone && isMyCalendarMeeting(m, me));
  // Một buổi họp có ở cả lịch Google và lịch nhóm (cùng giờ, cùng tên) chỉ hiện một dòng.
  const seen = new Set(mine.map((m) => slot(m.starts_at, m.title)));
  return strip([
    ...mine.map((m) => ({ sort: m.starts_at, text: m.title, meta: [when(m.starts_at, m.all_day), m.location, m.source_label].filter(Boolean).join(' · '), href: `/hop?ngay=${vnDay(m.starts_at)}#${meetingAnchor(m.source_id, m.event_key)}` })),
    ...events.filter((e) => !seen.has(e.key)).map(({ key: _, ...e }) => e),
    ...ok(personal).map((p) => ({ sort: p.starts_at, text: p.title, meta: [when(p.starts_at, p.all_day), p.planned ? 'Lịch dự kiến' : p.status === 'pending' ? 'Chờ bạn nhận' : 'Lịch cá nhân', p.location].filter(Boolean).join(' · '), href: `/lich/ca-nhan?ngay=${vnDay(p.starts_at)}` })),
    ...ok(bookings).map((b) => ({ sort: b.starts_at, text: b.topic, meta: `${when(b.starts_at)} · Lịch hẹn`, href: '/dat-lich' })),
  ].map((i) => ({ ...i, sort: new Date(i.sort).toISOString() })));
}

async function approvals(c: Ctx): Promise<Answer> {
  const { supabase, userId } = c;
  const [alertsRes, groups] = await Promise.all([
    // my_alerts chỉ đọc; đã gồm lời xin vào nhóm, yêu cầu xóa, yêu cầu gặp và việc cá nhân được giao chờ nhận.
    supabase.rpc('my_alerts').select('ref_key, source, level, title, body, link'),
    myGroups(c),
  ]);
  const alerts = (ok(alertsRes as { data: AppAlert[] | null; error: { message: string } | null }))
    .filter((a) => a.level === 'can_xu_ly' && a.source !== 'jira')
    .map((a) => ({ text: a.title, meta: a.body ?? undefined, href: a.link?.startsWith('/') ? a.link : '/thong-bao' }));
  const managed = groups.filter((g) => g.is_manager);
  const name = new Map(managed.map((g) => [g.id, g.name]));
  const review = managed.length
    ? ok(await supabase.from('tasks').select('id, group_id, title, assignee_id').eq('status', 'review').in('group_id', managed.map((g) => g.id)).order('updated_at').limit(100)
      .returns<Pick<Task, 'id' | 'group_id' | 'title' | 'assignee_id'>[]>()).filter((t) => t.assignee_id !== userId)
    : [];
  const items = [...alerts, ...review.map((t) => ({ text: `Duyệt việc: ${t.title}`, meta: name.get(t.group_id), href: `/nhom/${t.group_id}?tab=viec` }))];
  return { title: 'Mục đang chờ bạn', ...cut(items), text: items.length ? undefined : 'Không có mục nào đang chờ bạn duyệt hoặc trả lời.',
    link: { label: 'Mở Thông báo', href: '/thong-bao' },
    source: 'Nguồn: lời xin vào nhóm, yêu cầu xóa, yêu cầu gặp, việc cá nhân chờ nhận, và việc ở trạng thái Chờ duyệt trong nhóm bạn làm Trưởng nhóm.' };
}

// Quy trình và văn bản ở trang Hành chính. Trả null khi không có gì khớp tới mức `min` điểm.
async function procedure(q: string, { supabase }: Ctx, min: number): Promise<Answer | null> {
  const terms = searchTerms(q);
  if (!terms.length) return null;
  const [dbRes, libRes] = await Promise.all([
    supabase.from('hc_procedures').select('key, title, summary, deadline, steps').order('sort').returns<{ key: string; title: string; summary: string | null; deadline: string | null; steps: Step[] | null }[]>(),
    supabase.from('hc_library').select('kind, so, tieu_de, ghi_chu, url').neq('kind', 'lien_he').order('sort').limit(1000).returns<{ kind: string; so: string | null; tieu_de: string; ghi_chu: string | null; url: string | null }[]>(),
  ]);
  const all = [
    ...PROCEDURES.map((p) => ({ key: p.key, title: p.title, summary: p.summary, deadline: p.deadline ?? null, steps: p.steps })),
    ...ok(dbRes).filter((p) => !PROCEDURES.some((x) => x.key === p.key)),
  ];
  const ranked = all.map((p) => ({ p, s: matchScore(terms, p.title, p.summary ?? '') })).filter((x) => x.s >= min).sort((a, b) => b.s - a.s);
  const docs = ok(libRes).map((d) => ({ d, s: matchScore(terms, `${d.so ?? ''} ${d.tieu_de}`, d.ghi_chu ?? '') })).filter((x) => x.s >= 3).sort((a, b) => b.s - a.s).slice(0, 3)
    .map(({ d }): AnswerItem => ({ text: [d.so, d.tieu_de].filter(Boolean).join(' · '), meta: 'Văn bản, biểu mẫu', href: /^(https?:\/\/|\/(?!\/))/.test(d.url ?? '') ? d.url! : '/hanh-chinh?xem=thu-vien' }));
  const source = 'Nguồn: quy trình và thư viện văn bản ở trang Hành chính.';
  const top = ranked[0]?.p;
  if (!top) return docs.length ? { title: 'Văn bản liên quan', items: docs, link: { label: 'Mở thư viện văn bản', href: '/hanh-chinh?xem=thu-vien' }, source } : null;
  const steps = Array.isArray(top.steps) ? top.steps : [];
  const others = ranked.slice(1, 3).map(({ p }): AnswerItem => ({ text: p.title, meta: 'Quy trình liên quan', href: `/hanh-chinh?quy_trinh=${p.key}` }));
  return {
    title: top.title, period: top.deadline ?? undefined, text: top.summary ?? undefined,
    items: [...steps.slice(0, MAX).map((s, i): AnswerItem => ({ text: `Bước ${i + 1}. ${s.title}`, meta: [s.who, s.when, s.only && `Khi: ${s.only}`].filter(Boolean).join(' · ') || undefined })), ...others, ...docs],
    more: Math.max(0, steps.length - MAX) || undefined,
    link: { label: 'Mở quy trình đầy đủ', href: `/hanh-chinh?quy_trinh=${top.key}` }, source,
  };
}
