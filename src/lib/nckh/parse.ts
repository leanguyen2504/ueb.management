import { createHash } from 'node:crypto';

export const NCKH_ORIGIN = 'https://cong-nckh-ueb.vercel.app';

export type NckhSnap = { page: string; title: string; columns: string[]; rows: { key: string; khoa: string | null; link: string | null; cells: Record<string, string> }[] };

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

// Mọi tài khoản web đều xem được mục này, nên không lưu cột thông tin riêng tư.
const PRIVATE = /\b(e-?mail|dien thoai|sdt|so dt|cccd|cmnd|can cuoc|ngay sinh|dia chi|mat khau|tai khoan|ngan hang|ma so thue)\b/;
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const SKIP = /^(stt|tt|#|thao tac|hanh dong|chon|)$/;
// Cột khoa: "Khoa", "Khoa/Viện", "Đơn vị"; không nhầm với "khoa học".
export function khoaColumn(columns: string[]): string | null {
  const isKhoa = (c: string) => /\bkhoa\b(?! hoc)/.test(fold(c));
  return columns.find((c) => fold(c) === 'khoa') ?? columns.find(isKhoa) ?? columns.find((c) => /^don vi\b/.test(fold(c))) ?? null;
}

const UNIT = /^(khoa (?!hoc)|vien |trung tam |phong |bo mon |ban )/;
// Cột thay đổi theo thời gian: không dùng để nhận ra một dòng, nếu không mỗi lần tiến độ đổi lại thành dòng mới.
const VARIES = /^(tien do|trang thai|da khai|chua khai|con thieu|so |tong|cap nhat|ngay cap nhat|ty le|ghi chu)/;
export const KHOA_LABEL = 'Khoa/Viện';
const slug = (s: string) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);

// Kiểm tra và gọn dữ liệu do cửa sổ Cổng NCKH chuyển sang: mỗi bảng thành một mục, mỗi dòng có mã ổn định.
export function parseNckh(raw: unknown): NckhSnap[] | null {
  const list = (raw as { pages?: unknown } | null)?.pages;
  if (!Array.isArray(list) || !list.length || list.length > 10) return null;
  const out: NckhSnap[] = [];
  for (const p of list) {
    const got = parsePage(p);
    if (!got) return null;
    out.push(...got);
  }
  return out.length <= 20 && new Set(out.map((s) => s.page)).size === out.length ? out : null;
}

function parsePage(raw: unknown): NckhSnap[] | null {
  const r = raw as { page?: unknown; title?: unknown; khoa?: unknown; tables?: unknown } | null;
  const page = str(r?.page, 100);
  if (!r || !/^\/[\w\-/.%]*$/.test(page) || !Array.isArray(r.tables) || r.tables.length > 20) return null;
  const pageTitle = str(r.title, 200) || page;
  const pageKhoa = str(r.khoa, 200) || null;
  const out: NckhSnap[] = [];
  const pages = new Set<string>();
  for (const t of r.tables as { title?: unknown; columns?: unknown; rows?: unknown }[]) {
    if (!t || !Array.isArray(t.columns) || t.columns.length > 60 || !Array.isArray(t.rows)) return null;
    const title = str(t.title, 200);
    // Trang chủ có phần riêng của người bấm: chỉ nhận hai bảng tiến độ chung.
    if (page === '/' && !fold(title).startsWith('tien do')) continue;
    // Tên cột trùng nhau thì thêm số để không ghi đè.
    const names: string[] = [];
    for (const c of t.columns) {
      const base = str(c, 100);
      let name = base;
      for (let i = 2; name && names.includes(name); i++) name = `${base} (${i})`;
      names.push(name);
    }
    const keep = names.map((n) => !SKIP.test(fold(n)) && !PRIVATE.test(fold(n)));
    const columns = names.filter((_, i) => keep[i]);
    if (!columns.length) continue;
    const grid: { link: string; lines: string[][] }[] = [];
    for (const row of t.rows as { cells?: unknown; link?: unknown }[]) {
      if (!row || !Array.isArray(row.cells) || row.cells.length !== names.length) return null;
      grid.push({
        link: str(row.link, 500),
        lines: row.cells.map((v) => (typeof v === 'string' ? v.slice(0, 4000).split('\n') : []).map((x) => str(x.replace(EMAIL, ''), 2000)).filter(Boolean)),
      });
    }
    // Khoa có thể nằm ở dòng thứ hai của ô khác (dưới tên giảng viên): tách thành cột riêng, đặt ngay sau ô đó.
    const khoaCol = khoaColumn(columns);
    const unitAt = (l: string[]) => l.findIndex((x, i) => i > 0 && UNIT.test(fold(x)));
    const from = khoaCol ? -1 : names.findIndex((_, i) => keep[i] && grid.filter((g) => unitAt(g.lines[i]) > 0).length * 2 > grid.length);
    if (from >= 0) columns.splice(columns.indexOf(names[from]) + 1, 0, KHOA_LABEL);
    const seen = new Map<string, number>();
    const rows: NckhSnap['rows'] = [];
    for (const g of grid) {
      let unit = '';
      if (from >= 0) {
        const at = unitAt(g.lines[from]);
        if (at > 0) unit = g.lines[from].splice(at, 1)[0];
      }
      const cells: Record<string, string> = {};
      names.forEach((n, i) => { if (keep[i]) cells[n] = g.lines[i].join(' ').slice(0, 2000); });
      if (from >= 0) cells[KHOA_LABEL] = unit;
      if (!Object.values(cells).some(Boolean)) continue;
      const link = g.link.startsWith(`${NCKH_ORIGIN}/`) ? g.link : null;
      const fixed = columns.filter((c) => !VARIES.test(fold(c)));
      const id = link ? `l|${link}` : `c|${(fixed.length ? fixed : columns).map((c) => cells[c]).join('|')}`;
      const base = createHash('sha256').update(id).digest('hex').slice(0, 32);
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      rows.push({ key: n > 1 ? `${base}-${n}` : base, khoa: (khoaCol ? cells[khoaCol] : unit) || pageKhoa, link, cells });
    }
    const id = title && title !== pageTitle ? `${page}#${slug(title)}` : page;
    let key = id;
    for (let i = 2; pages.has(key); i++) key = `${id}-${i}`;
    pages.add(key);
    // Tiêu đề trang chủ là câu nói riêng với người bấm, nên chỉ dùng tên bảng.
    out.push({ page: key, title: !title || title === pageTitle ? pageTitle : page === '/' ? title : `${pageTitle} – ${title}`.slice(0, 300), columns, rows });
  }
  return out;
}

// "11% (5/42)" → đã khai 5, tổng 42. "—" nghĩa là Cổng không ghi tiến độ cho người này.
export function progressOf(v: string | undefined): { done: number; total: number } | null {
  const m = (v ?? '').match(/\(\s*([\d.]+)\s*\/\s*([\d.]+)\s*\)/);
  return m ? { done: Number(m[1].replace(/\./g, '')), total: Number(m[2].replace(/\./g, '')) } : null;
}
// Số kiểu Việt Nam ("1.616", "22%") để sắp xếp đúng; không phải số thì null.
export function numberOf(v: string | undefined): number | null {
  return v && /^(\d+|\d{1,3}(\.\d{3})+)(,\d+)?\s*%?$/.test(v) ? Number(v.replace(/[.%\s]/g, '').replace(',', '.')) : null;
}
