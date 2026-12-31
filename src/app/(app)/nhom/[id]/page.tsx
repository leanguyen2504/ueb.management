import type { Metadata } from 'next';
import { coWorkOptions, groupDirectory } from '@/lib/directory';
import Link from 'next/link';
import { sortTasks } from '@/lib/task-order';
import { LinkPending } from '@/components/LinkPending';
import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/session';
import { AddMemberForm, EditGroupForm, GroupUnitsForm } from '../GroupForms';
import { cancelDelete, cancelInvitation, decideDelete, decideJoin, removeMember, requestDeleteForm, setArchived, updateMember } from '../actions';
import { PublicGroup, type DirGroup } from './PublicGroup';
import { PrincipalGroup } from './PrincipalGroup';
import { OpenFromHash } from '@/components/OpenFromHash';
import { KIND_LABEL, PERMS, groupTypeLabel, ROLE_LABEL, type Group, type GroupMember, type Profile } from '@/lib/types';
import { fmtDateTime, fmtTime, vnDay } from '@/lib/format';
import { TaskList } from '@/components/TaskList';
import { TaskFlow, type BranchItem, type FlowProcedures } from '@/components/TaskFlow';
import { FlowBuilder } from '@/components/FlowBuilder';
import { loadFlowTemplates } from '@/lib/flow-templates';
import type { Branch } from '@/components/FlowForms';
import { loadPeople } from '@/lib/people';
import { loadJiraBriefs } from '@/lib/jira/brief';
import { serverEnv } from '@/lib/env';
import { MemberAvatars, rankMember } from '@/components/MemberStrip';
import { Avatar } from '@/components/Avatar';
import { avatarUrls } from '@/lib/avatars';
import { ProgressBar, TaskProgress, progressOf } from '@/components/TaskProgress';
import { SubgroupForm } from '../SubgroupForm';
import { BackForward } from '@/components/BackForward';
import { NckhGroup } from '@/components/NckhProgress';
import { nckhForGroup } from '@/lib/nckh/units';
import { SpaceGrid } from './SpaceGrid';
import type { TaskLink } from '@/lib/types';
import { EventEditButton, EventForm, TaskForm } from '@/components/WorkForms';
import { ConfirmButton } from '@/components/ConfirmButton';
import { deleteEvent } from '@/lib/work';
import { EVENT_KIND_LABEL, type CalEvent, type GroupFile, type Task } from '@/lib/types';
import { DocEditButton, DriveLinkForm, GroupDropBox } from './GroupDocs';
import { deleteGroupDoc } from '@/lib/group-docs';
import { FileLink } from '@/components/FileLink';

export const metadata: Metadata = { title: 'Nhóm' };

export default async function GroupPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ loi?: string; tb?: string; tab?: string }> }) {
  const { id } = await params;
  const { loi, tb, tab: tabParam } = await searchParams;
  const { supabase, userId, ctx } = await requireSession();
  // Đọc cùng lúc với thông tin nhóm, không chờ lần lượt: danh bạ, đơn vị cùng làm và phần chi tiết
  // (RLS lọc, người không xem được chi tiết nhận danh sách rỗng).
  const uuidOk = /^[0-9a-f-]{36}$/i.test(id);
  const dirPromise = groupDirectory(supabase);
  const tagPromise = supabase.from('group_units').select('group_id, unit_id').or(`group_id.eq.${id},unit_id.eq.${id}`).then((r) => r);
  const detailPromise = uuidOk ? Promise.all([
    supabase.from('group_members').select('*').eq('group_id', id).returns<GroupMember[]>(),
    supabase.from('invitations').select('id, email, is_manager, is_clerk, created_at, expires_at').eq('group_id', id).is('accepted_at', null),
    supabase.from('activity_log').select('id, at, actor_id, action, entity_type').eq('group_id', id).order('at', { ascending: false }).limit(15),
    supabase.from('tasks').select('*').eq('group_id', id).order('status').order('due_date', { ascending: true, nullsFirst: false }).limit(200).returns<Task[]>(),
    supabase.from('events').select('*').eq('group_id', id).gte('ends_at', new Date(Date.now() - 86400000).toISOString()).order('starts_at').limit(30).returns<CalEvent[]>(),
    // RLS: chỉ người quản lý thành viên thấy yêu cầu của người khác.
    supabase.from('join_requests').select('id, task_id, requester_id, message, created_at').eq('group_id', id).eq('status', 'pending').neq('requester_id', userId).order('created_at'),
    // RLS: Trưởng nhóm thấy mọi yêu cầu xóa của nhóm; người khác chỉ thấy yêu cầu mình gửi.
    supabase.from('delete_requests').select('id, item_type, item_id, item_title, reason, requester_id, created_at').eq('group_id', id).eq('status', 'pending').order('created_at').returns<DeleteRequest[]>(),
    // Mục Tài liệu. Lỗi (chưa chạy SQL 20261112800001) thì mục hiện lời nhắc thay vì làm hỏng trang.
    supabase.from('group_files').select('*').eq('group_id', id).order('created_at', { ascending: false }).limit(300).returns<GroupFile[]>(),
    supabase.from('groups').select('id, name, description, archived_at').eq('parent_id', id).order('created_at', { ascending: false }),
  ]) : null;
  const { data: group } = uuidOk ? await supabase.from('groups').select('*').eq('id', id).maybeSingle<Group>() : { data: null as Group | null };
  // Hiệu trưởng thấy mọi nhóm trong danh sách nhưng chỉ xem thông tin chung, sự kiện, dự án con,
  // lãnh đạo và đầu mối; không xem tiến độ, đầu việc, lịch, tài liệu, thành viên. Chi tiết chỉ hiện
  // ở nhóm mà Hiệu trưởng được thêm làm thành viên.
  if (group && !group.owner_id && ctx.role === 'principal' && !ctx.is_admin) {
    const { data: mine } = await supabase.from('group_members').select('can_view').eq('group_id', id).eq('user_id', userId).maybeSingle();
    if (!mine?.can_view) {
      const [{ data: dir }, { data: contacts }, { data: tagRows }] = await Promise.all([
        dirPromise,
        supabase.rpc('group_contacts', { p_group: id }),
        tagPromise,
      ]);
      const all = (dir ?? []) as DirGroup[];
      const byId = new Map(all.map((g) => [g.id, g]));
      const self = byId.get(id);
      const pick = (ids: string[]) => ids.map((x) => byId.get(x)).filter(Boolean) as DirGroup[];
      const units = pick((tagRows ?? []).filter((r) => r.group_id === id).map((r) => r.unit_id));
      // Mọi cấp con đang hoạt động (đã lưu trữ thì danh bạ không trả về), theo thứ tự cây.
      const tree: (DirGroup & { depth: number })[] = [];
      const walk = (pid: string, depth: number) => all.filter((g) => g.parent_id === pid).forEach((g) => { tree.push({ ...g, depth }); walk(g.id, depth + 1); });
      walk(id, 0);
      const linked = pick((tagRows ?? []).filter((r) => r.unit_id === id).map((r) => r.group_id)).filter((g) => !tree.some((t) => t.id === g.id));
      const parent = group.parent_id ? { id: group.parent_id, name: byId.get(group.parent_id)?.name ?? self?.parent_name ?? '' } : null;
      const nckh = await nckhForGroup(supabase, group, all, userId, false);
      return (
        <>
          <PrincipalGroup group={group} parent={parent} memberCount={self?.member_count ?? 0} contacts={contacts ?? []} units={units} tree={tree} linked={linked} />
          {nckh && <div className="mt-5"><NckhGroup data={nckh} groupId={group.id} groupName={group.name} /></div>}
        </>
      );
    }
  }
  if (!group) {
    // Chưa tham gia: hiện trang công khai (lãnh đạo, đầu mối, tên việc) để xin tham gia.
    if (!uuidOk) notFound();
    const [{ data: dir }, { data: contacts }, { data: open }, { data: reqs }, { data: tagRows }] = await Promise.all([
      dirPromise,
      supabase.rpc('group_contacts', { p_group: id }),
      supabase.rpc('group_open_task_titles', { p_group: id }),
      supabase.from('join_requests').select('id, task_id, created_at').eq('group_id', id).eq('requester_id', userId).eq('status', 'pending'),
      tagPromise,
    ]);
    const all = (dir ?? []) as (DirGroup & { can_view: boolean })[];
    const pub = all.find((g) => g.id === id);
    if (!pub) notFound();
    const byId = new Map(all.map((g) => [g.id, g]));
    const units = (tagRows ?? []).filter((r) => r.group_id === id).map((r) => byId.get(r.unit_id)).filter(Boolean) as DirGroup[];
    const projects = (tagRows ?? []).filter((r) => r.unit_id === id).map((r) => byId.get(r.group_id)).filter(Boolean) as (DirGroup & { can_view: boolean })[];
    const nckh = await nckhForGroup(supabase, pub, all, userId, false);
    return (
      <>
        <PublicGroup group={pub} contacts={contacts ?? []} tasks={open ?? []} requests={reqs ?? []} units={units} projects={projects} tb={tb} loi={loi} />
        {nckh && <div className="mt-5"><NckhGroup data={nckh} groupId={pub.id} groupName={pub.name} /></div>}
      </>
    );
  }

  const [{ data: members }, { data: invites }, { data: log }, { data: tasks }, { data: events }, { data: joinReqs }, { data: delReqs }, { data: docs, error: docsErr }, { data: children }] = await detailPromise!;
  const taskIds = (tasks ?? []).map((t) => t.id);
  const childIds = (children ?? []).map((c) => c.id);
  // Không gian con mình được sửa tên, mô tả (quyền Quản lý thành viên ở chính không gian đó, như RLS groups_update).
  const { data: myChildRoles } = childIds.length && !ctx.is_admin && !ctx.all_groups_secretary
    ? await supabase.from('group_members').select('group_id').eq('user_id', userId).eq('can_manage_members', true).in('group_id', childIds)
    : { data: [] as { group_id: string }[] };
  const manageChild = new Set((myChildRoles ?? []).map((r) => r.group_id));
  const ids = [...new Set([...(members ?? []).map((m) => m.user_id), ...(log ?? []).map((l) => l.actor_id).filter(Boolean) as string[], ...(tasks ?? []).map((t) => t.assignee_id).filter(Boolean) as string[], ...(joinReqs ?? []).map((r) => r.requester_id), ...(delReqs ?? []).map((r) => r.requester_id), ...(docs ?? []).map((d) => d.created_by), group.created_by, group.updated_by].filter(Boolean) as string[])];
  // Danh bạ để hiện tên đơn vị quản lý, đơn vị cùng làm và dự án liên đơn vị, kể cả nhóm mình chưa tham gia.
  // Lịch và tài liệu của mọi không gian con, cháu… (RLS: quyền Xem ở nhóm cha tự xuống nhóm con).
  const descPromise = dirPromise.then(({ data: d }) => descendantsOf(id, (d ?? []) as { id: string; parent_id: string | null }[]));
  const subExtraPromise = descPromise.then(async (desc) => {
    if (!desc.length) return { events: [] as CalEvent[], docs: [] as GroupFile[] };
    const [ev, dc] = await Promise.all([
      supabase.from('events').select('*').in('group_id', desc).gte('ends_at', new Date(Date.now() - 86400000).toISOString()).order('starts_at').limit(100).returns<CalEvent[]>(),
      supabase.from('group_files').select('*').in('group_id', desc).order('created_at', { ascending: false }).limit(300).returns<GroupFile[]>(),
    ]);
    return { events: ev.data ?? [], docs: dc.data ?? [] };
  });
  const [{ data: linkRows }, { data: parent }, { data: childTasks }, { data: people }, { data: dirData }, { data: tagRows }, subExtra] = await Promise.all([
    taskIds.length ? supabase.from('task_links').select('*').in('task_id', taskIds).order('created_at').returns<TaskLink[]>() : Promise.resolve({ data: [] as TaskLink[] }),
    group.parent_id ? supabase.from('groups').select('id, name').eq('id', group.parent_id).maybeSingle() : Promise.resolve({ data: null }),
    // Việc của mọi không gian con, cháu… (RLS: chỉ những việc người xem được phép thấy).
    dirPromise.then(async ({ data: d }): Promise<{ data: Task[] | null }> => {
      const desc = descendantsOf(id, (d ?? []) as { id: string; parent_id: string | null }[]);
      return desc.length
        ? await supabase.from('tasks').select('*').in('group_id', desc).order('due_date', { ascending: true, nullsFirst: false }).limit(1000).returns<Task[]>()
        : { data: [] };
    }),
    supabase.from('profiles').select('id, email, full_name, system_role, is_active, position, phone, office, avatar_path').in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000']).returns<Profile[]>(),
    dirPromise,
    tagPromise,
    subExtraPromise,
  ]);
  const subEvents = subExtra.events;
  const subDocs = subExtra.docs;
  const dirAll = (dirData ?? []) as (DirGroup & { can_view: boolean })[];
  const dirById = new Map(dirAll.map((g) => [g.id, g]));
  const parentLink = parent ?? (group.parent_id ? dirById.get(group.parent_id) ?? null : null);
  // Chuỗi cấp trên đầy đủ cho đường dẫn vị trí (tối đa 6 cấp).
  const ancestors: { id: string; name: string }[] = [];
  if (parentLink) {
    ancestors.unshift(parentLink);
    let up = dirById.get(parentLink.id)?.parent_id ?? null;
    while (up && ancestors.length < 6 && !ancestors.some((a) => a.id === up)) {
      const g = dirById.get(up);
      if (!g) break;
      ancestors.unshift(g);
      up = g.parent_id;
    }
  }
  const myUnits = (tagRows ?? []).filter((r) => r.group_id === id).map((r) => dirById.get(r.unit_id)).filter(Boolean) as DirGroup[];
  // Không gian con của chính đơn vị này đã nằm trong mục Không gian, không lặp lại.
  const sharedProjects = ((tagRows ?? []).filter((r) => r.unit_id === id).map((r) => dirById.get(r.group_id)).filter(Boolean) as (DirGroup & { can_view: boolean })[]).filter((p) => p.parent_id !== id);
  const unitOptions = coWorkOptions(dirAll, id);
  const links = new Map<string, TaskLink[]>();
  (linkRows ?? []).forEach((l) => links.set(l.task_id, [...(links.get(l.task_id) ?? []), l]));
  const person = new Map((people ?? []).map((p) => [p.id, p]));
  const avatars = await avatarUrls(supabase, (members ?? []).map((m) => person.get(m.user_id)?.avatar_path));
  const name = (uid: string | null) => (uid ? person.get(uid)?.full_name || person.get(uid)?.email || 'Người dùng' : 'Hệ thống');

  // Chỉ để ẩn/hiện nút; cơ sở dữ liệu kiểm tra lại quyền khi lưu.
  const me = (members ?? []).find((m) => m.user_id === userId);
  const canManage = ctx.is_admin || ctx.all_groups_secretary || Boolean(me?.can_manage_members);
  // Trưởng nhóm (và quản trị, thư ký toàn trường) bổ nhiệm vai trò; Văn thư chỉ quản lý thành viên thường.
  const isLead = ctx.is_admin || ctx.all_groups_secretary || Boolean(me?.is_manager);
  const EDIT_PERMS = PERMS.filter(([k]) => k !== 'can_manage_members');
  const seesAll = ctx.is_admin || ctx.all_groups_secretary;
  const canCreate = seesAll || Boolean(me?.can_create);
  const canEdit = seesAll || Boolean(me?.can_edit);
  const memberOptions = (members ?? []).map((m) => ({ id: m.user_id, label: person.get(m.user_id)?.full_name || person.get(m.user_id)?.email || 'Người dùng' }));
  const canNudge = canEdit || canManage;
  const canAttach = seesAll || Boolean(me?.can_upload);
  const canSub = !group.archived_at && (canCreate || canManage);
  // Không gian cá nhân: chỉ chủ sở hữu, không có thành viên hay đơn vị cùng làm.
  const isPersonal = Boolean(group.owner_id);
  const sortedMembers = [...(members ?? [])].sort((a, b) => rankMember({ ...a, profile: person.get(a.user_id) }) - rankMember({ ...b, profile: person.get(b.user_id) }));
  const openTasks = sortTasks((tasks ?? []).filter((t) => t.status !== 'done'), vnDay());
  // Việc trong các không gian con: hiện ở nhóm cha, theo từng không gian con.
  const subTasks = childTasks ?? [];
  const subOpen = subTasks.filter((t) => t.status !== 'done');
  const allOpen = sortTasks([...openTasks, ...subOpen], vnDay());
  const subPath = (gid: string) => {
    const parts: string[] = [];
    for (let g = dirById.get(gid), i = 0; g && g.id !== id && i < 6; g = g.parent_id ? dirById.get(g.parent_id) : undefined, i++) parts.unshift(g.name);
    return parts.join(' › ') || 'Không gian con';
  };
  // Không gian con trực tiếp chứa nhóm gid (để cộng tiến độ cả cây vào thẻ không gian).
  const topChild = (gid: string) => {
    let g = dirById.get(gid);
    for (let i = 0; g && g.parent_id !== id && i < 8; i++) g = g.parent_id ? dirById.get(g.parent_id) : undefined;
    return g?.parent_id === id ? g.id : null;
  };
  // Sửa việc ở không gian con: quyền Sửa ở chính không gian con đó (has_group_perm không kế thừa quyền Sửa từ nhóm cha).
  // Quản trị, thư ký toàn trường sửa mọi nhóm; không gian cá nhân thì chủ sở hữu sửa.
  const subGroupIds = [...new Set(subTasks.map((t) => t.group_id))];
  const { data: subEditRows } = subGroupIds.length && !seesAll && !isPersonal
    ? await supabase.from('group_members').select('group_id').eq('user_id', userId).eq('can_edit', true).in('group_id', subGroupIds)
    : { data: [] as { group_id: string }[] };
  const subEditable = new Set(isPersonal ? (group.owner_id === userId ? subGroupIds : []) : seesAll ? subGroupIds : (subEditRows ?? []).map((r) => r.group_id));
  const { data: subMemberRows } = subEditable.size && !isPersonal
    ? await supabase.from('group_members').select('group_id, user_id').in('group_id', [...subEditable])
    : { data: [] as { group_id: string; user_id: string }[] };
  const subPeople = await loadPeople(supabase, [...subTasks.map((t) => t.assignee_id), ...subDocs.map((d) => d.created_by), ...(subMemberRows ?? []).map((m) => m.user_id)].filter((a) => a && !person.has(a)));
  const anyName = (uid: string | null) => (uid && !person.has(uid) ? subPeople.name(uid) || 'Người dùng' : name(uid));
  const subFlows = subGroupIds
    .map((gid) => ({ gid, path: subPath(gid), all: subTasks.filter((t) => t.group_id === gid), open: sortTasks(subOpen.filter((t) => t.group_id === gid), vnDay()) }))
    .sort((a, b) => a.path.localeCompare(b.path, 'vi'));
  const doneTasks = (tasks ?? []).filter((t) => t.status === 'done');
  // Người thực hiện để chọn khi sửa việc ở không gian con: thành viên của chính không gian đó.
  const subMembersOf = new Map<string, { id: string; label: string }[]>();
  for (const m of subMemberRows ?? []) subMembersOf.set(m.group_id, [...(subMembersOf.get(m.group_id) ?? []), { id: m.user_id, label: anyName(m.user_id) }]);
  for (const v of subMembersOf.values()) v.sort((a, b) => a.label.localeCompare(b.label, 'vi'));
  const canEditAny = (t: Task) => (t.group_id === group.id ? canEditTasks : subEditable.has(t.group_id));
  const peopleAny = (t: Task) => (t.group_id === group.id ? editPeople : isPersonal ? undefined : subMembersOf.get(t.group_id) ?? []);

  // Tiến độ NCKH của khoa hoặc bộ môn này (dữ liệu chung, lấy từ Cổng NCKH).
  const nckh = isPersonal ? null : await nckhForGroup(supabase, group, dirAll, userId, seesAll);
  const stripMembers = (members ?? []).map((m) => ({ user_id: m.user_id, is_manager: m.is_manager, is_clerk: m.is_clerk, profile: person.get(m.user_id), avatarUrl: avatars.get(person.get(m.user_id)?.avatar_path ?? '') }));
  // Thẻ của trang nhóm. Thông tin ít dùng (người tạo/sửa, nhật ký, sửa, lưu trữ) nằm ở thẻ Thông tin.
  const TABS = [
    { key: 'tong-quan', label: 'Tổng quan' },
    { key: 'viec', label: 'Việc', count: openTasks.length + subOpen.length },
    { key: 'lich', label: 'Lịch', count: (events?.length ?? 0) + subEvents.length },
    { key: 'tai-lieu', label: 'Tài liệu', count: (docs?.length ?? 0) + subDocs.length + (group.drive_url ? 1 : 0) },
    ...(childIds.length > 0 || canSub || sharedProjects.length > 0 ? [{ key: 'khong-gian', label: 'Không gian', count: childIds.length + sharedProjects.length }] : []),
    ...(isPersonal ? [] : [{ key: 'thanh-vien', label: (joinReqs?.length ? `Thành viên · ${joinReqs.length} yêu cầu` : 'Thành viên'), count: members?.length ?? 0 }]),
    ...(nckh ? [{ key: 'nckh', label: 'NCKH', count: nckh.isKhoa ? nckh.people.length : nckh.people.filter((p) => p.unitId === group.id).length }] : []),
    { key: 'thong-tin', label: 'Thông tin' },
  ];
  const tabKey = tabParam === 'so-do' ? 'viec' : tabParam; // link cũ của thẻ Sơ đồ việc
  const tab = TABS.some((t) => t.key === tabKey) ? tabKey! : 'tong-quan';
  const tabHref = (k: string) => (k === 'tong-quan' ? `/nhom/${group.id}` : `/nhom/${group.id}?tab=${k}`);
  const canAddTask = canCreate && !group.archived_at;
  // Sơ đồ việc: nhánh của nhóm này và của mọi không gian con có việc.
  const flowIds = tab === 'viec' ? [group.id, ...subGroupIds] : [];
  const { data: branchRows, error: branchErr } = flowIds.length
    ? await supabase.from('task_branches').select('id, group_id, name, sort, parent_id, procedure_key').in('group_id', flowIds).order('sort').order('created_at').returns<Branch[]>()
    : { data: [] as Branch[], error: null };
  const { data: branchItems } = branchRows?.length
    ? await supabase.from('task_branch_items').select('task_id, branch_id, step').in('branch_id', branchRows.map((b) => b.id)).returns<BranchItem[]>()
    : { data: [] as BranchItem[] };
  // Quy trình ở trang Hành chính: loại công việc để tạo sơ đồ và các bước mà nhánh đi theo.
  const templates = flowIds.length ? await loadFlowTemplates(supabase) : [];
  const procs: FlowProcedures = Object.fromEntries(templates.map((p) => [p.key, { title: p.title, steps: p.steps }]));
  // Xóa: Trưởng nhóm (hoặc chủ không gian cá nhân) xóa ngay; người khác gửi đề nghị để Trưởng nhóm duyệt.
  const canDeleteHere = isPersonal ? group.owner_id === userId : isLead;
  // Sửa thông tin việc: người có quyền Sửa trong nhóm, chủ mục Cá nhân (trigger tasks_check kiểm tra lại).
  const canEditTasks = !group.archived_at && (isPersonal ? group.owner_id === userId : canEdit);
  const editPeople = isPersonal ? undefined : memberOptions;
  // Ô mã Jira: không có ở không gian Cá nhân; người sửa được việc hoặc người được giao gắn mã.
  // Việc ở không gian con: người được giao (và quản trị, thư ký toàn trường) gắn mã Jira ngay ở đây.
  const subJira = {
    briefs: await loadJiraBriefs(supabase, userId, subOpen.map((t) => t.jira_key)),
    base: serverEnv.jiraBaseUrl(),
    canSet: (t: Task) => seesAll || subEditable.has(t.group_id) || t.assignee_id === userId,
  };
  // Ô mã Jira có ở mọi việc, kể cả Cá nhân (việc Cá nhân chỉ chủ thấy nên mã đó cũng chỉ chủ thấy).
  const jira = {
    briefs: await loadJiraBriefs(supabase, userId, (tasks ?? []).map((t) => t.jira_key)),
    base: serverEnv.jiraBaseUrl(),
    canSet: (t: Task) => !group.archived_at && (canEditTasks || t.assignee_id === userId),
  };
  const pendingDel = new Set((delReqs ?? []).map((r) => `${r.item_type}:${r.item_id}`));
  const othersDelReqs = canDeleteHere ? (delReqs ?? []).filter((r) => r.requester_id !== userId) : [];
  const myDelReqs = (delReqs ?? []).filter((r) => r.requester_id === userId);

  // Kéo thả để chuyển không gian; cơ sở dữ liệu kiểm tra quyền ở cả hai nơi.
  const canMoveSpaces = canSub;
  const spaces = (
    <SpaceGrid
      groupId={group.id}
      canMove={canMoveSpaces}
      canDelete={canDeleteHere}
      up={canMoveSpaces && parentLink ? { id: parentLink.id, name: parentLink.name } : null}
      items={(children ?? []).map((c) => {
        const p = progressOf(subTasks.filter((t) => topChild(t.group_id) === c.id));
        return {
          id: c.id,
          name: c.name,
          description: c.description,
          canEdit: !group.archived_at && (seesAll || isPersonal || manageChild.has(c.id)),
          pendingDelete: !canDeleteHere && pendingDel.has(`group:${c.id}`),
          card: (
            <Link href={`/nhom/${c.id}`} draggable={false} className="block h-full rounded-xl border border-slate-200 bg-white p-3.5 hover:border-brand-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-300">
              <div className="flex items-baseline justify-between gap-2 pr-6">
                <span className="font-semibold">{c.name}</span>
                {c.archived_at && <span className="chip">Đã lưu trữ</span>}
                {pendingDel.has(`group:${c.id}`) && <span className="chip bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300">Chờ duyệt xóa</span>}
              </div>
              {c.description && <p className="truncate text-xs muted">{c.description}</p>}
              <ProgressBar pct={p.pct} className="mt-2.5 h-1.5" />
              <p className="mt-1.5 text-xs muted">{p.done}/{p.total} việc xong{p.overdue ? <span className="font-semibold text-orange-700 dark:text-orange-400"> · {p.overdue} quá hạn</span> : ''}</p>
            </Link>
          ),
        };
      })}
    />
  );
  const shared = sharedProjects.length > 0 && (
    <section className="card" aria-labelledby="lien-dv-h">
      <h2 id="lien-dv-h" className="mb-1 text-lg font-semibold">Dự án liên đơn vị ({sharedProjects.length})</h2>
      <p className="mb-3 text-sm muted">Dự án, sự kiện có {group.name} cùng làm với đơn vị khác.</p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sharedProjects.map((p) => (
          <li key={p.id}>
            <Link href={`/nhom/${p.id}`} className="block h-full rounded-xl border border-slate-200 bg-white p-3.5 hover:border-brand-600 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-300">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold">{p.name}</span>
                {!p.can_view && <span className="chip">Chưa tham gia</span>}
              </div>
              {p.description && <p className="truncate text-xs muted">{p.description}</p>}
              <p className="mt-1.5 text-xs muted">{groupTypeLabel(p)} · {p.member_count} thành viên{p.open_tasks == null ? '' : ` · ${p.open_tasks} việc đang mở`}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
  const eventList = events?.length ? (
    <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
      {events.map((e) => (
        <li key={e.id} className="flex flex-wrap items-start gap-3 py-2.5">
          <div className="w-24 shrink-0 font-display text-xs font-semibold tabular-nums">{fmtDateTime(e.starts_at)}</div>
          <div className="min-w-0 flex-1">
            <div className="font-medium">{e.title}</div>
            <div className="text-xs muted">{EVENT_KIND_LABEL[e.kind]} · đến {fmtTime(e.ends_at)}{e.location ? ` · ${e.location}` : ''}</div>
            {tab === 'lich' && e.description && <p className="mt-1 whitespace-pre-line text-xs muted">{e.description}</p>}
          </div>
          {tab === 'lich' && canEditTasks && <EventEditButton event={e} />}
          {tab === 'lich' && (canDeleteHere ? (
            <form action={deleteEvent}>
              <input type="hidden" name="id" value={e.id} />
              <ConfirmButton message={`Xóa lịch “${e.title}”? Không hoàn tác được.`} className="text-xs text-orange-700 hover:underline dark:text-orange-400">Xóa</ConfirmButton>
            </form>
          ) : pendingDel.has(`event:${e.id}`) ? (
            <span className="chip shrink-0 text-xs">Chờ duyệt xóa</span>
          ) : (
            <form action={requestDeleteForm}>
              <input type="hidden" name="group_id" value={group.id} />
              <input type="hidden" name="type" value="event" />
              <input type="hidden" name="item_id" value={e.id} />
              <input type="hidden" name="tab" value="lich" />
              <button className="text-xs text-orange-700 hover:underline dark:text-orange-400" title="Gửi Trưởng nhóm duyệt xóa lịch này">Đề nghị xóa</button>
            </form>
          ))}
        </li>
      ))}
    </ul>
  ) : <p className="text-sm muted">Chưa có lịch sắp tới.</p>;

  // Lịch của các không gian con: chỉ xem ở đây; sửa, xóa trong trang của không gian con.
  const subEventList = subEvents.length > 0 && (
    <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
      {subEvents.map((e) => (
        <li key={e.id} className="flex items-start gap-3 py-2.5">
          <div className="w-24 shrink-0 font-display text-xs font-semibold tabular-nums">{fmtDateTime(e.starts_at)}</div>
          <div className="min-w-0 flex-1">
            <div className="font-medium">{e.title}</div>
            <div className="text-xs muted">
              <Link href={`/nhom/${e.group_id}?tab=lich`} className="link">{subPath(e.group_id)}</Link>
              {' · '}{EVENT_KIND_LABEL[e.kind]} · đến {fmtTime(e.ends_at)}{e.location ? ` · ${e.location}` : ''}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <BackForward up={parentLink} />
          <nav className="mb-1.5 flex flex-wrap items-center gap-1.5 text-sm muted" aria-label="Vị trí">
            <Link href="/nhom" className="link">Nhóm và Dự án</Link>
            {ancestors.map((a) => <span key={a.id} className="contents"><span>›</span><Link href={`/nhom/${a.id}`} className="link">{a.name}</Link></span>)}
          </nav>
          <h1 className="text-2xl font-semibold md:text-[28px] md:leading-tight">{group.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
            <span className="chip bg-gold-50 text-gold-600 dark:bg-gold-600/15 dark:text-gold-500">{groupTypeLabel(group)}</span>
            {group.archived_at && <span className="chip">Đã lưu trữ</span>}
            {myUnits.length > 0 && <span className="muted">Cùng làm:</span>}
            {myUnits.map((u) => <Link key={u.id} href={`/nhom/${u.id}`} className="chip hover:text-brand-600 dark:hover:text-brand-300">{u.name}</Link>)}
          </div>
          {group.description && <p className="mt-2 max-w-3xl text-sm muted">{group.description}</p>}
        </div>
        <div className="flex flex-col items-end gap-3">
          <MemberAvatars members={stripMembers} href={tabHref('thanh-vien')} />
          {canAddTask && <Link href={`${tabHref('viec')}#tao-viec`} className="btn">+ Tạo việc</Link>}
        </div>
      </div>
      <OpenFromHash />
      {tb && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{tb}</p>}
      {loi && <p role="alert" className="mb-4 rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-800 dark:bg-orange-950 dark:text-orange-300">{loi}</p>}

      <nav className="tabs mt-0" aria-label="Các phần của nhóm">
        {TABS.map((t) => (
          <Link key={t.key} href={tabHref(t.key)} aria-current={tab === t.key ? 'page' : undefined}>
            {t.label}{t.count ? <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 text-xs dark:bg-slate-800">{t.count}</span> : null}
            <LinkPending />
          </Link>
        ))}
      </nav>

      {tab === 'tong-quan' && (othersDelReqs.length > 0 || myDelReqs.length > 0) && (
        <section id="yeu-cau-xoa" className="card mb-5 scroll-mt-20 border-orange-300/60 dark:border-orange-900" aria-labelledby="yeu-cau-xoa-h">
          <h2 id="yeu-cau-xoa-h" className="mb-1 text-lg font-semibold">{othersDelReqs.length ? `Yêu cầu xóa chờ duyệt (${othersDelReqs.length})` : 'Yêu cầu xóa bạn đã gửi'}</h2>
          <p className="mb-3 text-sm muted">{othersDelReqs.length ? 'Đồng ý thì mục bị xóa hẳn, kể cả việc, lịch và thành viên bên trong không gian. Không hoàn tác được.' : 'Trưởng nhóm sẽ duyệt và trả lời qua thông báo.'}</p>
          <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
            {[...othersDelReqs, ...myDelReqs].map((r) => {
              const p = person.get(r.requester_id);
              const mine = r.requester_id === userId;
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    {mine ? <span className="font-semibold">Bạn</span> : <Link href={`/nguoi/${r.requester_id}`} className="font-semibold hover:underline">{p?.full_name || p?.email || 'Người dùng'}</Link>}
                    <span className="muted"> đề nghị xóa {DELETE_ITEM_LABEL[r.item_type]} </span>
                    <span className="font-medium">{r.item_title}</span>
                    <span className="muted"> · {fmtDateTime(r.created_at)}</span>
                    {r.reason && <p className="mt-1 rounded-lg bg-slate-100 px-2.5 py-1.5 dark:bg-slate-800">“{r.reason}”</p>}
                  </div>
                  {mine ? (
                    <form action={cancelDelete}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="group_id" value={group.id} />
                      <button className="btn-secondary px-3 py-1 text-xs">Rút yêu cầu</button>
                    </form>
                  ) : (
                    <form action={decideDelete} className="flex gap-2">
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="group_id" value={group.id} />
                      <button name="approve" value="1" className="btn px-3 py-1 text-xs">Đồng ý xóa</button>
                      <button name="approve" value="0" className="btn-secondary px-3 py-1 text-xs">Giữ lại</button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {tab === 'tong-quan' && (
        <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="min-w-0">
            {tasks?.length || subTasks.length ? <TaskProgress tasks={[...(tasks ?? []), ...subTasks]} name={anyName} groupId={group.id} canNudge={canNudge} /> : (
              <section className="card mb-4"><p className="text-sm muted">Nhóm chưa có đầu việc.{canAddTask ? ' Bấm "+ Tạo việc" để bắt đầu.' : ''}</p></section>
            )}
            {childIds.length > 0 && (
              <section className="card">
                <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Không gian sự kiện / việc chung</h2><Link href={tabHref('khong-gian')} className="link text-sm">Tất cả</Link></div>
                {spaces}
              </section>
            )}
            {shared && <div className="mt-5">{shared}</div>}
          </div>
          <div className="space-y-5">
            <section className="card">
              <div className="mb-2 flex items-center justify-between"><h2 className="text-lg font-semibold">Việc cần làm trước</h2><Link href={tabHref('viec')} className="link text-sm">{allOpen.length} việc mở</Link></div>
              <TaskList tasks={allOpen.slice(0, 5)} name={anyName} groupName={(gid) => (gid === group.id ? group.name : subPath(gid))} empty="Chưa có việc đang mở." me={userId} canEdit={canEditAny} people={peopleAny} />
            </section>
            <section className="card">
              <div className="mb-2 flex items-center justify-between"><h2 className="text-lg font-semibold">Lịch sắp tới</h2><Link href={tabHref('lich')} className="link text-sm">Mở</Link></div>
              {eventList}
              {subEventList && <><h3 className="mb-1 mt-3 text-sm font-semibold">Trong các không gian con</h3>{subEventList}</>}
            </section>
          </div>
        </div>
      )}

      {tab === 'viec' && (
        <div className="space-y-5">
        {branchErr ? (
          <section className="card"><p className="text-sm muted">Chưa bật sơ đồ việc: quản trị cần chạy SQL 20261230000001_so_do_viec.sql.</p></section>
        ) : (
          <>
            {canAddTask && (
              <details id="tao-so-do" data-hash-open className="card scroll-mt-20">
                <summary className="cursor-pointer font-semibold">+ Tạo cả sơ đồ <span className="text-sm font-normal muted">chọn loại có sẵn (dự trù, kiến tập, thanh toán đề cương…) hoặc tự nhập</span></summary>
                <div className="mt-4"><FlowBuilder groupId={group.id} people={memberOptions} self={isPersonal ? userId : undefined} branches={(branchRows ?? []).filter((b) => b.group_id === group.id)} templates={templates} /></div>
              </details>
            )}
            <section className="card">
              <h2 className="mb-1 text-lg font-semibold">Sơ đồ</h2>
              <p className="mb-4 text-sm muted">Mỗi nhánh là một việc lớn, đi từ trái sang phải. Đánh dấu vào ô vuông khi việc hoàn thành; bấm tên việc để xem chi tiết.{canEditTasks && ' Kéo thẻ việc thả vào nhánh khác để chuyển, thả cạnh một việc để đổi thứ tự.'}</p>
              <TaskFlow groupId={group.id} title={group.name} tasks={tasks ?? []} branches={(branchRows ?? []).filter((b) => b.group_id === group.id)} items={branchItems ?? []} procs={procs} canEdit={canEditTasks} canCheck={(t) => canEditTasks || t.assignee_id === userId} />
            </section>
          </>
        )}
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_360px]">
          <section className="card">
            <h2 className="mb-3 text-lg font-semibold">Đầu việc ({openTasks.length} đang mở)</h2>
            <TaskList tasks={openTasks} name={name} canDelete={canDeleteHere} empty="Chưa có việc đang mở." links={links} canNudge={canNudge} canAttach={canAttach} me={userId} canEdit={canEditTasks} people={editPeople} jira={jira} />
            {doneTasks.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm muted">Đã hoàn thành ({doneTasks.length})</summary>
                <TaskList tasks={doneTasks} name={name} canDelete={canDeleteHere} links={links} canAttach={canAttach} me={userId} canEdit={canEditTasks} people={editPeople} jira={jira} />
              </details>
            )}
          </section>
          {(canAddTask || (!canDeleteHere && Boolean(tasks?.length))) && (
            <div className="space-y-5">
              {!canDeleteHere && Boolean(tasks?.length) && (
                <details className="card">
                  <summary className="cursor-pointer list-none font-semibold">Đề nghị xóa việc thừa</summary>
                  <form action={requestDeleteForm} className="mt-3 space-y-2 text-sm">
                    <input type="hidden" name="group_id" value={group.id} />
                    <input type="hidden" name="type" value="task" />
                    <input type="hidden" name="tab" value="viec" />
                    <label className="block">
                      <span className="mb-1 block muted">Việc cần xóa</span>
                      <select name="item_id" required defaultValue="" className="input w-full">
                        <option value="" disabled>Chọn việc…</option>
                        {(tasks ?? []).filter((t) => !pendingDel.has(`task:${t.id}`)).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block muted">Lý do (không bắt buộc)</span>
                      <input name="reason" maxLength={500} className="input w-full" placeholder="Ví dụ: tạo trùng" />
                    </label>
                    <button className="btn-secondary">Gửi Trưởng nhóm duyệt</button>
                  </form>
                </details>
              )}
              {canAddTask && (
              <section id="tao-viec" data-hash-focus className="card scroll-mt-20 target:ring-2 target:ring-gold-500">
                <h2 className="mb-3 text-lg font-semibold">Tạo việc mới</h2>
                <TaskForm groupId={group.id} people={memberOptions} self={isPersonal ? userId : undefined} />
              </section>
              )}
              {canSub && !isPersonal && (
                <section className="card">
                  <h2 className="mb-1 text-lg font-semibold">Việc chung nhiều đơn vị</h2>
                  <p className="mb-3 text-sm muted">Việc cần nhiều phòng ban cùng làm: tạo một không gian chung, chọn các đơn vị cùng làm. Không gian tự hiện ở trang của từng đơn vị đó.</p>
                  <Link href={`${tabHref('khong-gian')}#tao-khong-gian`} className="btn-secondary">+ Tạo việc chung</Link>
                </section>
              )}
            </div>
          )}
        </div>
        {subFlows.length > 0 && (
          <div>
            <h2 className="text-lg font-semibold">Việc trong các không gian con ({subOpen.length} đang mở)</h2>
            <p className="text-xs muted">Mỗi không gian có sơ đồ và danh sách việc riêng. Giao việc mới, gắn sản phẩm trong trang của không gian đó.</p>
          </div>
        )}
        {subFlows.map(({ gid, path, all, open }) => {
          const p = progressOf(all);
          return (
            <details key={gid} className="card" open={open.length > 0}>
              <summary className="cursor-pointer font-semibold">{path} <span className="text-sm font-normal muted">còn {p.total - p.done} việc · xong {p.done}/{p.total}</span></summary>
              <Link href={`/nhom/${gid}?tab=viec`} className="link mt-1 inline-block text-sm">Mở trang không gian</Link>
              {!branchErr && <div className="mt-4"><TaskFlow groupId={gid} title={path} tasks={all} branches={(branchRows ?? []).filter((b) => b.group_id === gid)} items={branchItems ?? []} procs={procs} canEdit={subEditable.has(gid)} canCheck={(t) => subEditable.has(gid) || t.assignee_id === userId} /></div>}
              <h3 className="mb-1 mt-4 border-t border-slate-200 pt-4 font-semibold dark:border-slate-800">Đầu việc ({open.length} đang mở)</h3>
              <TaskList tasks={open} name={anyName} me={userId} jira={subJira} canEdit={canEditAny} people={peopleAny} empty="Chưa có việc đang mở." />
            </details>
          );
        })}
        </div>
      )}

      {tab === 'lich' && (
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_360px]">
          <div className="min-w-0 space-y-5">
            <section className="card"><h2 className="mb-2 text-lg font-semibold">Lịch của nhóm</h2>{eventList}</section>
            {subEventList && <section className="card"><h2 className="mb-1 text-lg font-semibold">Lịch trong các không gian con ({subEvents.length})</h2><p className="mb-2 text-sm muted">Sửa, xóa trong trang của từng không gian.</p>{subEventList}</section>}
          </div>
          {canAddTask && <section className="card"><h2 className="mb-3 text-lg font-semibold">Thêm lịch</h2><EventForm groupId={group.id} /></section>}
        </div>
      )}

      {tab === 'tai-lieu' && (
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_380px]">
          <div className="min-w-0 space-y-5">
            {canAttach && !group.archived_at && (
              <section className="card" aria-labelledby="tai-len-h">
                <h2 id="tai-len-h" className="mb-3 text-lg font-semibold">Tải tài liệu lên</h2>
                <GroupDropBox groupId={group.id} />
              </section>
            )}
            <section className="card" aria-labelledby="tai-lieu-h">
              <h2 id="tai-lieu-h" className="mb-1 text-lg font-semibold">Tài liệu của {isPersonal ? 'dự án' : 'không gian'} ({docs?.length ?? 0})</h2>
              <p className="mb-3 text-sm muted">{isPersonal ? 'Chỉ bạn xem được.' : 'Mọi thành viên của không gian xem và tải về được.'}</p>
              {docsErr ? (
                <p className="rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-800 dark:bg-orange-950 dark:text-orange-300">Chưa bật mục Tài liệu: quản trị cần chạy SQL 20261112800001_tai_lieu_khong_gian.sql.</p>
              ) : docs?.length ? (
                <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
                  {docs.map((d) => {
                    const href = d.file_path ? `/nhom/tep?p=${encodeURIComponent(d.file_path)}` : d.url!;
                    // Tên đã sửa (label khác tên tệp gốc) thì hiện tên đã sửa; còn lại hiện tên tệp như cũ.
                    const renamed = Boolean(d.label && d.file_name && d.label !== d.file_name.replace(/\.[^.]+$/, ''));
                    const title = (renamed ? d.label : d.file_name || d.label) || d.url!.replace(/^https:\/\//, '');
                    const canRemove = canEdit || d.created_by === userId;
                    return (
                      <li key={d.id} className="flex flex-wrap items-center gap-3 py-2.5">
                        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-xs font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">{d.file_path ? (d.file_name?.match(/\.([A-Za-z0-9]{1,5})$/)?.[1] ?? 'tệp') : '🔗'}</span>
                        <div className="min-w-0 flex-1">
                          <FileLink href={href} label={d.file_name || d.label} className="block truncate font-medium hover:underline">{title}</FileLink>
                          <div className="text-xs muted">{d.file_size != null ? `${fmtSize(d.file_size)} · ` : d.url ? 'Link · ' : ''}{name(d.created_by)} · {fmtDateTime(d.created_at)}</div>
                        </div>
                        {d.file_path && <a href={`${href}&tai=1`} className="text-xs link">Tải về</a>}
                        {canRemove && !group.archived_at && <DocEditButton id={d.id} groupId={group.id} current={d.label || d.file_name || ''} />}
                        {canRemove && (
                          <form action={deleteGroupDoc}>
                            <input type="hidden" name="id" value={d.id} />
                            <input type="hidden" name="group_id" value={group.id} />
                            <ConfirmButton message={`Gỡ “${title}” khỏi mục Tài liệu?${d.file_path ? ' Tệp sẽ bị xóa hẳn.' : ''}`} className="text-xs text-orange-700 hover:underline dark:text-orange-400">Gỡ</ConfirmButton>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="text-sm muted">Chưa có tài liệu.{canAttach && !group.archived_at ? ' Kéo thả tệp vào ô phía trên để tải lên.' : ''}</p>}
            </section>
            {subDocs.length > 0 && (
              <section className="card" aria-labelledby="tai-lieu-con-h">
                <h2 id="tai-lieu-con-h" className="mb-1 text-lg font-semibold">Tài liệu trong các không gian con ({subDocs.length})</h2>
                <p className="mb-3 text-sm muted">Tải lên, gỡ trong trang của từng không gian.</p>
                <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
                  {subDocs.map((d) => {
                    const href = d.file_path ? `/nhom/tep?p=${encodeURIComponent(d.file_path)}` : d.url!;
                    const title = d.file_name || d.label || d.url!.replace(/^https:\/\//, '');
                    return (
                      <li key={d.id} className="flex items-center gap-3 py-2.5">
                        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-xs font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">{d.file_path ? (d.file_name?.match(/\.([A-Za-z0-9]{1,5})$/)?.[1] ?? 'tệp') : '🔗'}</span>
                        <div className="min-w-0 flex-1">
                          <FileLink href={href} label={d.file_name || d.label} className="block truncate font-medium hover:underline">{title}</FileLink>
                          <div className="text-xs muted"><Link href={`/nhom/${d.group_id}?tab=tai-lieu`} className="link">{subPath(d.group_id)}</Link> · {d.file_size != null ? `${fmtSize(d.file_size)} · ` : d.url ? 'Link · ' : ''}{anyName(d.created_by)} · {fmtDateTime(d.created_at)}</div>
                        </div>
                        {d.file_path && <a href={`${href}&tai=1`} className="text-xs link">Tải về</a>}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
          <section className="card" aria-labelledby="drive-h">
            <h2 id="drive-h" className="mb-1 text-lg font-semibold">Drive chung</h2>
            <p className="mb-3 text-sm muted">Thư mục Google Drive dùng chung của {isPersonal ? 'dự án' : 'không gian'}. Quyền mở thư mục do Google Drive quản lý.</p>
            {group.drive_url ? (
              <FileLink href={group.drive_url} label="Drive chung" className="mb-3 flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 hover:border-brand-600 dark:border-slate-800 dark:hover:border-brand-300">
                <span aria-hidden>📁</span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{group.drive_url.replace(/^https:\/\//, '')}</span>
                <span className="text-xs link">Mở ↗</span>
              </FileLink>
            ) : !(canAttach && !group.archived_at) && <p className="text-sm muted">Chưa có link Drive chung.</p>}
            {canAttach && !group.archived_at && <DriveLinkForm key={group.drive_url ?? ''} groupId={group.id} current={group.drive_url ?? null} />}
          </section>
        </div>
      )}

      {tab === 'nckh' && nckh && <NckhGroup data={nckh} groupId={group.id} groupName={group.name} />}
      {tab === 'khong-gian' && shared && <div className="mb-5">{shared}</div>}
      {tab === 'khong-gian' && (childIds.length > 0 || canSub) && (
        <section className="card" aria-labelledby="kgc-h">
          <h2 id="kgc-h" className="mb-1 text-lg font-semibold">Không gian sự kiện / việc chung ({childIds.length})</h2>
          <p className="mb-4 text-sm muted">Mỗi không gian chỉ gồm người tham gia, để giao việc, đôn đốc và gắn sản phẩm riêng.</p>
          {childIds.length > 0 && <div className="mb-4">{spaces}</div>}
          {canSub && (
            <details id="tao-khong-gian" data-hash-open className="scroll-mt-20">
              <summary className="btn-secondary cursor-pointer list-none">+ Tạo không gian / việc chung</summary>
              <SubgroupForm parentId={group.id} people={memberOptions} me={userId} units={group.kind === 'unit' ? unitOptions : []} />
            </details>
          )}
        </section>
      )}

      {tab === 'thanh-vien' && (
        <div className="space-y-5">
          {canManage && Boolean(joinReqs?.length) && (
            <section className="card border-gold-500/40" aria-labelledby="yeu-cau-h">
              <h2 id="yeu-cau-h" className="mb-1 text-lg font-semibold">Yêu cầu tham gia ({joinReqs!.length})</h2>
              <p className="mb-3 text-sm muted">Nhận: người xin được thêm vào nhóm với quyền mặc định; nếu xin một việc chưa có người phụ trách thì được giao luôn việc đó.</p>
              <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
                {joinReqs!.map((r) => {
                  const p = person.get(r.requester_id);
                  const task = r.task_id ? (tasks ?? []).find((t) => t.id === r.task_id) : null;
                  return (
                    <li key={r.id} className="flex flex-wrap items-center gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <Link href={`/nguoi/${r.requester_id}`} className="font-semibold hover:underline">{p?.full_name || p?.email || 'Người dùng'}</Link>
                        <span className="muted"> {task ? <>xin tham gia việc <span className="font-medium text-slate-900 dark:text-white">{task.title}</span></> : 'xin vào nhóm'} · {fmtDateTime(r.created_at)}</span>
                        <div className="text-xs muted">{[p?.position, p?.email].filter(Boolean).join(' · ')}</div>
                        {r.message && <p className="mt-1 rounded-lg bg-slate-100 px-2.5 py-1.5 dark:bg-slate-800">“{r.message}”</p>}
                      </div>
                      <form action={decideJoin} className="flex gap-2">
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="group_id" value={group.id} />
                        <button name="accept" value="1" className="btn px-3 py-1 text-xs">Nhận</button>
                        <button name="accept" value="0" className="btn-secondary px-3 py-1 text-xs">Từ chối</button>
                      </form>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <section id="thanh-vien" className="card">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Thành viên ({members?.length ?? 0})</h2>
            </div>
            {canManage && (
              <details className="mb-4">
                <summary className="btn cursor-pointer list-none">+ Mời hoặc thêm thành viên</summary>
                <div className="mt-3"><AddMemberForm groupId={group.id} canAssignRole={isLead} /></div>
              </details>
            )}
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {sortedMembers.map((m, i) => {
                const p = person.get(m.user_id);
                const formId = `m-${m.user_id}`;
                const canEditRow = canManage && (isLead || (!m.is_manager && !m.is_clerk));
                const display = p?.full_name || p?.email || 'Người dùng';
                const granted = EDIT_PERMS.filter(([k]) => m[k]).map(([, l]) => l);
                return (
                  <li key={`${m.user_id}-${m.is_manager}-${m.is_clerk}-${EDIT_PERMS.map(([k]) => (m[k] ? 1 : 0)).join("")}`} className="relative py-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <Avatar name={display} url={avatars.get(p?.avatar_path ?? '')} size={36} className={['bg-brand-600', 'bg-teal-600', 'bg-gold-600', 'bg-sky-700'][i % 4]} />
                      <div className="min-w-0 flex-1">
                        <Link href={`/nguoi/${m.user_id}`} className="font-semibold hover:underline">{display}</Link>
                        <div className="text-xs muted">{p?.email}{p ? ` · ${ROLE_LABEL[p.system_role]}` : ''}{p && !p.is_active ? ' · Đã khóa' : ''}</div>
                      </div>
                      {m.is_manager && <span className="chip bg-gold-50 text-gold-600 dark:bg-gold-600/15 dark:text-gold-500">Trưởng nhóm</span>}
                      {m.is_clerk && <span className="chip bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-100">Văn thư</span>}
                      <details className="group/perm w-full sm:w-auto">
                        <summary className="btn-secondary cursor-pointer list-none px-3 py-1 text-xs">{canEditRow ? 'Quyền' : `Quyền: ${m.is_manager ? 'đủ quyền' : granted.join(', ') || 'chỉ xem'}`}</summary>
                        <div className="mt-2 rounded-xl bg-slate-100 p-3 text-sm sm:absolute sm:right-8 sm:z-10 sm:w-[min(36rem,80vw)] sm:shadow-lg dark:bg-slate-800">
                          {canEditRow && (
                            <form id={formId} action={updateMember}>
                              <input type="hidden" name="group_id" value={group.id} />
                              <input type="hidden" name="user_id" value={m.user_id} />
                              {isLead && <input type="hidden" name="role_editable" value="1" />}
                            </form>
                          )}
                          <div className="flex flex-wrap gap-x-4 gap-y-2">
                            <label className="flex items-center gap-1.5"><input type="checkbox" name="is_manager" form={formId} defaultChecked={m.is_manager} disabled={!isLead || !canEditRow} />Trưởng nhóm</label>
                            <label className="flex items-center gap-1.5"><input type="checkbox" name="is_clerk" form={formId} defaultChecked={m.is_clerk} disabled={!isLead || !canEditRow} />Văn thư</label>
                            {EDIT_PERMS.map(([k, l]) => (
                              <label key={k} className="flex items-center gap-1.5"><input type="checkbox" name={k} form={formId} defaultChecked={m[k]} disabled={!canEditRow} />{l}</label>
                            ))}
                          </div>
                          {canEditRow && (
                            <div className="mt-3 flex items-center gap-3">
                              <button form={formId} className="btn px-3 py-1 text-xs">Lưu</button>
                              <form action={removeMember}>
                                <input type="hidden" name="group_id" value={group.id} />
                                <input type="hidden" name="user_id" value={m.user_id} />
                                <button className="text-xs text-orange-700 hover:underline dark:text-orange-400">Gỡ khỏi nhóm</button>
                              </form>
                            </div>
                          )}
                        </div>
                      </details>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs muted">Trưởng nhóm luôn có đủ quyền. Trưởng nhóm và Văn thư mời, thêm và gỡ thành viên; chỉ Trưởng nhóm bổ nhiệm hoặc gỡ Trưởng nhóm và Văn thư.</p>
          </section>

          {canManage && Boolean(invites?.length) && (
            <section className="card">
              <h2 className="mb-2 text-lg font-semibold">Lời mời chưa nhận ({invites!.length})</h2>
              <ul className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
                {invites!.map((i) => (
                  <li key={i.id} className="flex items-center justify-between py-2">
                    <span>{i.email}{i.is_manager ? ' · Trưởng nhóm' : i.is_clerk ? ' · Văn thư' : ''} <span className="muted">· hết hạn {fmtDateTime(i.expires_at)}</span></span>
                    <form action={cancelInvitation}>
                      <input type="hidden" name="id" value={i.id} />
                      <input type="hidden" name="group_id" value={group.id} />
                      <button className="text-xs text-orange-700 hover:underline dark:text-orange-400">Hủy lời mời</button>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {tab === 'thong-tin' && (
        <div className="grid items-start gap-5 lg:grid-cols-[1fr_380px]">
          <section className="card">
            <h2 className="mb-1 text-lg font-semibold">Hoạt động gần đây</h2>
            <p className="mb-3 text-xs muted">Tạo bởi {name(group.created_by)} lúc {fmtDateTime(group.created_at)} · Sửa lần cuối bởi {name(group.updated_by)} lúc {fmtDateTime(group.updated_at)}</p>
            {log?.length ? (
              <ul className="space-y-1.5 text-sm">
                {log.map((l) => (
                  <li key={l.id}><span className="muted">{fmtDateTime(l.at)}</span> · {name(l.actor_id)} {ACTION[l.action] ?? l.action} {ENTITY[l.entity_type] ?? l.entity_type}</li>
                ))}
              </ul>
            ) : <p className="text-sm muted">Chưa có hoạt động.</p>}
          </section>
          {(canManage || (canEdit && group.kind !== 'unit')) && (
            <div className="space-y-5">
              {group.kind !== 'unit' && !isPersonal && canEdit && !group.archived_at && <GroupUnitsForm groupId={group.id} units={unitOptions} selected={myUnits.map((u) => u.id)} />}
              {canManage && <EditGroupForm group={group} />}
              {canManage && (
              <form action={setArchived} className="card">
                <input type="hidden" name="id" value={group.id} />
                <input type="hidden" name="archive" value={group.archived_at ? '0' : '1'} />
                <p className="mb-2 text-sm muted">{group.archived_at ? 'Nhóm đang lưu trữ. Khôi phục để dùng lại.' : 'Lưu trữ nhóm khi không còn hoạt động. Dữ liệu không bị xóa.'}</p>
                <button className="btn-secondary">{group.archived_at ? 'Khôi phục nhóm' : 'Lưu trữ nhóm'}</button>
              </form>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

type DeleteRequest = { id: string; item_type: 'group' | 'task' | 'event'; item_id: string; item_title: string; reason: string | null; requester_id: string; created_at: string };
const DELETE_ITEM_LABEL: Record<DeleteRequest['item_type'], string> = { group: 'không gian', task: 'việc', event: 'lịch' };
const ACTION: Record<string, string> = { insert: 'thêm', update: 'sửa', delete: 'xóa', move: 'đổi loại' };
const ENTITY: Record<string, string> = { groups: 'thông tin nhóm', group_members: 'thành viên', invitations: 'lời mời', tasks: 'đầu việc', events: 'lịch', group_files: 'tài liệu' };
const fmtSize = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

// Mọi nhóm con, cháu… của một nhóm (theo danh bạ nhóm), không gồm chính nó.
function descendantsOf(root: string, rows: { id: string; parent_id: string | null }[]) {
  const kids = new Map<string, string[]>();
  for (const r of rows) if (r.parent_id) kids.set(r.parent_id, [...(kids.get(r.parent_id) ?? []), r.id]);
  const out: string[] = [];
  const seen = new Set([root]);
  const stack = [...(kids.get(root) ?? [])];
  while (stack.length && out.length < 500) {
    const x = stack.pop()!;
    if (seen.has(x)) continue;
    seen.add(x);
    out.push(x);
    stack.push(...(kids.get(x) ?? []));
  }
  return out;
}
