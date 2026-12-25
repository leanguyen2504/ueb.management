// Thời khóa biểu nháp theo học kỳ: đọc bảng dán từ Excel, Word, cổng đào tạo; tìm lớp trùng giờ.
// Hàm thuần, chạy được cả trên máy chủ lẫn trình duyệt.

export const TKB_KINDS = { tro_giang: 'Trợ giảng', tham_gia: 'Tham gia lớp', giang_day: 'Giảng dạy', khac: 'Lịch khác' } as const;
export type TkbKind = keyof typeof TKB_KINDS;
export const DAY_LABEL: Record<number, string> = { 2: 'Thứ 2', 3: 'Thứ 3', 4: 'Thứ 4', 5: 'Thứ 5', 6: 'Thứ 6', 7: 'Thứ 7', 8: 'Chủ nhật' };
export const TKB_MAX = 1000; // số dòng tối đa của một kỳ (bằng giới hạn một lần đọc của Supabase)

export type TkbInput = {
  title: string;
  course_code: string | null;
  class_code: string | null;
  lecturer: string | null;
  weekday: number | null;
  starts: string | null; // "HH:MM"
  ends: string | null;
  room: string | null;
  weeks: string | null;
  note: string | null;
  kind: TkbKind | null;
};
export type TkbRow = TkbInput & { id: string };

/* ---------- Học kỳ ---------- */
const TERM_RE = /^(\d{4})-(\d{4})-([123])$/;
export const isTerm = (v: unknown): v is string => {
  const m = typeof v === 'string' ? v.match(TERM_RE) : null;
  return !!m && Number(m[2]) === Number(m[1]) + 1;
};
export function termLabel(term: string) {
  const m = term.match(TERM_RE);
  return m ? `${m[3] === '3' ? 'Học kỳ hè' : m[3] === '2' ? 'Học kỳ II' : 'Học kỳ I'} · ${m[1]}–${m[2]}` : term;
}
// Kỳ đang cần xếp lịch: từ tháng 12 đã tính là học kỳ II, từ tháng 6 là kỳ hè, từ tháng 8 là học kỳ I.
export function defaultTerm(today: string) {
  const [y, m] = today.split('-').map(Number);
  if (m === 12) return `${y}-${y + 1}-2`;
  if (m >= 8) return `${y}-${y + 1}-1`;
  return `${y - 1}-${y}-${m >= 6 ? 3 : 2}`;
}
export function termOptions(today: string, extra: string[]) {
  const y = Number(defaultTerm(today).slice(0, 4));
  const all = [y - 1, y, y + 1].flatMap((a) => [1, 2, 3].map((k) => `${a}-${a + 1}-${k}`));
  return [...new Set([...all, ...extra.filter(isTerm)])].sort();
}

/* ---------- Đọc từng ô ---------- */
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
const pad = (n: number) => String(n).padStart(2, '0');
export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

// Tiết 1 = 07:00, tiết 6 = 13:00, mỗi tiết 50 phút, cách nhau 10 phút (khung giờ thường dùng, trang có ghi rõ để người dùng đối chiếu).
export const PERIOD_NOTE = 'Tiết 1 = 07:00, tiết 6 = 13:00, mỗi tiết 50 phút, nghỉ 10 phút';
const periodHour = (n: number) => (n <= 5 ? 6 + n : 7 + n);
export const periodTimes = (a: number, b: number) => ({ starts: `${pad(periodHour(a))}:00`, ends: `${pad(periodHour(b))}:50` });

const WORD_DAY: Record<string, number> = { hai: 2, ba: 3, tu: 4, nam: 5, sau: 6, bay: 7 };
export function parseWeekday(raw: string, inDayColumn = false): number | null {
  const s = fold(raw);
  if (/\bchu nhat\b|\bcn\b/.test(s)) return 8;
  const d = s.match(/(?:\bthu\s*|\bt)([2-7])(?!\d)/);
  if (d) return Number(d[1]);
  const w = s.match(/\bthu\s+(hai|ba|tu|nam|sau|bay)\b/);
  if (w) return WORD_DAY[w[1]];
  if (inDayColumn) {
    if (/^[2-8]$/.test(s)) return Number(s);
    if (s in WORD_DAY) return WORD_DAY[s];
  }
  return null;
}

export function parseTime(raw: string, inTimeColumn = false): { starts: string; ends: string } | null {
  const s = fold(raw);
  const t = s.match(/(?<!\d)(\d{1,2})\s*[:hg]\s*(\d{2})?(?:\s*:\s*\d{2})?\s*(?:-|–|—|->|den|toi)\s*(\d{1,2})\s*[:hg]\s*(\d{2})?/);
  if (t) {
    const [h1, m1, h2, m2] = [t[1], t[2] ?? '0', t[3], t[4] ?? '0'].map(Number);
    if (h1 > 23 || h2 > 23 || m1 > 59 || m2 > 59 || h2 * 60 + m2 <= h1 * 60 + m1) return null;
    return { starts: `${pad(h1)}:${pad(m1)}`, ends: `${pad(h2)}:${pad(m2)}` };
  }
  // "tiết 1-3", "(7-9)", hoặc ô chỉ có "1-3", "1,2,3" trong cột Tiết.
  const p = s.match(/tiet\s*:?\s*(\d{1,2})(?:\s*(?:-|–|—|->|den)\s*(\d{1,2}))?/) ?? s.match(/\((\d{1,2})\s*[-–—]\s*(\d{1,2})\)/)
    ?? (inTimeColumn ? s.match(/^(\d{1,2})(?:\s*(?:-|–|—|->|den)\s*(\d{1,2}))?$/) : null);
  let a = p ? Number(p[1]) : 0;
  let b = p ? Number(p[2] ?? p[1]) : 0;
  if (!p && inTimeColumn && /^\d{1,2}(\s*[,;]\s*\d{1,2})+$/.test(s)) {
    const n = s.split(/[,;]/).map(Number);
    a = Math.min(...n); b = Math.max(...n);
  }
  return a >= 1 && b >= a && b <= 15 ? periodTimes(a, b) : null;
}

const CODE_RE = /\b([A-Z]{3}\s?\d{4}(?:-E)?)\b/;
// "INE1052-E ***" và "INE 1052" cùng một học phần INE1052.
export const courseBase = (code: string | null) => code?.toUpperCase().replace(/\s/g, '').match(/^[A-Z]{3}\d{4}/)?.[0] ?? null;

/* ---------- Đọc cả bảng ---------- */
type Field = 'title' | 'course_code' | 'class_code' | 'lecturer' | 'weekday' | 'time' | 'from' | 'to' | 'room' | 'weeks' | 'note';
// Thứ tự có ý nghĩa: cột khớp luật đầu tiên thì dừng.
const HEADERS: [Field, RegExp][] = [
  ['class_code', /^(ma )?(lop hoc phan|lop hp|lhp|lop mon hoc|lop)$|^ma lop/],
  ['course_code', /^ma (hoc phan|hp|mon|mon hoc)$|^ma hoc phan|^course code/],
  ['title', /^(ten )?(hoc phan|hp|mon|mon hoc)$|^ten (hoc phan|mon|hp|lop)|^noi dung$|^course( name)?$/],
  ['lecturer', /giang vien|giao vien|can bo giang day|^gv|^cbgd|lecturer/],
  ['weekday', /^thu$|^ngay trong tuan$|^thu trong tuan$|^day$/],
  ['from', /^(gio |tiet )?(bat dau|bd)$|^tu (gio|tiet)$|^start/],
  ['to', /^(gio |tiet )?(ket thuc|kt)$|^den (gio|tiet)$|^end/],
  ['time', /^tiet|^gio( hoc)?$|^ca( hoc)?$|^thoi gian( hoc)?$|^lich hoc$|^time$/],
  ['room', /phong|giang duong|dia diem|^gd$|room/],
  ['weeks', /tuan|ngay (hoc|bat dau)|^tu ngay|^thoi gian (thuc hien|day)/],
  ['note', /ghi chu|note/],
];
export function detectHeader(cells: string[]): Partial<Record<Field, number>> | null {
  const map: Partial<Record<Field, number>> = {};
  cells.forEach((c, i) => {
    const s = fold(c).replace(/[.:*()]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s || s.length > 40) return;
    const hit = HEADERS.find(([f, re]) => map[f] === undefined && re.test(s));
    if (hit) map[hit[0]] = i;
  });
  const named = map.title !== undefined || map.course_code !== undefined || map.class_code !== undefined;
  return named && (map.weekday !== undefined || map.time !== undefined || map.from !== undefined) ? map : null;
}

const cut = (s: string | undefined, n: number) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, n) || null;

export type TkbParse = { rows: TkbInput[]; skipped: number; header: boolean };
export function parseTable(table: string[][]): TkbParse {
  const lines = table.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
  const at = lines.findIndex((r) => detectHeader(r));
  const map = at >= 0 ? detectHeader(lines[at])! : null;
  const rows: TkbInput[] = [];
  let skipped = 0;
  let last: TkbInput | null = null;
  for (const r of lines.slice(at + 1)) {
    if (map && detectHeader(r)) continue; // tiêu đề lặp lại ở trang sau
    const row = map ? byHeader(r, map) : byGuess(r);
    const hasSlot = row.weekday !== null || row.starts !== null;
    // Ô gộp trong Excel: dòng dưới để trống tên và mã học phần, lấy theo dòng trên.
    if (!row.title && !row.course_code && hasSlot && last) {
      row.title = last.title;
      row.course_code = last.course_code;
      row.class_code ??= last.class_code;
      row.lecturer ??= last.lecturer;
    }
    row.course_code ??= row.class_code?.toUpperCase().match(CODE_RE)?.[1].replace(/\s/g, '') ?? null;
    row.title ||= row.course_code ?? row.class_code ?? '';
    if (!row.title || (!hasSlot && !row.course_code)) { skipped++; continue; }
    rows.push(row);
    last = row;
  }
  return { rows, skipped, header: !!map };
}

function byHeader(r: string[], map: Partial<Record<Field, number>>): TkbInput {
  const get = (f: Field) => (map[f] === undefined ? '' : r[map[f]!] ?? '');
  const from = get('from'), to = get('to');
  const slot = parseTime(get('time'), true) ?? (from && to ? parseTime(`${from}-${to}`, true) : null) ?? parseTime(get('weekday')) ;
  return {
    title: cut(get('title'), 300) ?? '', course_code: cut(get('course_code'), 60), class_code: cut(get('class_code'), 100), lecturer: cut(get('lecturer'), 300),
    weekday: parseWeekday(get('weekday'), true) ?? parseWeekday(get('time')), starts: slot?.starts ?? null, ends: slot?.ends ?? null,
    room: cut(get('room'), 200), weeks: cut(get('weeks'), 200), note: cut(get('note'), 1000), kind: null,
  };
}

// Không có dòng tiêu đề: đoán theo dạng của từng ô; ô chữ dài nhất là tên học phần, phần còn lại vào ghi chú.
function byGuess(r: string[]): TkbInput {
  const row: TkbInput = { title: '', course_code: null, class_code: null, lecturer: null, weekday: null, starts: null, ends: null, room: null, weeks: null, note: null, kind: null };
  const rest: string[] = [];
  for (const c of r.filter(Boolean)) {
    const day = parseWeekday(c), time = parseTime(c) ?? (/^\d{1,2}\s*[-–]\s*\d{1,2}$/.test(c) ? parseTime(c, true) : null);
    if (day !== null && row.weekday === null && c.length < 40) { row.weekday = day; if (time && !row.starts) Object.assign(row, time); continue; }
    if (time && !row.starts) { Object.assign(row, time); continue; }
    const code = c.toUpperCase().match(CODE_RE);
    if (code && c.length <= 30) {
      const only = c.replace(/\s/g, '').length <= code[1].replace(/\s/g, '').length;
      if (only) row.course_code ??= code[1].replace(/\s/g, ''); else row.class_code ??= cut(c, 100);
      continue;
    }
    if (/^\d+$/.test(c)) continue; // số thứ tự, số tín chỉ, sĩ số
    rest.push(c);
  }
  const title = [...rest].sort((a, b) => b.length - a.length)[0];
  if (title) { row.title = cut(title, 300) ?? ''; rest.splice(rest.indexOf(title), 1); }
  row.note = cut(rest.join(' · '), 1000);
  return row;
}

// Văn bản dán từ Excel (cách nhau bằng tab, ô có xuống dòng nằm trong ngoặc kép), hoặc CSV.
export function splitText(text: string): string[][] {
  const first = text.slice(0, 5000);
  const sep = first.includes('\t') ? '\t' : first.includes(';') ? ';' : first.includes('|') ? '|' : ',';
  const out: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); out.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}

/* ---------- Trùng giờ ---------- */
// "1-8", "1-7,9-15", "Tuần 1-8" → tập số tuần; dạng khác (ngày tháng…) thì không xét.
export function weekSet(s: string | null): Set<number> | null {
  const t = fold(s ?? '').replace(/^tuan\s*:?\s*/, '');
  if (!/^\d{1,2}(\s*-\s*\d{1,2})?(\s*[,;]\s*\d{1,2}(\s*-\s*\d{1,2})?)*$/.test(t)) return null;
  const out = new Set<number>();
  for (const part of t.split(/[,;]/)) {
    const [a, b = a] = part.split('-').map(Number);
    for (let i = a; i <= b; i++) out.add(i);
  }
  return out.size ? out : null;
}
type Slot = Pick<TkbInput, 'weekday' | 'starts' | 'ends' | 'weeks'>;
export function overlaps(a: Slot, b: Slot) {
  if (!a.weekday || a.weekday !== b.weekday || !a.starts || !a.ends || !b.starts || !b.ends) return false;
  if (toMin(a.starts) >= toMin(b.ends) || toMin(b.starts) >= toMin(a.ends)) return false;
  const wa = weekSet(a.weeks), wb = weekSet(b.weeks);
  return !wa || !wb || [...wa].some((w) => wb.has(w));
}

// Hai dòng coi là một lớp khi cùng học phần, lớp, buổi và phòng: dán lại thời khóa biểu thì không thêm trùng.
export const tkbKey = (r: TkbInput) => [r.course_code, r.class_code, fold(r.title), r.weekday, r.starts?.slice(0, 5), r.ends?.slice(0, 5), r.room, r.weeks].map((v) => v ?? '').join('|');

/* ---------- Xuất lên Lịch: đổi "thứ + tuần học" thành từng ngày ---------- */
const DAY_MS = 86400000;
const plusDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
export const mondayOf = (day: string) => plusDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
export const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && plusDays(v, 0) === v;

// "15/2–29/4/2027 và 14/6–17/7/2027 (tiết 1-3)" → các khoảng ngày. Còn sót số nào chưa hiểu thì trả null, không đoán.
export function dateRanges(weeks: string | null, term: string): [string, string][] | null {
  const m = term.match(TERM_RE);
  if (!m || !weeks) return null;
  const yearOf = (month: number) => Number(month >= 8 && m[3] !== '3' ? m[1] : m[2]);
  const out: [string, string][] = [];
  let bad = false;
  const rest = fold(weeks).replace(/\([^)]*\)/g, ' ')
    .replace(/(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}))?\s*(?:-|–|—|->|den)\s*(?:ngay\s*)?(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}))?/g, (_, d1, m1, y1, d2, m2, y2) => {
      const end = y2 ? Number(y2) : y1 ? Number(y1) + (Number(m2) < Number(m1) ? 1 : 0) : yearOf(Number(m2));
      const start = y1 ? Number(y1) : end - (Number(m1) > Number(m2) ? 1 : 0);
      const a = `${start}-${pad(Number(m1))}-${pad(Number(d1))}`, b = `${end}-${pad(Number(m2))}-${pad(Number(d2))}`;
      if (!isDay(a) || !isDay(b) || b < a || Date.parse(b) - Date.parse(a) > 366 * DAY_MS) bad = true; else out.push([a, b]);
      return ' ';
    });
  return bad || !out.length || /\d/.test(rest) ? null : out;
}

export type TermWeeks = { from: string | null; weeks: number }; // ngày trong tuần 1 của kỳ, số tuần học
// no_time: chưa rõ thứ hoặc giờ; need_start: cần biết tuần 1; unread: cột Tuần học không đọc được.
export type Sessions = { days: string[]; issue: null | 'no_time' | 'need_start' | 'unread' };
export const usesTermWeeks = (r: Pick<TkbInput, 'weeks'>) => !r.weeks?.trim() || weekSet(r.weeks) !== null;
export function sessionsOf(r: Slot, term: string, tw: TermWeeks): Sessions {
  if (!r.weekday || !r.starts || !r.ends) return { days: [], issue: 'no_time' };
  const off = r.weekday - 2; // Thứ 2 = 0 … Chủ nhật = 6
  if (usesTermWeeks(r)) {
    if (!isDay(tw.from)) return { days: [], issue: 'need_start' };
    const first = mondayOf(tw.from);
    const list = weekSet(r.weeks) ?? new Set(Array.from({ length: tw.weeks }, (_, i) => i + 1));
    return { days: [...list].filter((w) => w >= 1).sort((a, b) => a - b).map((w) => plusDays(first, (w - 1) * 7 + off)), issue: null };
  }
  const ranges = dateRanges(r.weeks, term);
  if (!ranges) return { days: [], issue: 'unread' };
  const days = new Set<string>();
  for (const [a, b] of ranges) {
    let d = plusDays(mondayOf(a), off);
    if (d < a) d = plusDays(d, 7);
    for (; d <= b; d = plusDays(d, 7)) days.add(d);
  }
  return { days: [...days].sort(), issue: null };
}
