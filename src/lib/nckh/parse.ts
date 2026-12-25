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

// Kiểm tra và gọn dữ liệu do cửa sổ Cổng NCKH chuyển sang: mỗi bảng thành một mục, mỗi dòng có mã ổn định.
export function parseNckh(raw: unknown): NckhSnap[] | null {
  const r = raw as { page?: unknown; title?: unknown; khoa?: unknown; tables?: unknown } | null;
  const page = str(r?.page, 200);
  if (!r || !/^\/[\w\-/.%]*$/.test(page) || !Array.isArray(r.tables) || r.tables.length > 20) return null;
  const pageTitle = str(r.title, 200) || page;
  const pageKhoa = str(r.khoa, 200) || null;
  const out: NckhSnap[] = [];
  const pages = new Set<string>();
  for (const t of r.tables as { title?: unknown; columns?: unknown; rows?: unknown }[]) {
    if (!t || !Array.isArray(t.columns) || t.columns.length > 60 || !Array.isArray(t.rows)) return null;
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
    const khoaCol = khoaColumn(columns);
    const seen = new Map<string, number>();
    const rows: NckhSnap['rows'] = [];
    for (const row of t.rows as { cells?: unknown; link?: unknown }[]) {
      if (!row || !Array.isArray(row.cells) || row.cells.length !== names.length) return null;
      const cells: Record<string, string> = {};
      row.cells.forEach((v, i) => { if (keep[i]) cells[names[i]] = str(v, 2000).replace(EMAIL, '').trim(); });
      if (!Object.values(cells).some(Boolean)) continue;
      const rawLink = str(row.link, 500);
      const link = rawLink.startsWith(`${NCKH_ORIGIN}/`) ? rawLink : null;
      // Có link riêng thì sửa nội dung vẫn là cùng một dòng; hai dòng trùng mã thì đánh số.
      const base = createHash('sha256').update(link ? `l|${link}` : `c|${JSON.stringify(cells)}`).digest('hex').slice(0, 32);
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      rows.push({ key: n > 1 ? `${base}-${n}` : base, khoa: (khoaCol && cells[khoaCol]) || pageKhoa, link, cells });
    }
    const title = str(t.title, 200);
    let key = page;
    for (let i = 2; pages.has(key); i++) key = `${page}#${i}`;
    pages.add(key);
    out.push({ page: key, title: title && title !== pageTitle ? `${pageTitle} – ${title}`.slice(0, 300) : pageTitle, columns, rows });
  }
  return out;
}
