// Phần dùng chung của Tin nhắn ở trình duyệt: đọc, ghi thẳng Supabase bằng phiên của người dùng,
// quyền do RLS và các hàm chat_* kiểm tra (SQL 20261230300001_tin_nhan.sql).
import { createBrowserClient } from '@supabase/ssr';

export const CHAT_MAX_FILE = 50 * 1024 * 1024;
export const CHAT_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv,.jpg,.jpeg,.png,.webp,.gif,.zip,.rar';

export type ChatMessage = {
  id: string;
  thread_id: string;
  sender_id: string;
  body: string | null;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  req_status: 'mo' | 'xong' | null;
  req_group: string | null;
  req_dest: string | null;
  req_files: string[] | null;
  req_by: string | null;
  req_at: string | null;
  created_at: string;
  recalled_at: string | null;
};
export type ChatRow = {
  thread_id: string;
  kind: 'direct' | 'group';
  title: string | null;
  other_id: string | null;
  other_name: string | null;
  other_avatar: string | null;
  members: number;
  last_text: string | null;
  last_sender: string | null;
  last_at: string;
  unread: number;
};
export type ChatPerson = { id: string; full_name: string; email: string; unit: string | null; position: string | null; avatar_path: string | null };
export type ChatSpace = { id: string; name: string; path: string };

export const chatDb = () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

export async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await chatDb().rpc(name, args);
  if (error) throw error;
  return data as T;
}

export const chatError = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? '';
  if (/mime|not supported/i.test(m)) return 'Loại tệp này chưa được nhận (chỉ PDF, Word, Excel, PowerPoint, ảnh, CSV, ZIP, RAR).';
  if (/chat_|schema cache|bucket not found/i.test(m)) return 'Tính năng Tin nhắn chưa được bật trên máy chủ.';
  if (/row-level security|permission denied/i.test(m)) return 'Bạn không có quyền thực hiện thao tác này.';
  if (/failed to fetch|network/i.test(m)) return 'Mất kết nối mạng. Hãy thử lại.';
  return m || 'Đã có lỗi xảy ra.';
};

// Một số máy không khai loại tệp (RAR, Word…): đoán theo đuôi tệp, nếu không kho sẽ từ chối.
const MIME: Record<string, string> = {
  pdf: 'application/pdf', doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  odt: 'application/vnd.oasis.opendocument.text', ods: 'application/vnd.oasis.opendocument.spreadsheet', odp: 'application/vnd.oasis.opendocument.presentation',
  txt: 'text/plain', csv: 'text/csv', zip: 'application/zip', rar: 'application/vnd.rar',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif',
};

function safeFileName(name: string) {
  const base = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9._-]+/g, '_').replace(/_+/g, '_').replace(/\.{2,}/g, '.').replace(/^[._]+/, '');
  return (base || 'tep').slice(-120);
}

// Tải một tệp vào kho; prefix là phần đường dẫn mà quyền của kho cho phép.
export async function uploadTo(bucket: string, prefix: string, file: File) {
  const type = MIME[file.name.split('.').pop()?.toLowerCase() ?? ''] ?? file.type;
  const path = `${prefix}/${crypto.randomUUID()}/${safeFileName(file.name)}`;
  const { error } = await chatDb().storage.from(bucket).upload(path, new File([file], file.name, { type }), { contentType: type });
  if (error) throw new Error(`"${file.name}": ${chatError(error)}`);
  return { path, name: file.name.slice(0, 255), size: file.size };
}

export function checkFiles(files: File[]) {
  if (files.length > 20) return 'Mỗi lần gửi tối đa 20 tệp.';
  const big = files.find((f) => f.size > CHAT_MAX_FILE);
  if (big) return `"${big.name}" quá 50 MB. Tệp lớn hãy để trên Drive rồi gửi link.`;
  const empty = files.find((f) => f.size === 0);
  return empty ? `"${empty.name}" là tệp trống hoặc thư mục, không gửi được.` : null;
}

// Chép tệp trong chat vào mục Tài liệu của một không gian, không phải tải xuống rồi tải lên lại.
export async function saveToSpace(m: ChatMessage, groupId: string, label: string) {
  const sb = chatDb();
  const path = `${groupId}/${crypto.randomUUID()}/${m.file_path!.split('/').pop()}`;
  const { error } = await sb.storage.from('chat-files').copy(m.file_path!, path, { destinationBucket: 'group-files' });
  if (error) throw error;
  const { error: e2 } = await sb.from('group_files').insert({ group_id: groupId, label: label.trim().slice(0, 200) || null, file_path: path, file_name: m.file_name, file_size: m.file_size });
  if (e2) {
    await sb.storage.from('group-files').remove([path]);
    throw e2;
  }
}

// ---------------------------------------------------------------------------
// Theo dõi tin mới: một kênh Realtime chung cho cả trang. Người nghe nhận dòng tin vừa đổi, hoặc null khi
// cần đọc lại từ đầu (vừa nối lại, vừa quay lại tab). Kênh chưa nối được thì 15 giây đọc lại một lần.
// ---------------------------------------------------------------------------
type Listener = (row: ChatMessage | null) => void;
const listeners = new Set<Listener>();
let stop: (() => void) | null = null;

function start() {
  const sb = chatDb();
  let live = false;
  const emit = (row: ChatMessage | null) => listeners.forEach((fn) => fn(row));
  const channel = sb.channel('tin-nhan')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, (p) => emit('id' in p.new ? (p.new as ChatMessage) : null))
    // Vào kênh xong, máy chủ còn mất một lúc mới bắt đầu theo dõi bảng và báo bằng tin 'system'.
    // Tin gửi trong lúc đó không được đẩy tới, nên lúc này phải đọc lại.
    .on('system', {}, (p: { extension?: string; status?: string }) => {
      if (p.extension !== 'postgres_changes') return;
      live = p.status === 'ok';
      if (live) emit(null);
    });
  // Phải đưa phiên đăng nhập cho Realtime trước khi vào kênh, nếu không máy chủ coi là khách và không gửi nội dung tin.
  let closed = false;
  sb.realtime.setAuth().then(() => {
    if (!closed) channel.subscribe((status) => { if (status !== 'SUBSCRIBED') live = false; });
  });
  const wake = () => { if (document.visibilityState === 'visible') emit(null); };
  const timer = setInterval(() => { if (!live) wake(); }, 15000);
  document.addEventListener('visibilitychange', wake);
  return () => {
    closed = true;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', wake);
    sb.removeChannel(channel);
  };
}

export function onChat(fn: Listener) {
  listeners.add(fn);
  stop ??= start();
  return () => {
    listeners.delete(fn);
    if (!listeners.size) { stop?.(); stop = null; }
  };
}
