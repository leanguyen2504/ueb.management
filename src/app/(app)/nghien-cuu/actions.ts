'use server';

// Mọi lệnh chạy bằng phiên của người dùng, quyền do RLS kiểm tra. Nơi lưu: xem stores() ở lib/research.
// Bản gọn không có nút xóa: không dùng nữa thì chuyển trạng thái Tạm dừng.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { errText } from '@/lib/format';
import { getSession } from '@/lib/session';
import { FORMATS, SECTION_STATUS, STATUS, isUuid, stores } from '@/lib/research';
import type { FormState } from '@/components/FormMessage';

const EXPIRED = { error: 'Phiên đăng nhập đã hết, hãy đăng nhập lại.' };
const text = (fd: FormData, k: string, n: number) => String(fd.get(k) ?? '').trim().slice(0, n) || null;
const session = async () => {
  const s = await getSession();
  return s?.ctx?.is_active ? s : null;
};

type Store = Awaited<ReturnType<typeof stores>>[number]['db'];
type Res = PromiseLike<{ data: { id: string }[] | null; error: { message: string; code: string } | null }>;
// Thử nơi lưu chính trước, không có dòng nào thì tới công trình được mời.
async function updateFirst(supabase: Parameters<typeof stores>[0], run: (db: Store) => Res) {
  for (const { db } of await stores(supabase)) {
    const { data, error } = await run(db);
    if (error || data?.length) return { found: Boolean(data?.length), error };
  }
  return { found: false, error: null };
}

function readWork(fd: FormData): { error: string } | { row: Record<string, string | null> } {
  const title = String(fd.get('title') ?? '').trim();
  const status = String(fd.get('status') ?? 'idea'), deadline = text(fd, 'deadline', 10);
  if (title.length < 2 || title.length > 300) return { error: 'Tên công trình cần từ 2 đến 300 ký tự.' };
  if (!Object.hasOwn(STATUS, status)) return { error: 'Trạng thái không hợp lệ.' };
  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return { error: 'Hạn không hợp lệ.' };
  return { row: { title, status, deadline, research_question: text(fd, 'research_question', 4000) } };
}

export async function createWork(_: FormState, fd: FormData): Promise<FormState> {
  const r = readWork(fd);
  if ('error' in r) return r;
  const format = String(fd.get('format') ?? '');
  if (!Object.hasOwn(FORMATS, format)) return { error: 'Hãy chọn dạng công trình.' };
  const s = await session();
  if (!s) return EXPIRED;
  const id = crypto.randomUUID();
  const [{ db }] = await stores(s.supabase);
  const venue = text(fd, 'target_venue', 300);
  const { error } = await db.from('research_items').insert({
    id, owner_id: s.userId, format, ...r.row, target_venue: venue,
    // Cùng dạng với Kế hoạch nộp bài bên Common Workspace.
    targets: venue ? [{ id: crypto.randomUUID(), rank: 1, status: 'planned', name: venue, ...(r.row.deadline ? { planned_date: r.row.deadline } : {}) }] : [],
  });
  if (error) return { error: errText(error) };
  const { error: e2 } = await db.from('research_sections').insert(FORMATS[format].sections.map((x) => ({ ...x, research_id: id, created_by: s.userId })));
  revalidatePath('/nghien-cuu');
  if (e2) return { error: `Đã tạo công trình nhưng chưa tạo được khung soạn: ${errText(e2)}` };
  redirect(`/nghien-cuu/${id}`);
}

export async function updateWork(_: FormState, fd: FormData): Promise<FormState> {
  const id = fd.get('id');
  if (!isUuid(id)) return { error: 'Công trình không hợp lệ.' };
  const r = readWork(fd);
  if ('error' in r) return r;
  const s = await session();
  if (!s) return EXPIRED;
  const values = { ...r.row, notes: text(fd, 'notes', 8000) };
  const { found, error } = await updateFirst(s.supabase, (db) => db.from('research_items').update(values).eq('id', id).select('id'));
  if (error) return { error: errText(error) };
  if (!found) return { error: 'Chỉ chủ công trình sửa được thông tin này.' };
  revalidatePath('/nghien-cuu', 'layout');
  return { ok: 'Đã lưu.' };
}

export async function saveSection(_: FormState, fd: FormData): Promise<FormState> {
  const id = fd.get('id'), work = fd.get('work'), at = String(fd.get('updated_at') ?? ''), status = String(fd.get('status') ?? '');
  if (!isUuid(id) || !isUuid(work) || !at || !Object.hasOwn(SECTION_STATUS, status)) return { error: 'Dữ liệu không hợp lệ.' };
  const s = await session();
  if (!s) return EXPIRED;
  // Trình duyệt gửi xuống dòng dạng \r\n; bên Common Workspace dùng \n.
  const content = String(fd.get('content') ?? '').replace(/\r\n/g, '\n');
  // Chỉ ghi khi chưa ai sửa từ lúc mở trang, để không đè bài đang soạn bên Common Workspace.
  const { found, error } = await updateFirst(s.supabase, (db) => db.from('research_sections').update({ content, status }).eq('id', id).eq('updated_at', at).select('id'));
  if (error) return { error: errText(error) };
  if (!found) return { error: 'Chưa lưu: mục này vừa được sửa ở nơi khác, hoặc bạn không có quyền sửa. Hãy chép lại phần vừa viết rồi tải lại trang.' };
  revalidatePath('/nghien-cuu', 'layout');
  return { ok: 'Đã lưu.' };
}
