// Thứ tự việc dùng chung cho mọi danh sách và Gantt, cùng quy tắc với Common Workspace
// (common-workspace/app/task-order.js): quan trọng và gấp lên đầu, việc đã xong xuống cuối.
import type { Task } from '@/lib/types';

type T = Pick<Task, 'status' | 'priority' | 'due_date'>;

const PRIO: Record<Task['priority'], number> = { urgent: 0, high: 1, normal: 2, low: 3 };
/** Hạn hôm nay, ngày mai hoặc ngày kia được tính là "gấp". */
const SOON_DAYS = 2;

export const TIER_LABEL = ['Quan trọng và gấp', 'Quan trọng', 'Gấp', 'Việc còn lại', 'Đã xong'] as const;

const plusDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** 0 = quan trọng và gấp (khẩn, quá hạn), 1 = quan trọng, 2 = gấp, 3 = còn lại, 4 = đã xong. */
export function taskTier(t: T, today: string): 0 | 1 | 2 | 3 | 4 {
  if (t.status === 'done') return 4;
  const overdue = !!t.due_date && t.due_date < today;
  const soon = !!t.due_date && t.due_date <= plusDays(today, SOON_DAYS);
  const important = t.priority === 'urgent' || t.priority === 'high';
  if (t.priority === 'urgent' || overdue || (important && soon)) return 0;
  if (important) return 1;
  return soon ? 2 : 3;
}

/** Cùng mức thì hạn sớm hơn đứng trước (chưa có hạn đứng sau), rồi tới độ ưu tiên. */
export function compareTasks(a: T, b: T, today: string) {
  const tier = taskTier(a, today) - taskTier(b, today);
  if (tier) return tier;
  if (a.due_date !== b.due_date) return !a.due_date ? 1 : !b.due_date ? -1 : a.due_date < b.due_date ? -1 : 1;
  return PRIO[a.priority] - PRIO[b.priority];
}

export const sortTasks = <X extends T>(list: X[], today: string) => [...list].sort((a, b) => compareTasks(a, b, today));
