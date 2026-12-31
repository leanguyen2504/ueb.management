// Trợ lý công việc: hiểu câu hỏi bằng từ khóa cố định (giống trợ lý ở Common Workspace), không phải mô hình AI.
// Tệp này là hàm thuần, không gọi mạng. Câu không nhận ra thì nói rõ là chưa hiểu, không đoán.
import { boDau } from '@/lib/fold';
import { TOPICS, type Qa } from '@/lib/guide';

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
  /** Câu hỏi nên hỏi tiếp, bấm là hỏi luôn. */
  asks?: string[];
  source: string;
};
export type Intent = 'guide' | 'today' | 'overdue' | 'approvals' | 'deadlines' | 'meetings' | 'procedure' | 'unknown';

export const SUGGESTIONS = ['Hôm nay tôi cần làm gì?', 'Việc nào quá hạn?', 'Tuần này có họp gì?', 'Mục nào chờ tôi duyệt?', 'Sắp tới có hạn gì?', 'Thủ tục tạm ứng thế nào?'];

/** Bỏ dấu, bỏ ký tự lạ, thêm khoảng trắng hai đầu để so khớp theo từ. */
export const fold = (s: string) => ` ${boDau(s).replace(/[^a-z0-9]+/g, ' ').trim()} `;
const has = (q: string, keys: string[]) => keys.some((k) => q.includes(` ${k} `));

// ---- Cách dùng web: tìm trong src/lib/guide.ts, cùng nguồn với trang Hướng dẫn sử dụng ----

export type GuideHit = Qa & { points?: string[]; topic: string };
const pairs = (s: string) => {
  const w = fold(s).trim().split(' ');
  return w.slice(1).map((x, i) => `${w[i]} ${x}`);
};
const SHORT = new Set(['viec', 'lich', 'hop', 'hom nay']); // tên mục trùng với câu hỏi về dữ liệu, phải gọi rõ là "mục Việc"
const INDEX = TOPICS.flatMap((t) => t.qa.map((x) => {
  const name = fold(t.title).trim();
  const own = [`muc ${name}`, `trang ${name}`, `the ${name}`];
  if (!SHORT.has(name)) own.push(...['la gi', 'lam gi', 'co gi', 'dung de', 'dung the nao', 'o dau'].map((k) => `${name} ${k}`), `cach dung ${name}`, `dung ${name}`);
  const keys = 'points' in x ? own : x.keys ?? [];
  return { hit: { ...x, topic: t.title } as GuideHit, full: fold(x.q), name: 'points' in x && !SHORT.has(name) ? ` ${name} ` : null, keys,
    strong: new Set([x.q, ...keys].flatMap(pairs)), weak: new Set(pairs(`${x.a} ${x.points?.join(' ') ?? ''}`)) };
}));

/** Câu khớp chắc chắn: đúng nguyên câu mẫu, đúng tên mục, hoặc trúng cụm từ khóa. */
export function matchGuide(question: string): GuideHit | null {
  const q = fold(question);
  const exact = INDEX.find((e) => e.full === q || e.name === q);
  if (exact) return exact.hit;
  let best: GuideHit | null = null;
  let score = 0;
  for (const e of INDEX) {
    const s = e.keys.filter((k) => q.includes(` ${k} `)).reduce((n, k) => n + k.split(' ').length, 0);
    if (s > score) { best = e.hit; score = s; }
  }
  return best;
}

/** Các câu gần nghĩa nhất, dùng khi không khớp chắc chắn. Cụm hai từ trúng câu hỏi tính 2, trúng câu trả lời tính 1. */
export function nearGuide(question: string): { hit: GuideHit; score: number }[] {
  const terms = searchTerms(question).filter((t) => t.includes(' '));
  return INDEX.map((e) => ({ hit: e.hit, score: terms.reduce((n, t) => n + (e.strong.has(t) ? 2 : e.weak.has(t) ? 1 : 0), 0) }))
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
}

/** Ba câu kế tiếp cùng chủ đề, để người mới hỏi tiếp. */
export function relatedAsks(hit: GuideHit): string[] {
  const qa = TOPICS.find((t) => t.title === hit.topic)?.qa ?? [];
  const at = qa.findIndex((x) => x.q === hit.q);
  return [...qa.slice(at + 1), ...qa.slice(0, Math.max(at, 0))].slice(0, 3).map((x) => x.q);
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
  // "Tuần này tôi có lịch dạy nào" là hỏi dữ liệu; "tạo lịch dạy tuần này thế nào" là hỏi cách dùng.
  const when = has(q, ['hom nay', 'ngay mai', 'tuan nay', 'tuan sau', 'tuan toi', 'thang nay']);
  const how = has(q, ['lam sao', 'the nao', 'cach', 'o dau', 'vi sao', 'tai sao', 'sao', 'duoc khong', 'khong duoc', 'la gi', 'muon', 'lam gi de', 'dung de']);
  const hit = matchGuide(question);
  if (hit && (!when || how || fold(hit.q) === q)) return 'guide';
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
