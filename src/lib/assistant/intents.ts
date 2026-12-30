// Trợ lý công việc: hiểu câu hỏi bằng từ khóa cố định (giống trợ lý ở Common Workspace), không phải mô hình AI.
// Tệp này là hàm thuần, không gọi mạng. Câu không nhận ra thì nói rõ là chưa hiểu, không đoán.
import { boDau } from '@/lib/fold';

export type AnswerItem = { text: string; meta?: string; href?: string };
export type Answer = {
  title: string;
  period?: string;
  /** Đoạn trả lời bằng lời; khi `items` rỗng thì đây là câu trả lời chính. */
  text?: string;
  items: AnswerItem[];
  /** Số mục còn lại không hiện hết trong `items`. */
  more?: number;
  link?: { label: string; href: string };
  source: string;
};
export type Intent = 'faq' | 'today' | 'overdue' | 'approvals' | 'deadlines' | 'meetings' | 'procedure' | 'unknown';

export const SUGGESTIONS = ['Hôm nay tôi cần làm gì?', 'Việc nào quá hạn?', 'Tuần này có họp gì?', 'Mục nào chờ tôi duyệt?', 'Sắp tới có hạn gì?', 'Thủ tục tạm ứng thế nào?'];

/** Bỏ dấu, bỏ ký tự lạ, thêm khoảng trắng hai đầu để so khớp theo từ. */
export const fold = (s: string) => ` ${boDau(s).replace(/[^a-z0-9]+/g, ' ').trim()} `;
const has = (q: string, keys: string[]) => keys.some((k) => q.includes(` ${k} `));

// Câu trả lời cố định về cách dùng web, lấy từ trang Hướng dẫn sử dụng. Đổi ở trang đó thì sửa cả ở đây.
type Faq = { q: string; keys: string[]; a: string; link: { label: string; href: string } };
export const FAQ: Faq[] = [
  { q: 'Trợ lý này làm được gì?', keys: ['tro ly nay', 'tro ly la', 'tro ly lam', 'tro ly ai', 'tro ly cong viec', 'chatbot', 'co phai ai', 'tri tue nhan tao', 'ban la ai', 'ban lam duoc gi'],
    a: 'Trợ lý tra việc, lịch, mục chờ duyệt, quy trình hành chính và cách dùng web từ dữ liệu bạn được phép xem. Trợ lý chạy theo từ khóa cố định, không phải mô hình AI, không gửi dữ liệu ra ngoài và không tạo hay sửa gì.',
    link: { label: 'Mở Hướng dẫn sử dụng', href: '/huong-dan' } },
  { q: 'Làm sao thêm người vào nhóm?', keys: ['them nguoi', 'them thanh vien', 'moi thanh vien', 'moi dong nghiep', 'moi nguoi vao'],
    a: 'Mở nhóm, vào thẻ Thành viên, bấm Mời hoặc thêm thành viên và nhập email trường. Người chưa có tài khoản thì mời ở trang Mời đồng nghiệp trước (chỉ nhận email @vnu.edu.vn).',
    link: { label: 'Mở Mời đồng nghiệp', href: '/moi' } },
  { q: 'Làm sao tạo việc mới?', keys: ['tao viec', 'them viec', 'giao viec'],
    a: 'Bấm Tạo mới ở góc trên, chọn Việc mới, rồi ghi tên việc, hạn và người thực hiện.',
    link: { label: 'Tạo việc', href: '/viec#tao-viec' } },
  { q: 'Tôi không sửa được một việc, vì sao?', keys: ['khong sua duoc', 'quyen sua', 'sua viec'],
    a: 'Người được giao việc đổi được trạng thái và tiến độ. Sửa tên, hạn, mô tả hoặc người thực hiện cần quyền Sửa trong nhóm đó; hãy nhờ Trưởng nhóm hoặc Văn thư.',
    link: { label: 'Mở Nhóm và Dự án', href: '/nhom' } },
  { q: 'Ai xem được việc và tài liệu của tôi?', keys: ['ai xem duoc', 'ai thay', 'rieng tu', 'bao mat', 'quyen xem'],
    a: 'Mỗi tài khoản chỉ thấy chi tiết của nhóm mình tham gia. Việc trong mục Cá nhân, trang Jira của tôi, Thông tin CORE và Chấm công chỉ bạn xem được.',
    link: { label: 'Mở Hướng dẫn sử dụng', href: '/huong-dan' } },
  { q: 'Tệp nặng quá không tải lên được?', keys: ['tai len', 'tep nang', 'file nang', 'dung luong', 'upload'],
    a: 'Sản phẩm của việc nhận tệp tối đa 25 MB, tài liệu của nhóm tối đa 50 MB. Tệp lớn hơn hãy để trên Google Drive rồi dán link.',
    link: { label: 'Mở Hướng dẫn sử dụng', href: '/huong-dan' } },
  { q: 'Làm sao để người khác đặt lịch gặp tôi?', keys: ['trang dat lich', 'link dat lich', 'dat lich hen', 'dat lich gap'],
    a: 'Mở trang Đặt lịch, gửi link của bạn để người khác chọn giờ trống. Cuộc hẹn chỉ vào lịch khi bạn xác nhận.',
    link: { label: 'Mở Đặt lịch', href: '/dat-lich' } },
  { q: 'Cập nhật dữ liệu Jira thế nào?', keys: ['cap nhat jira', 'dong bo jira', 'ket noi jira'],
    a: 'Trang Jira của tôi dùng dữ liệu của lần cập nhật gần nhất. Bấm Cập nhật dữ liệu trên trang đó để lấy trạng thái mới.',
    link: { label: 'Mở Jira của tôi', href: '/jira' } },
  { q: 'Báo lỗi hoặc đề xuất tính năng ở đâu?', keys: ['bao loi', 'bao cao loi', 'de xuat tinh nang', 'gop y'],
    a: 'Bấm Báo cáo lỗi / Đề xuất ở cuối thanh bên hoặc trong menu Tài khoản. Quản trị hệ thống sẽ nhận thông báo.',
    link: { label: 'Mở Báo cáo lỗi / Đề xuất', href: '/bao-loi' } },
];

export function matchFaq(question: string): Faq | null {
  const q = fold(question);
  let best: Faq | null = null;
  let score = 0;
  for (const f of FAQ) {
    const s = f.keys.filter((k) => q.includes(` ${k} `)).reduce((n, k) => n + k.split(' ').length, 0);
    if (s > score) { best = f; score = s; }
  }
  return best;
}

const PROCEDURE_KEYS = [
  'thu tuc', 'quy trinh', 'bieu mau', 'mau don', 'van ban', 'quyet dinh', 'huong dan', 'ho so', 'du tru', 'tam ung', 'thanh toan', 'quyet toan',
  'hop dong', 'thue xe', 'di cong tac', 'cong tac phi', 'nghi phep', 'nghi viec', 'lam them gio', 'cham cong', 'nang luong', 'thinh giang',
  'bao cao vien', 'coi thi', 'de tai', 'hpt', 'hrm', 'vnu office',
];

export function detectIntent(question: string): Intent {
  // "hợp đồng", "tổng hợp"… bỏ dấu cũng thành "hop": loại ra trước khi tìm chữ "họp".
  const q = fold(question);
  const noHop = q.replace(/ hop (dong|le|ly|tac|phan) /g, ' ').replace(/ (tong|phu|ket|truong) hop /g, ' ');
  if (matchFaq(question)) return 'faq';
  if (has(q, ['qua han', 'tre han', 'bi tre', 'cham han'])) return 'overdue';
  if (has(q, ['cho duyet', 'can duyet', 'toi duyet', 'cho toi', 'phe duyet cua toi', 'cho xac nhan'])) return 'approvals';
  if (has(q, PROCEDURE_KEYS)) return 'procedure';
  if (has(noHop, ['hop', 'cuoc hop', 'lich', 'su kien'])) return 'meetings';
  if (has(q, ['sap toi', 'sap den han', 'han gi', 'deadline', 'moc', 'den han', 'thang nay'])) return 'deadlines';
  if (has(q, ['hom nay', 'can lam', 'viec cua toi', 'lam gi'])) return 'today';
  if (has(q, ['tuan nay', 'tuan sau', 'ngay mai'])) return 'meetings';
  return 'unknown';
}

/** Khoảng ngày cho câu hỏi về lịch: [offset đầu, offset cuối] tính từ hôm nay, cả hai đầu đều gồm. */
export function meetingSpan(question: string, weekday: number): { from: number; to: number } {
  const q = fold(question);
  const toSunday = (7 - weekday) % 7; // weekday: 0 = Chủ nhật
  if (has(q, ['ngay mai'])) return { from: 1, to: 1 };
  if (has(q, ['tuan sau', 'tuan toi'])) return { from: toSunday + 1, to: toSunday + 7 };
  if (has(q, ['tuan nay'])) return { from: 0, to: toSunday };
  if (has(q, ['hom nay'])) return { from: 0, to: 0 };
  return { from: 0, to: 7 };
}

// ---- Tìm quy trình, văn bản ----

const FILLER = /\b(thu tuc|quy trinh|ho so|bieu mau|van ban|quyet dinh|huong dan|nhu the nao|the nao|ra sao|lam sao|can nhung gi|can gi|gom nhung gi|gom gi|la gi|o dau|cho toi|toi muon|muon|toi can|bao lau|bao gio|khi nao|xin|cac|nhung|cua|ve|de|cho|toi|minh|lam|gi|co|khong|a|nhe|voi)\b/g;
// Từ đơn đủ rõ để tìm một mình.
const SOLO = new Set(['hpt', 'core', 'hrm', 'jira', 'nckh', 'drive', 'email']);

/** Cụm hai từ liền nhau của câu hỏi (đã bỏ từ đệm), hoặc số văn bản, tên riêng một từ. */
export function searchTerms(question: string): string[] {
  const terms = new Set<string>();
  // Từ đệm thay bằng dấu ngắt, để không ghép hai từ vốn không đứng cạnh nhau.
  for (const part of fold(question).trim().replace(FILLER, '|').split('|')) {
    const w = part.trim().split(/\s+/).filter(Boolean);
    w.forEach((x, i) => {
      if (SOLO.has(x) || /^\d{3,5}$/.test(x)) terms.add(x);
      if (i) terms.add(`${w[i - 1]} ${x}`);
    });
  }
  return [...terms];
}

/** Điểm khớp: trúng tên tính 3 (thêm 1 nếu tên mở đầu bằng cụm đó), trúng phần mô tả tính 1. */
export function matchScore(terms: string[], title: string, body = ''): number {
  const t = fold(title);
  const b = fold(body);
  return terms.reduce((n, k) => n + (t.startsWith(` ${k} `) ? 4 : t.includes(` ${k} `) ? 3 : b.includes(` ${k} `) ? 1 : 0), 0);
}
