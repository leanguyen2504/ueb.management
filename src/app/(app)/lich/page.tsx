import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { requireSession } from '@/lib/session';
import { EventForm } from '@/components/WorkForms';
import { deleteEvent } from '@/lib/work';
import { EVENT_KIND_LABEL, type Booking, type CalEvent, type Group } from '@/lib/types';
import { loadPeople } from '@/lib/people';
import { isGoogleCalendarEnabled } from '@/lib/google-calendar';
import { areasOf, isMyCalendarMeeting, loadAreas, loadMeetings } from '@/lib/meetings';
import { CalendarView } from '@/components/calendar/CalendarView';
import { EditSwitch } from '@/components/calendar/draft';
import { loadHappened } from '@/lib/happened';
import { changeCalendarType, markHappened, moveCalendarItem } from '@/lib/calendar-actions';
import { PersonalItemForm } from './ca-nhan/PersonalForms';
import { PALETTE, VIEW_LABEL, type CalItem, type CalSource, type CalView } from '@/components/calendar/types';
import { meetingAnchor } from '@/lib/meeting-anchor';
import { dayStart, vnDayOf } from '@/components/calendar/time';
import { rangeOf } from '@/components/calendar/range';
import { LichTabs } from './tabs';
import { loadPersonal } from '@/lib/personal-data';
import { CAT_COLOR, KIND_LABEL, ROLE_LABEL, PLACE_LABEL, STATUS_LABEL, TEACH_LABEL } from '@/lib/attendance';
import { isMine } from '@/lib/jira/report';
import { addDay } from '@/components/calendar/time';

export const metadata: Metadata = { title: 'Lịch trường và nhóm' };

const VIEWS = Object.keys(VIEW_LABEL) as CalView[];

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ xem?: string; ngay?: string; thang?: string; tat_ca?: string }> }) {
  const sp = await searchParams;
  const today = vnDayOf(new Date().toISOString());
  const saved = (await cookies()).get('lich_xem')?.value;
  // Liên kết cũ dạng ?thang=YYYY-MM vẫn mở được ở kiểu xem tháng.
  const view: CalView = VIEWS.includes(sp.xem as CalView)
    ? (sp.xem as CalView)
    : sp.thang ? 'thang' : VIEWS.includes(saved as CalView) ? (saved as CalView) : 'tuan';
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(sp.ngay ?? '') ? sp.ngay! : /^\d{4}-\d{2}$/.test(sp.thang ?? '') ? `${sp.thang}-01` : today;
  const { from, to, title } = rangeOf(view, anchor);
  const fromIso = new Date(dayStart(from)).toISOString();
  const toIso = new Date(dayStart(to)).toISOString();
  const all = Boolean(sp.tat_ca);

  const { supabase, userId, ctx, profile } = await requireSession();
  // Lịch cá nhân (việc của tôi, việc được giao, nghỉ phép/ngoài giờ, hạn Jira) là một ô chọn
  // trong "Lịch của tôi". Hiệu trưởng không dùng lịch cá nhân.
  const isPrincipal = ctx.role === 'principal';
  // Mọi truy vấn độc lập chạy song song để trang mở nhanh hơn.
  const [{ data: events }, { data: bookings }, { data: groups }, { data: mine }, meetings, { data: gSources }, areas, personal, pendingAssigned, { count: pendingCount }, happened] = await Promise.all([
    supabase.from('events').select('*').lt('starts_at', toIso).gte('ends_at', fromIso).order('starts_at').returns<CalEvent[]>(),
    supabase.from('bookings').select('*').eq('status', 'accepted').or(`host_id.eq.${userId},requester_id.eq.${userId}`).lt('starts_at', toIso).gte('ends_at', fromIso).returns<Booking[]>(),
    supabase.from('groups').select('id, name').is('archived_at', null).order('name').returns<Pick<Group, 'id' | 'name'>[]>(),
    supabase.from('group_members').select('group_id, can_create').eq('user_id', userId),
    isGoogleCalendarEnabled() ? loadMeetings(supabase, userId, fromIso, toIso).catch(() => []) : Promise.resolve([]),
    isGoogleCalendarEnabled()
      ? supabase.from('calendar_sources').select('id, label').eq('is_enabled', true).order('created_at')
      : Promise.resolve({ data: [] as { id: string; label: string }[] }),
    loadAreas(supabase),
    isPrincipal ? Promise.resolve(null) : loadPersonal(supabase, userId, fromIso, toIso).catch(() => null),
    isPrincipal
      ? Promise.resolve(0)
      : supabase.from('personal_items').select('id', { count: 'exact', head: true }).eq('owner_id', userId).not('assigned_by', 'is', null).eq('status', 'pending').then((r) => r.count ?? 0),
    supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('host_id', userId).eq('status', 'pending'),
    loadHappened(supabase, fromIso, toIso),
  ]);
  const memberOf = new Set((mine ?? []).map((m) => m.group_id));
  const groupName = new Map((groups ?? []).map((g) => [g.id, g.name]));
  // "Lịch của tôi": lịch Google chỉ giữ buổi họp liên quan tới tôi (tên tôi, nhóm tôi,
  // mảng tôi phụ trách, việc tôi được giao đôn đốc). "Xem mọi lịch" thì hiện tất cả.
  const me = {
    userId, fullName: profile.full_name, isPrincipal: ctx.role === 'principal',
    groups: (groups ?? []).filter((g) => memberOf.has(g.id)), areas: areasOf(areas, profile.email),
  };
  const google = meetings.filter((m) => !m.gone && (all || isMyCalendarMeeting(m, me)));
  const hiddenGoogle = meetings.filter((m) => !m.gone).length - google.length;
  const { name } = await loadPeople(supabase, (bookings ?? []).flatMap((b) => [b.host_id, b.requester_id]));

  const sources: CalSource[] = [
    { key: 'nhom', label: 'Lịch nhóm', color: '#039be5' },
    { key: 'gap', label: 'Lịch gặp', color: '#33b679' },
    ...(personal ? [{ key: 'ca_nhan', label: 'Lịch cá nhân', color: '#8e24aa' }, { key: 'du_kien', label: 'Lịch dự kiến', color: CAT_COLOR.du_kien }] : []),
  ];
  // Mỗi lịch Google một màu cố định theo thứ tự thêm vào.
  (gSources ?? []).forEach((g, i) => sources.push({ key: `g:${g.id}`, label: g.label, color: PALETTE[(i + 2) % PALETTE.length] }));

  const items: CalItem[] = [
    ...(events ?? [])
      .filter((e) => all || memberOf.has(e.group_id))
      .map((e) => ({
        key: `e-${e.id}`, source: 'nhom', title: `${happened.has('events', e.id) ? '✓ ' : ''}${e.title}`,
        happened: happened.of('events', e.id, e.starts_at), starts_at: e.starts_at, ends_at: e.ends_at, all_day: false,
        sub: [EVENT_KIND_LABEL[e.kind], groupName.get(e.group_id)].filter(Boolean).join(' · '),
        location: e.location, description: e.description,
        links: [{ href: `/nhom/${e.group_id}`, label: 'Mở nhóm' }],
        deleteId: e.created_by === userId ? e.id : undefined,
        editId: e.created_by === userId ? `event:${e.id}` : undefined,
        edit: e.created_by === userId ? { title: e.title, kind: e.kind } : undefined,
        convert: e.created_by === userId ? { table: 'events' as const, id: e.id, kind: e.kind } : undefined,
      })),
    ...(bookings ?? []).map((b) => ({
      key: `b-${b.id}`, source: 'gap', title: `${happened.has('bookings', b.id) ? '✓ ' : ''}Gặp: ${b.topic}`,
      happened: happened.of('bookings', b.id, b.starts_at), starts_at: b.starts_at, ends_at: b.ends_at, all_day: false,
      sub: b.host_id === userId ? `Với ${name(b.requester_id)}` : `Với ${name(b.host_id)}`,
      links: [{ href: '/dat-lich', label: 'Mở trang đặt lịch' }],
      convert: b.host_id === userId ? { table: 'bookings' as const, id: b.id, guest: Boolean(b.guest_name || b.guest_email) } : undefined,
    })),
    ...personalItems(),
    ...google.map((g) => ({
      key: `g-${g.source_id}-${g.event_key}`, source: `g:${g.source_id}`, title: g.title, starts_at: g.starts_at, ends_at: g.ends_at, all_day: g.all_day,
      location: g.location, description: g.description,
      links: [
        { href: `/hop?ngay=${vnDayOf(g.starts_at)}#${meetingAnchor(g.source_id, g.event_key)}`, label: 'Hồ sơ cuộc họp' },
        ...(g.meet_url ? [{ href: g.meet_url, label: 'Tham gia họp trực tuyến', external: true }] : []),
        ...(g.html_link ? [{ href: g.html_link, label: 'Mở trên Google Calendar', external: true }] : []),
      ],
    })),
  ];

  function personalItems(): CalItem[] {
    if (!personal) return [];
    const dayIso = (d: string) => new Date(dayStart(d)).toISOString();
    const open = [{ href: `/lich/ca-nhan?xem=${view}&ngay=${anchor}`, label: 'Mở lịch cá nhân' }];
    return [
      ...personal.items.filter((i) => i.status !== 'declined').map((i): CalItem => ({
        key: `p-${i.id}`, source: i.planned ? 'du_kien' : 'ca_nhan',
        title: `${i.planned ? 'Dự kiến: ' : ''}${i.status === 'pending' ? '[Chờ nhận] ' : i.status === 'done' || happened.has('personal_items', i.id) ? '✓ ' : ''}${i.title}`,
        starts_at: i.starts_at, ends_at: i.ends_at, all_day: i.all_day,
        sub: [KIND_LABEL[i.kind], i.kind === 'giang_day' && i.teach_kind && TEACH_LABEL[i.teach_kind], i.core_course && `CORE ${i.core_course}`, i.role && ROLE_LABEL[i.role], i.place && PLACE_LABEL[i.place],
          i.assigned_by && `Giao bởi ${personal.assignerName(i.assigned_by)} · ${STATUS_LABEL[i.status]}`].filter(Boolean).join(' · '),
        location: i.location, description: i.description,
        links: [...open, ...(i.evidence_url ? [{ href: i.evidence_url, label: 'Minh chứng (Drive)', external: true }] : [])],
        happened: i.status === 'pending' ? undefined : happened.of('personal_items', i.id, i.starts_at),
        editId: i.assigned_by ? undefined : `personal:${i.id}`,
        edit: i.assigned_by ? undefined : { title: i.title, kind: i.kind, teach_kind: i.teach_kind ?? null, role: i.role, place: i.place, planned: Boolean(i.planned), evidence_url: i.evidence_url ?? null },
        convert: i.assigned_by ? undefined : { table: 'personal_items', id: i.id, kind: i.kind },
      })),
      ...personal.requests.filter((r) => r.state !== 'rejected' && r.to >= from && r.from < to).map((r): CalItem => ({
        key: `r-${r.key}`, source: 'ca_nhan',
        title: `${r.kind === 'leave' ? 'Nghỉ' : 'Ngoài giờ'}: ${r.title}${r.state === 'pending' ? ' (chờ duyệt)' : ''}`,
        starts_at: dayIso(r.from), ends_at: dayIso(addDay(r.to, 1)), all_day: true,
        sub: [r.key, r.leaveType, r.status].filter(Boolean).join(' · '), links: open,
      })),
      ...personal.issues.filter((i) => isMine(i) && i.status_category !== 'done' && i.due_date && i.due_date >= from && i.due_date < to).map((i): CalItem => ({
        key: `j-${i.issue_key}`, source: 'ca_nhan', title: `Hạn: ${i.summary}`,
        starts_at: dayIso(i.due_date!), ends_at: dayIso(addDay(i.due_date!, 1)), all_day: true,
        sub: [i.issue_key, i.status, i.project_name].filter(Boolean).join(' · '), links: [{ href: '/jira', label: 'Jira của tôi' }],
      })),
    ];
  }

  const creatable = (groups ?? []).filter((g) => ctx.is_admin || ctx.all_groups_secretary || (mine ?? []).some((m) => m.group_id === g.id && m.can_create));
  // Đổi loại lịch sang Lịch nhóm: chỉ nhóm tôi là thành viên và được tạo lịch (hàm trong CSDL kiểm tra lại).
  const convertGroups = creatable.filter((g) => memberOf.has(g.id)).map((g) => ({ id: g.id, label: g.name }));
  const extraQuery = all ? '&tat_ca=1' : '';

  return (
    <>
    <LichTabs current="lich" pendingBookings={pendingCount ?? 0} pendingAssigned={pendingAssigned} isPrincipal={isPrincipal} />
    <CalendarView
      view={view}
      anchor={anchor}
      today={today}
      title={title}
      items={items}
      sources={sources}
      extraQuery={extraQuery}
      deleteAction={deleteEvent}
      createForm={creatable.length > 0 ? <EventForm groups={creatable.map((g) => ({ id: g.id, label: g.name }))} /> : undefined}
      editForm={<EditSwitch forms={{ event: <EventForm />, personal: <PersonalItemForm people={[]} defaultDay={anchor} /> }} />}
      moveAction={moveCalendarItem}
      happenedAction={markHappened}
      convertAction={changeCalendarType}
      convertGroups={convertGroups}
      sideExtra={
        <div className="space-y-2 text-sm">
          <Link href={`/lich?xem=${view}&ngay=${anchor}${all ? '' : '&tat_ca=1'}`} className="block text-brand-600 hover:underline dark:text-brand-300">
            {all ? 'Chỉ lịch của tôi' : 'Xem mọi lịch tôi được xem'}
          </Link>
          <p className="text-xs muted">
            {all
              ? 'Đang hiện mọi lịch nhóm và toàn bộ lịch Google dùng chung.'
              : `Đang hiện lịch của tôi: nhóm tôi tham gia, lịch gặp, và buổi họp có tên tôi, nhóm hoặc mảng tôi phụ trách${hiddenGoogle > 0 ? ` (ẩn ${hiddenGoogle} buổi họp không liên quan)` : ''}.`}
          </p>
          {ctx.is_admin && <Link href="/quan-tri/lich-google" className="block text-brand-600 hover:underline dark:text-brand-300">Cấu hình lịch Google</Link>}
        </div>
      }
    />
    </>
  );
}
