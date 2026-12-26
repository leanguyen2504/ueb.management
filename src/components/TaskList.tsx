import { Fragment } from 'react';
import Link from 'next/link';
import { TaskDropBox } from '@/components/TaskDropBox';
import { FileLink } from '@/components/FileLink';
import { TaskJiraBox } from '@/components/TaskJiraBox';
import type { JiraBrief } from '@/lib/jira/brief';
import { jiraUrl } from '@/lib/meeting-rules';
import { deleteOrRequestTask, deleteTask, deleteTaskLink, nudgeTask } from '@/lib/work';
import { ConfirmButton } from '@/components/ConfirmButton';
import { TaskEditButton, type Option } from '@/components/WorkForms';
import { TaskStatusForm } from '@/components/TaskStatusForm';
import { fmtDate, vnDay } from '@/lib/format';
import { taskTier, TIER_LABEL } from '@/lib/task-order';
import { TASK_PRIORITY_LABEL, repeatText, type Task, type TaskLink } from '@/lib/types';

const PRIORITY_CLASS: Record<Task['priority'], string> = {
  low: '',
  normal: '',
  high: 'border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-300',
  urgent: 'border-orange-300 text-orange-700 dark:border-orange-700 dark:text-orange-300',
};

// Mô tả nhập từ kế hoạch thường có "Người phụ trách: … · Phối hợp: …": tách ra để hiện
// thành "Bên phụ trách", "Bên phối hợp" cạnh hạn, phần còn lại giữ làm mô tả.
function splitRoles(description: string | null) {
  let lead = '';
  let support = '';
  const rest: string[] = [];
  for (const seg of (description ?? '').split(/\s+·\s+|\n+/)) {
    const m = seg.match(/^\s*(người phụ trách|bên phụ trách|phụ trách|phối hợp|bên phối hợp)\s*:\s*(.+?)\.?\s*$/iu);
    if (m && /phụ trách/i.test(m[1]) && !lead) lead = m[2];
    else if (m && /phối hợp/i.test(m[1]) && !support) support = m[2];
    else if (seg.trim()) rest.push(seg.trim());
  }
  return { lead, support, rest };
}

// Danh sách việc; nút đổi trạng thái chỉ là giao diện, cơ sở dữ liệu kiểm tra quyền.
export function TaskList({
  tasks,
  name,
  groupName,
  canDelete = false,
  empty = 'Chưa có việc nào.',
  links,
  canNudge = false,
  canAttach = false,
  me,
  showProgress = false,
  deleteState,
  back,
  canEdit,
  people,
  projects,
  jira,
  tiers = false,
}: {
  tasks: Task[];
  name: (id: string | null) => string;
  groupName?: (id: string) => string;
  canDelete?: boolean;
  empty?: string;
  /** Sản phẩm (link Drive) theo việc; có thì hiện phần sản phẩm. */
  links?: Map<string, TaskLink[]>;
  canNudge?: boolean;
  /** Có quyền gắn sản phẩm cho mọi việc trong nhóm (người được giao luôn gắn được). */
  canAttach?: boolean;
  me?: string;
  /** Hiện ô % tiến độ cạnh trạng thái (trang Việc). */
  showProgress?: boolean;
  /** Nút xóa trên từng dòng (trang Việc): xóa ngay, đề nghị Trưởng nhóm xóa, hoặc đang chờ duyệt. */
  deleteState?: (t: Task) => 'delete' | 'request' | 'pending' | null;
  /** Trang quay về sau khi xóa hoặc gửi đề nghị. */
  back?: string;
  /** Ai được sửa thông tin việc (quyền Sửa của nhóm); cơ sở dữ liệu kiểm tra lại. */
  canEdit?: boolean | ((t: Task) => boolean);
  /** Thành viên để đổi người thực hiện, theo từng việc; không có thì không hiện ô đó. */
  people?: Option[] | ((t: Task) => Option[] | undefined);
  /** Dự án cá nhân để chuyển việc (chỉ việc trong mục Cá nhân). */
  projects?: (t: Task) => Option[] | undefined;
  /** Chia mục theo mức: Quan trọng và gấp, Quan trọng, Gấp, Việc còn lại (danh sách đã xếp bằng sortTasks). */
  tiers?: boolean;
  /** Ô mã Jira: thông tin đối chiếu từ Jira của tôi, địa chỉ Jira, ai được gắn mã. */
  jira?: { briefs: Map<string, JiraBrief>; base: string | null; canSet: (t: Task) => boolean };
}) {
  if (!tasks.length) return <p className="text-sm muted">{empty}</p>;
  const today = vnDay();
  return (
    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
      {tasks.map((t, i) => {
        const overdue = t.due_date && t.status !== 'done' && t.due_date < today;
        const roles = splitRoles(t.description);
        const tier = taskTier(t, today);
        const jiraBox = jira && (t.jira_key || jira.canSet(t)) ? (
          <TaskJiraBox
            taskId={t.id}
            jiraKey={t.jira_key ?? null}
            href={t.jira_key ? t.jira_url || jiraUrl(jira.base, t.jira_key) : null}
            brief={t.jira_key ? jira.briefs.get(t.jira_key) ?? null : null}
            canEdit={jira.canSet(t)}
            base={jira.base}
          />
        ) : null;
        return (
          <Fragment key={`${t.id}:${t.status}:${t.progress}`}>
          {tiers && (i === 0 || tier !== taskTier(tasks[i - 1], today)) && (
            <li className={`pb-1.5 pt-4 text-xs font-semibold first:pt-0 ${tier === 0 ? 'text-red-700 dark:text-red-300' : 'muted'}`}>{TIER_LABEL[tier]}</li>
          )}
          {/* Tên và thông tin bên trái, nút bên phải cùng dòng; điện thoại thì nút xuống dòng dưới. */}
          <li className="flex flex-wrap items-start gap-x-3 gap-y-1.5 py-2.5">
            <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
              <div className={`font-medium leading-snug ${t.status === 'done' ? 'line-through muted' : ''}`}>{t.title}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs muted">
                {/* Điều cần biết trước: hạn, mức ưu tiên. Không nhắc lại tên khi việc là của chính người xem. */}
                {t.due_date && <span className={overdue ? 'font-semibold text-orange-600 dark:text-orange-400' : ''}>Hạn {t.due_time ? `${t.due_time.slice(0, 5)} ` : ''}{fmtDate(t.due_date)}{overdue ? ' (quá hạn)' : ''}</span>}
                {t.priority !== 'normal' && <span className={`chip ${PRIORITY_CLASS[t.priority]}`}>{TASK_PRIORITY_LABEL[t.priority]}</span>}
                {groupName && <Link href={`/nhom/${t.group_id}`} className="hover:underline">{groupName(t.group_id)}</Link>}
                {(roles.lead || (t.assignee_id && t.assignee_id !== me)) && <span>Bên phụ trách: {roles.lead || name(t.assignee_id)}</span>}
                {roles.support && <span>Bên phối hợp: {roles.support}</span>}
                {t.start_date && t.start_date > today && <span>Bắt đầu {fmtDate(t.start_date)}</span>}
                {t.repeat_rule && <span className="chip" title="Hoàn thành thì tự tạo lần kế tiếp">↻ {repeatText(t, fmtDate)}</span>}
                {t.progress != null && t.status !== 'done' && !showProgress && (
                  <span className="flex items-center gap-1.5" title="Tiến độ">
                    <span className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><span className="block h-full bg-brand-600 dark:bg-brand-300" style={{ width: `${t.progress}%` }} /></span>
                    <span className="tabular-nums">{t.progress}%</span>
                  </span>
                )}
                {!t.jira_key && jiraBox}
              </div>
              {t.jira_key && jiraBox}
              {roles.rest.length > 0 && <TaskNote lines={roles.rest} />}
              {links && <TaskLinks task={t} links={links.get(t.id) ?? []} canAttach={canAttach || t.assignee_id === me} me={me} />}
            </div>
            {canNudge && t.assignee_id && t.status !== 'done' && t.assignee_id !== me && (
              <form action={nudgeTask}>
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="group_id" value={t.group_id} />
                <button className={`btn-secondary px-2 py-1 text-xs ${overdue ? 'border-orange-300 text-orange-700 dark:border-orange-700 dark:text-orange-300' : ''}`} title="Gửi thông báo nhắc người được giao">Đôn đốc</button>
              </form>
            )}
            <TaskStatusForm id={t.id} status={t.status} progress={t.progress ?? null} showProgress={showProgress} />
            {deleteState && (() => {
              const st = deleteState(t);
              if (st === 'pending') return <span className="chip px-2 py-1 text-xs" title="Đã gửi đề nghị xóa, chờ Trưởng nhóm duyệt">Chờ duyệt xóa</span>;
              if (!st) return null;
              return (
                <form action={deleteOrRequestTask}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="group_id" value={t.group_id} />
                  {back && <input type="hidden" name="back" value={back} />}
                  <ConfirmButton
                    className="px-2 py-1 text-xs text-orange-600 hover:underline dark:text-orange-400"
                    title={st === 'delete' ? 'Xóa hẳn việc này' : 'Gửi Trưởng nhóm duyệt xóa việc này'}
                    message={st === 'delete' ? `Xóa hẳn việc “${t.title}”? Không hoàn tác được.` : `Gửi Trưởng nhóm đề nghị xóa việc “${t.title}”?`}
                  >
                    {st === 'delete' ? 'Xóa' : 'Đề nghị xóa'}
                  </ConfirmButton>
                </form>
              );
            })()}
            {!deleteState && canDelete && (
              <form action={deleteTask}>
                <input type="hidden" name="id" value={t.id} />
                <button className="px-2 py-1 text-xs text-orange-600 hover:underline dark:text-orange-400">Xóa</button>
              </form>
            )}
            {(typeof canEdit === 'function' ? canEdit(t) : canEdit) && (
              <TaskEditButton task={t} people={typeof people === 'function' ? people(t) : people} projects={projects?.(t)} />
            )}
          </li>
          </Fragment>
        );
      })}
    </ul>
  );
}

// Mô tả dài thu gọn còn 2 dòng, bấm để xem đủ, mỗi ý một dòng.
function TaskNote({ lines }: { lines: string[] }) {
  const text = lines.join(' · ');
  if (text.length <= 160) return <p className="mt-1 text-sm">{text}</p>;
  return (
    <details className="group mt-1 text-sm">
      <summary className="list-none cursor-pointer">
        <span className="line-clamp-2 group-open:hidden">{text}</span>
        <span className="text-xs text-brand-600 hover:underline dark:text-brand-300"><span className="group-open:hidden">Xem thêm</span><span className="hidden group-open:inline">Thu gọn</span></span>
      </summary>
      <div className="mt-1 space-y-1">{lines.map((l, i) => <p key={i}>{l}</p>)}</div>
    </details>
  );
}

function TaskLinks({ task, links, canAttach, me }: { task: Task; links: TaskLink[]; canAttach: boolean; me?: string }) {
  if (!links.length && !canAttach) return null;
  const notes = links.filter((l) => l.body && !l.url && !l.file_path);
  const files = links.filter((l) => !notes.includes(l));
  return (
    <div className="mt-1.5 text-sm">
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {files.map((l) => (
            <li key={l.id} className="chip flex items-center gap-1">
              <FileLink href={l.url ?? `/viec/tep?p=${encodeURIComponent(l.file_path ?? '')}`} label={l.file_name || l.label} className="text-brand-600 hover:underline dark:text-brand-100">📎 {l.label || l.file_name || 'Sản phẩm'}</FileLink>
              {l.file_path && <a href={`/viec/tep?p=${encodeURIComponent(l.file_path)}&tai=1`} className="text-xs muted hover:underline" title="Tải về">{l.file_size != null ? mb(l.file_size) : ''} ⤓</a>}
              {(l.created_by === me || canAttach) && <RemoveLink id={l.id} groupId={task.group_id} />}
            </li>
          ))}
        </ul>
      )}
      {notes.map((l) => (
        <div key={l.id} className="mt-1 flex items-start gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-slate-800/60">
          <p className="flex-1 whitespace-pre-line">📝 {l.body}</p>
          {(l.created_by === me || canAttach) && <RemoveLink id={l.id} groupId={task.group_id} />}
        </div>
      ))}
      {canAttach && <TaskDropBox taskId={task.id} groupId={task.group_id} />}
    </div>
  );
}

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(n < 1024 * 1024 ? 2 : 1)} MB`;

function RemoveLink({ id, groupId }: { id: string; groupId: string }) {
  return (
    <form action={deleteTaskLink}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="group_id" value={groupId} />
      <button className="text-xs text-orange-600 dark:text-orange-400" aria-label="Gỡ sản phẩm">×</button>
    </form>
  );
}
