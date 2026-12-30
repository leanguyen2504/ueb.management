// Biểu mẫu Word (.docx) dùng chung cho thẻ Template: mỗi mẫu khai báo các ô cần điền và cách dựng văn bản.
// Trình bày theo Nghị định 30/2020/NĐ-CP: A4, Times New Roman, lề 20-20-30-15 mm.
import { encode } from './xml';
import { packDocx } from './template';
import { numberToWords, vnd } from '@/lib/xlsx/budget';

// ---------- Khai báo ô nhập ----------
export type Col = { k: string; label: string; w: number; type?: 'text' | 'money' | 'number' };
export type Field =
  | { k: string; label: string; type?: 'text' | 'textarea' | 'date' | 'money' | 'number'; ph?: string; def?: string; wide?: boolean; me?: boolean; rows?: number }
  | { k: string; label: string; type: 'select'; options: string[]; def?: string; wide?: boolean }
  | { k: string; label: string; type: 'checks'; options: string[]; def?: string; wide?: boolean } // giá trị: các lựa chọn, mỗi dòng một
  | { k: string; label: string; type: 'rows'; cols: Col[]; def?: string[][]; sum?: string; note?: string };
export type Values = Record<string, string | string[][]>;
export type FormDef = {
  key: string;
  label: string;
  group: 'Tài chính' | 'Hành chính' | 'Giảng dạy, nghiên cứu';
  note: string;
  guide?: string[]; // ghi chú sử dụng, hiện thành danh sách dưới phần giới thiệu
  fields: Field[];
  file: (v: Values) => string;
  body: (v: Values) => string;
  build?: (v: Values) => Promise<Uint8Array>; // dựng từ file mẫu gốc thay cho body
  original?: { href: string; label: string };
};

// ---------- Dựng XML ----------
const F = 'Times New Roman';
const TSZ = 28; // chữ trong bảng cùng cỡ với thân văn bản (14)
const TW = 9354; // bề rộng vùng chữ (twip) với lề trái 30 mm, phải 15 mm
type R = { b?: boolean; i?: boolean; u?: boolean; sz?: number };
const run = (t: string, o: R = {}) =>
  t.split('\n').map((line, n) => `<w:r><w:rPr><w:rFonts w:ascii="${F}" w:hAnsi="${F}" w:cs="${F}" w:eastAsia="${F}"/>${o.b ? '<w:b/><w:bCs/>' : ''}${o.i ? '<w:i/><w:iCs/>' : ''}${o.u ? '<w:u w:val="single"/>' : ''}<w:sz w:val="${o.sz ?? 28}"/><w:szCs w:val="${o.sz ?? 28}"/></w:rPr>${n ? '<w:br/>' : ''}<w:t xml:space="preserve">${encode(line)}</w:t></w:r>`).join('');
type P = R & { jc?: 'left' | 'center' | 'right' | 'both'; before?: number; after?: number; first?: number; left?: number; keep?: boolean; line?: number };
const pPr = (o: P) => `<w:pPr>${o.keep ? '<w:keepNext/>' : ''}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 60}" w:line="${o.line ?? 276}" w:lineRule="auto"/>${o.first || o.left ? `<w:ind${o.left ? ` w:left="${o.left}"` : ''}${o.first ? ` w:firstLine="${o.first}"` : ''}/>` : ''}<w:jc w:val="${o.jc ?? 'both'}"/></w:pPr>`;
export const P = (t: string, o: P = {}) => `<w:p>${pPr(o)}${t ? run(t, o) : ''}</w:p>`;
// Đoạn gồm nhiều đoạn chữ có kiểu khác nhau.
export const PR = (parts: [string, R?][], o: P = {}) => `<w:p>${pPr(o)}${parts.map(([t, r]) => run(t, { sz: o.sz, ...r })).join('')}</w:p>`;
const rule = (indent: number) => `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="000000"/></w:pBdr><w:spacing w:before="0" w:after="120" w:line="120" w:lineRule="exact"/><w:ind w:left="${indent}" w:right="${indent}"/><w:jc w:val="center"/></w:pPr></w:p>`;
const NB = '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>';
const B1 = '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="000000"/><w:left w:val="single" w:sz="4" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:color="000000"/><w:right w:val="single" w:sz="4" w:color="000000"/><w:insideH w:val="single" w:sz="4" w:color="000000"/><w:insideV w:val="single" w:sz="4" w:color="000000"/></w:tblBorders>';
const tc = (w: number, inner: string, extra = '') => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${extra}<w:vAlign w:val="center"/></w:tcPr>${inner || '<w:p/>'}</w:tc>`;
// Bảng không viền (bố cục 2-4 cột), mỗi ô là chuỗi XML đoạn văn.
export const layout = (cells: [number, string][], keep = false) =>
  `<w:tbl><w:tblPr><w:tblW w:w="${cells.reduce((a, c) => a + c[0], 0)}" w:type="dxa"/><w:tblInd w:w="-108" w:type="dxa"/>${NB}<w:tblLayout w:type="fixed"/><w:tblLook w:val="0000"/></w:tblPr><w:tblGrid>${cells.map((c) => `<w:gridCol w:w="${c[0]}"/>`).join('')}</w:tblGrid><w:tr>${keep ? '<w:trPr><w:cantSplit/></w:trPr>' : ''}${cells.map(([w, x]) => tc(w, x)).join('')}</w:tr></w:tbl>`;

const parseMoney = (s: string) => Number(String(s).replace(/[^\d-]/g, '')) || 0;
const fmtCell = (c: Col, v: string) => (c.type === 'money' ? (parseMoney(v) ? vnd(parseMoney(v)) : '') : v);
// Bảng có viền: tiêu đề cột đậm, nền xám; tùy chọn dòng tổng.
export function grid(cols: Col[], rows: string[][], o: { sum?: string; minRows?: number; sz?: number; stt?: boolean } = {}) {
  const sz = o.sz ?? TSZ;
  const all = o.stt === false ? cols : [{ k: '_stt', label: 'TT', w: 600 } as Col, ...cols];
  const total = all.reduce((a, c) => a + c.w, 0);
  const scale = TW / total;
  const ws = all.map((c) => Math.round(c.w * scale));
  const head = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${all.map((c, i) => tc(ws[i], P(c.label, { b: true, sz, jc: 'center', after: 0, line: 240 }))).join('')}</w:tr>`;
  const filled = rows.filter((r) => r.some((x) => String(x ?? '').trim()));
  const body = [...filled, ...Array(Math.max(0, (o.minRows ?? 2) - filled.length)).fill(cols.map(() => ''))];
  const tr = body.map((r, ri) => `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="400"/></w:trPr>${all.map((c, i) => {
    const v = c.k === '_stt' ? (filled[ri] ? String(ri + 1) : '') : fmtCell(c, String(r[i - (o.stt === false ? 0 : 1)] ?? ''));
    return tc(ws[i], P(v, { sz, jc: c.k === '_stt' ? 'center' : c.type === 'money' || c.type === 'number' ? 'right' : 'left', after: 0, line: 240 }));
  }).join('')}</w:tr>`).join('');
  let sum = '';
  if (o.sum) {
    const si = cols.findIndex((c) => c.k === o.sum);
    const t = filled.reduce((a, r) => a + parseMoney(r[si] ?? ''), 0);
    const span = all.findIndex((c) => c.k === o.sum);
    sum = `<w:tr><w:trPr><w:cantSplit/></w:trPr>${tc(ws.slice(0, span).reduce((a, b) => a + b, 0), P('Tổng cộng', { b: true, sz, jc: 'center', after: 0 }), `<w:gridSpan w:val="${span}"/>`)}${tc(ws[span], P(t ? vnd(t) : '', { b: true, sz, jc: 'right', after: 0 }))}${all.slice(span + 1).map((_, k) => tc(ws[span + 1 + k], '')).join('')}</w:tr>`;
  }
  return `<w:tbl><w:tblPr><w:tblW w:w="${TW}" w:type="dxa"/>${B1}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0"/></w:tblPr><w:tblGrid>${ws.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${head}${tr}${sum}</w:tbl>${P('', { after: 60 })}`;
}

// ---------- Khối dùng chung ----------
const S = (v: Values, k: string) => (typeof v[k] === 'string' ? (v[k] as string).trim() : '');
const RW = (v: Values, k: string) => (Array.isArray(v[k]) ? (v[k] as string[][]) : []);
export const lines = (s: string) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const dots = '……………………………………………';
// "Nhãn: giá trị" (để trống thì in dấu chấm để điền tay).
const kv = (label: string, value: string, o: P = {}) => PR([[`${label}: `, {}], [value || dots, value ? {} : {}]], { after: 60, ...o });

const kvS = (label: string, value: string) => kv(label, value || dots.slice(0, 9));

export function dateLine(place: string, iso: string) {
  const p = place.trim() || 'Hà Nội';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return `${p}, ngày      tháng      năm ${new Date().getFullYear()}`;
  const [y, m, d] = iso.split('-').map(Number);
  return `${p}, ngày ${String(d).padStart(2, '0')} tháng ${m <= 2 ? String(m).padStart(2, '0') : m} năm ${y}`;
}
const vnDate = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : iso || '…/…/……');

// Phần đầu văn bản của đơn vị: cơ quan (trái) và Quốc hiệu (phải).
function orgHeader(v: Values, extraLeft = '') {
  const left = [
    P(S(v, 'chuQuan').toUpperCase() || 'ĐẠI HỌC QUỐC GIA HÀ NỘI', { sz: 26, jc: 'center', after: 0 }),
    P(S(v, 'coQuan').toUpperCase() || 'TRƯỜNG ĐẠI HỌC KINH TẾ', { sz: 26, b: true, jc: 'center', after: 0 }),
    S(v, 'boPhan') ? P(S(v, 'boPhan').toUpperCase(), { sz: 24, b: true, jc: 'center', after: 0 }) : '',
    rule(1150),
    extraLeft,
  ].join('');
  const right = [
    P('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { sz: 24, b: true, jc: 'center', after: 0 }),
    P('Độc lập - Tự do - Hạnh phúc', { sz: 26, b: true, jc: 'center', after: 0 }),
    rule(950),
    P(dateLine(S(v, 'diaDanh'), S(v, 'ngay')), { sz: 26, i: true, jc: 'center', after: 0 }),
  ].join('');
  return layout([[3900, left], [5560, right]]);
}
// Phần đầu của đơn cá nhân: chỉ Quốc hiệu, Tiêu ngữ canh giữa.
const nationHeader = () => P('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { sz: 26, b: true, jc: 'center', after: 0 }) + P('Độc lập - Tự do - Hạnh phúc', { b: true, jc: 'center', after: 0 }) + rule(3000);
const title = (t: string, sub = '') => P(t, { b: true, sz: 30, jc: 'center', before: 240, after: sub ? 0 : 200, keep: true }) + (sub ? P(sub, { b: true, jc: 'center', after: 200 }) : '');
const section = (t: string) => P(t, { b: true, before: 120, after: 60, keep: true });
const textBlock = (s: string, o: P = {}) => (lines(s).length ? lines(s).map((t) => P(t, { first: 567, ...o })).join('') : P(dots + dots.slice(0, 13)));
function kinhGui(s: string) {
  const ls = lines(s);
  if (ls.length <= 1) return PR([['Kính gửi: ', { b: true }], [ls[0] ?? dots, {}]], { jc: 'center', before: 120, after: 200 });
  return ls.map((t, n) => (n === 0 ? PR([['Kính gửi: ', { b: true }], [t, {}]], { left: 1985, jc: 'left', before: 120, after: 0 }) : P(t, { left: 3100, jc: 'left', after: n === ls.length - 1 ? 200 : 0 }))).join('');
}
// Khối chữ ký nhiều cột; dòng ngày (nếu có) ở cột cuối.
function signs(cols: { t: string; sub?: string; name?: string }[], date = '') {
  const w = Math.floor((TW + 108) / cols.length);
  const sz = cols.length >= 4 ? 22 : 26;
  const cell = (c: { t: string; sub?: string; name?: string }, last: boolean) => [
    last && date ? P(date, { i: true, sz: 26, jc: 'center', after: 0, keep: true }) : cols.length > 1 && date ? P(' ', { sz: 26, after: 0 }) : '',
    P(c.t, { b: true, sz, jc: 'center', after: 0, keep: true }),
    P(c.sub ?? '(Ký, ghi rõ họ tên)', { i: true, sz: sz - 2, jc: 'center', after: 0, keep: true }),
    P('', { after: 0 }), P('', { after: 0 }), P('', { after: 0 }), P('', { after: 0 }),
    P(c.name ?? '', { b: true, sz, jc: 'center', after: 0 }),
  ].join('');
  return P('', { after: 60, keep: true }) + layout(cols.map((c, i) => [w, cell(c, i === cols.length - 1)]), true);
}
// Câu "Số tiền ... Bằng chữ ...".
const money = (label: string, n: number) => PR([[`${label}: `, {}], [n ? `${vnd(n)} đồng` : dots, { b: !!n }]], { after: 60 }) + PR([['Bằng chữ: ', {}], [n ? `${numberToWords(n)}./.` : dots, { i: true }]], { after: 60 });

export function buildFormXml(def: FormDef, v: Values) {
  const sect = `<w:sectPr><w:headerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="851" w:bottom="1134" w:left="1701" w:header="567" w:footer="567" w:gutter="0"/><w:cols w:space="720"/><w:titlePg/><w:docGrid w:linePitch="381"/></w:sectPr>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${def.body(v)}${sect}</w:body></w:document>`;
}
export const buildFormDocx = (def: FormDef, v: Values) => (def.build ? def.build(v) : packDocx(buildFormXml(def, v)));

// ---------- Phiếu đánh giá, phân loại ĐG.01 (công chức) và ĐG.02 (viên chức, người lao động) của ĐHQGHN ----------
// Dựng lại theo đúng bố cục, câu chữ của mẫu ĐHQGHN; phần nhận xét của tập thể, lãnh đạo, cấp có thẩm quyền để dòng chấm điền tay.
const PHAN_LOAI = ['Hoàn thành xuất sắc nhiệm vụ', 'Hoàn thành tốt nhiệm vụ', 'Hoàn thành nhiệm vụ', 'Không hoàn thành nhiệm vụ'];
// Dòng chấm kín bề ngang trang (tab có dấu chấm dẫn), không bị xuống dòng như chuỗi dấu chấm.
const dotLine = `<w:p><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${TW}"/></w:tabs><w:spacing w:before="0" w:after="60" w:line="276" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="${F}" w:hAnsi="${F}" w:cs="${F}"/><w:sz w:val="28"/></w:rPr><w:tab/></w:r></w:p>`;
const dotLines = (n: number) => dotLine.repeat(n);
const answer = (s: string, n = 1) => (lines(s).length ? lines(s).map((t) => P(t, { first: 567, after: 60 })).join('') : dotLines(n));
const dgDate = (iso: string) => {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `Ngày ${m[3]} tháng ${m[2]} năm ${m[1]}` : 'Ngày…… tháng…… năm 20……';
};
const signRight = (date: string, t: string, sub: string, name = '') =>
  layout([[4200, P('', { after: 0 })], [5260, P(date, { i: true, sz: 26, jc: 'center', after: 0, keep: true }) + P(t, { b: true, jc: 'center', after: 0, keep: true }) + P(sub, { i: true, sz: 26, jc: 'center', after: 0, keep: true }) + P('', { after: 0 }) + P('', { after: 0 }) + P('', { after: 0 }) + P(name, { b: true, jc: 'center', after: 120 })]], true);
function dgHeader(v: Values, mau: string, mauSo: string) {
  const box = `<w:tbl><w:tblPr><w:tblW w:w="2700" w:type="dxa"/><w:jc w:val="right"/>${B1}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="2700"/></w:tblGrid><w:tr>${tc(2700, P(mau, { b: true, i: true, sz: 24, jc: 'center', after: 0 }) + P(`(Mẫu số ${mauSo} theo Nghị định số 02/VBHN-BNV, ngày 09/11/2017)`, { i: true, sz: 22, jc: 'center', after: 0, line: 240 }))}</w:tr></w:tbl>`;
  const left = P('ĐẠI HỌC QUỐC GIA HÀ NỘI', { sz: 26, jc: 'center', after: 0 }) + P(S(v, 'coQuan').toUpperCase() || 'TÊN ĐƠN VỊ……………………', { sz: 26, b: true, jc: 'center', after: 0 }) + rule(1150);
  const right = P('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { sz: 24, b: true, jc: 'center', after: 0 }) + P('Độc lập - Tự do - Hạnh phúc', { sz: 26, b: true, jc: 'center', after: 0 }) + rule(950);
  return box + P('', { after: 0 }) + layout([[3900, left], [5560, right]]);
}
const kvDots = (label: string, value: string) => PR([[`${label}: `, {}], [value || dots + dots, {}]], { after: 60 });

// ---------- Ô dùng chung ----------
const ORG: Field[] = [
  { k: 'chuQuan', label: 'Cơ quan chủ quản', def: 'ĐẠI HỌC QUỐC GIA HÀ NỘI', me: true },
  { k: 'coQuan', label: 'Cơ quan', def: 'TRƯỜNG ĐẠI HỌC KINH TẾ', me: true },
  { k: 'boPhan', label: 'Bộ phận, đơn vị', ph: 'Khoa Kinh tế phát triển', me: true },
  { k: 'diaDanh', label: 'Địa danh', def: 'Hà Nội', me: true },
  { k: 'ngay', label: 'Ngày', type: 'date' },
];
const ME: Field[] = [
  { k: 'hoTen', label: 'Họ và tên', me: true },
  { k: 'chucVu', label: 'Chức vụ, chức danh', me: true },
  { k: 'donVi', label: 'Đơn vị công tác', ph: 'Khoa Kinh tế phát triển', me: true },
];
const KINH_GUI_TRUONG = '- Hiệu trưởng Trường Đại học Kinh tế - ĐHQGHN;\n- Lãnh đạo đơn vị.';
const sumRows = (v: Values, k: string, col: number) => RW(v, k).reduce((a, r) => a + parseMoney(r[col] ?? ''), 0);
const slugFile = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^\w]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
const HD_NC = ['Nghiên cứu lý thuyết', 'Điều tra khảo sát', 'Xây dựng mô hình thử nghiệm', 'Sổ tay nghiên cứu', 'Viết báo cáo khoa học', 'Hội thảo khoa học', 'Tập huấn', 'Các hoạt động khác'];
const KP_ROWS = ['Trả công lao động trực tiếp và thuê chuyên gia', 'Nguyên, vật liệu, năng lượng', 'Thiết bị, máy móc', 'Xây dựng, sửa chữa nhỏ', 'Chi khác'];
// "01/2027" → "01 năm 2027"; trống thì để chỗ điền tay.
const monthYear = (s: string) => { const m = s.match(/^(\d{1,2})\s*[/.-]\s*(\d{4})$/); return m ? `${m[1].padStart(2, '0')} năm ${m[2]}` : s || '…… năm ……'; };

// ---------- Đề cương NCKH: tiến độ và phụ lục dự toán ----------
const PAGE = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
// "0,8" hoặc "0.8" → 0.8; "25.000.000" → 25000000.
const num = (s: string) => { const t = String(s ?? '').trim(); if (!t) return 0; return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t) || 0; };
const isTitle = (t: string) => /^\s*(chuyên đề|thù lao)/i.test(t);
const isTask = (t: string) => /^\s*công việc/i.test(t);
// Bảng có cột TT tự đánh cho dòng chuyên đề; dòng "Công việc …" in nghiêng, không đánh số.
function rowsTable(cols: Col[], rows: { cells: string[]; no: string; b?: boolean; i?: boolean }[], foot?: string[]) {
  const total = cols.reduce((a, c) => a + c.w, 0);
  const ws = cols.map((c) => Math.round((c.w * TW) / total));
  const cell = (w: number, t: string, c: Col, o: R = {}) => tc(w, P(t, { sz: TSZ, jc: c.type === 'money' || c.type === 'number' ? 'right' : c.k === '_stt' ? 'center' : 'left', after: 0, line: 240, ...o }));
  const head = `<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>${cols.map((c, i) => tc(ws[i], P(c.label, { b: true, sz: TSZ, jc: 'center', after: 0, line: 240 }))).join('')}</w:tr>`;
  const body = rows.map((r) => `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="400"/></w:trPr>${cols.map((c, i) => cell(ws[i], i === 0 ? r.no : r.cells[i - 1] ?? '', c, { b: r.b, i: r.i })).join('')}</w:tr>`).join('');
  const f = foot ? `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cols.map((c, i) => cell(ws[i], foot[i] ?? '', c, { b: true })).join('')}</w:tr>` : '';
  return `<w:tbl><w:tblPr><w:tblW w:w="${TW}" w:type="dxa"/>${B1}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0"/></w:tblPr><w:tblGrid>${ws.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${head}${body}${f}</w:tbl>${P('', { after: 60 })}`;
}
const TT: Col = { k: '_stt', label: 'TT', w: 600 };
function tienDoTable(rows: string[][]) {
  const f = rows.filter((r) => r.some((x) => String(x ?? '').trim()));
  let n = 0;
  const out = (f.length ? f : [['', '', '', ''], ['', '', '', ''], ['', '', '', '']]).map((r) => (isTask(r[0] ?? '') ? { cells: r, no: '', i: true } : { cells: r, no: r.some((x) => x?.trim()) ? String(++n) : '' }));
  return rowsTable([TT, { k: 'hd', label: 'Hoạt động nghiên cứu', w: 4000 }, { k: 'tu', label: 'Từ tháng', w: 1000 }, { k: 'den', label: 'Đến tháng', w: 1000 }, { k: 'sp', label: 'Sản phẩm khoa học', w: 2600 }], out);
}
type CongLd = { rows: { cells: string[]; no: string; b?: boolean; i?: boolean }[]; total: number };
// Phụ lục 2: thành tiền = hệ số × định mức × số tháng quy đổi (cột 7 = 3 × 5 × 6); dòng tiêu đề cộng các dòng bên dưới.
function congLd(rows: string[][]): CongLd {
  const f = rows.filter((r) => r.some((x) => String(x ?? '').trim()));
  const amt = f.map((r) => (num(r[1]) && num(r[4]) ? Math.round(num(r[1]) * parseMoney(r[3] ?? '') * num(r[4])) : 0));
  const head = f.map((r) => !num(r[1]) && !num(r[4]));
  const sub = f.map((r, i) => {
    if (!head[i]) return amt[i];
    let t = 0;
    for (let j = i + 1; j < f.length; j++) {
      if ((head[j] && (!isTask(f[j][0] ?? '') || isTask(r[0] ?? ''))) || (!head[j] && isTitle(f[j][0] ?? ''))) break; // chuyên đề cộng cả các công việc; dừng ở tiêu đề kế tiếp hoặc dòng thù lao
      if (!head[j]) t += amt[j];
    }
    return t;
  });
  let n = 0;
  return {
    total: amt.reduce((a, b) => a + b, 0),
    rows: f.map((r, i) => ({
      cells: [r[0] ?? '', r[1] ?? '', r[2] ?? '', parseMoney(r[3] ?? '') ? vnd(parseMoney(r[3] ?? '')) : '', r[4] ?? '', sub[i] ? vnd(sub[i]) : ''],
      no: (head[i] && !isTask(r[0] ?? '')) || (!head[i] && isTitle(r[0] ?? '')) ? String(++n) : '',
      b: head[i] && !isTask(r[0] ?? ''),
      i: isTask(r[0] ?? ''),
    })),
  };
}
function phuLuc(tong: number[], khoan: number[], nam2: number[], pl2: CongLd, chiKhac: string[][]) {
  const m = (n: number) => (n ? vnd(n) : '');
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const nam1 = tong.map((t, i) => Math.max(0, t - nam2[i]));
  const title = (a: string, b: string) => P(a, { b: true, jc: 'center', after: 0, keep: true }) + P(b, { b: true, jc: 'center', after: 60, keep: true }) + P('Đơn vị tính: đồng', { i: true, jc: 'right', after: 0, keep: true });
  const pl1 = rowsTable([TT, { k: 'nd', label: 'Nội dung các khoản chi', w: 2300 }, { k: 't', label: 'Tổng kinh phí', w: 1600, type: 'money' }, { k: 'k', label: 'Trong đó, khoán chi theo quy định', w: 1600, type: 'money' }, { k: 'n1', label: 'Năm thứ nhất', w: 1600, type: 'money' }, { k: 'n2', label: 'Năm thứ hai', w: 1600, type: 'money' }],
    KP_ROWS.map((name, i) => ({ cells: [name, m(tong[i]), m(khoan[i]), m(nam1[i]), m(nam2[i])], no: String(i + 1) })),
    ['', 'Tổng cộng', m(sum(tong)), m(sum(khoan)), m(sum(nam1)), m(sum(nam2))]);
  const pl2t = pl2.rows.length ? pl2.rows : [{ cells: ['', '', '', '', '', ''], no: '' }, { cells: ['', '', '', '', '', ''], no: '' }];
  const pl2Table = rowsTable([TT, { k: 'nd', label: 'Các nội dung, công việc', w: 2900 }, { k: 'hs', label: 'Hệ số lao động khoa học', w: 900, type: 'number' }, { k: 'sn', label: 'Số người', w: 800, type: 'number' }, { k: 'dm', label: 'Định mức thù lao tháng', w: 1500, type: 'money' }, { k: 'th', label: 'Số tháng quy đổi', w: 900, type: 'number' }, { k: 'tt', label: 'Thành tiền (7=3×5×6)', w: 1600, type: 'money' }],
    pl2t, ['', 'CỘNG', '', '', '', '', m(pl2.total)]);
  const ck = chiKhac.filter((r) => r.some((x) => String(x ?? '').trim()));
  const pl3 = rowsTable([TT, { k: 'nd', label: 'Nội dung', w: 3300 }, { k: 'dg', label: 'Diễn giải (số lượng × đơn giá)', w: 3300 }, { k: 't', label: 'Thành tiền', w: 1800, type: 'money' }],
    (ck.length ? ck : [['', '', ''], ['', '', '']]).map((r, i) => ({ cells: [r[0] ?? '', r[1] ?? '', m(parseMoney(r[2] ?? ''))], no: ck.length ? String(i + 1) : '' })),
    ['', 'CỘNG', '', m(ck.reduce((a, r) => a + parseMoney(r[2] ?? ''), 0))]);
  return PAGE + P('Phụ lục 1', { b: true, i: true, after: 0 }) + title('DỰ TOÁN KINH PHÍ', '') + pl1
    + PAGE + P('Phụ lục 2', { b: true, i: true, after: 0 }) + title('DỰ TOÁN CÔNG LAO ĐỘNG KHOA HỌC', '') + pl2Table
    + PAGE + P('Phụ lục 3', { b: true, i: true, after: 0 }) + title('DỰ TOÁN CHI KHÁC', '') + pl3;
}

// ---------- Các mẫu ----------
export const FORMS: FormDef[] = [
  {
    key: 'de-nghi-thanh-toan', label: 'Giấy đề nghị thanh toán', group: 'Tài chính',
    note: 'Chỉ dùng khi không tải được từ phần mềm. Bình thường tải Giấy đề nghị thanh toán có sẵn trên phần mềm dự trù (dutru.ueb.edu.vn) rồi ký. Đề nghị thanh toán các khoản đã chi, kèm chứng từ gốc. Số tiền và bằng chữ tự tính từ bảng.',
    fields: [...ORG, { k: 'kinhGui', label: 'Kính gửi', type: 'textarea', def: '- Hiệu trưởng Trường Đại học Kinh tế - ĐHQGHN;\n- Phòng Kế hoạch - Tài chính.', wide: true }, { k: 'hoTen', label: 'Họ tên người đề nghị', me: true }, { k: 'donVi', label: 'Bộ phận (hoặc địa chỉ)', me: true },
      { k: 'noiDung', label: 'Nội dung thanh toán', type: 'textarea', wide: true, ph: 'Thanh toán chi phí tổ chức Hội thảo …' },
      { k: 'khoan', label: 'Các khoản đề nghị thanh toán', type: 'rows', cols: [{ k: 'nd', label: 'Nội dung', w: 5200 }, { k: 'ct', label: 'Số chứng từ', w: 1600 }, { k: 'tien', label: 'Số tiền (đồng)', w: 2000, type: 'money' }], sum: 'tien', def: [['', '', '']] },
      { k: 'kemTheo', label: 'Số chứng từ gốc kèm theo', type: 'number', def: '' }],
    file: (v) => `De_nghi_thanh_toan_${slugFile(S(v, 'hoTen'))}`,
    body: (v) => orgHeader(v) + title('GIẤY ĐỀ NGHỊ THANH TOÁN') + kinhGui(S(v, 'kinhGui')) + kv('Họ và tên người đề nghị thanh toán', S(v, 'hoTen')) + kv('Bộ phận (hoặc địa chỉ)', S(v, 'donVi')) + kv('Nội dung thanh toán', S(v, 'noiDung'))
      + grid([{ k: 'nd', label: 'Nội dung', w: 5200 }, { k: 'ct', label: 'Số chứng từ', w: 1600 }, { k: 'tien', label: 'Số tiền (đồng)', w: 2000, type: 'money' }], RW(v, 'khoan'), { sum: 'tien' })
      + money('Tổng số tiền đề nghị thanh toán', sumRows(v, 'khoan', 2)) + kv('Kèm theo', S(v, 'kemTheo') ? `${S(v, 'kemTheo')} chứng từ gốc.` : '')
      + signs([{ t: 'NGƯỜI DUYỆT' }, { t: 'KẾ TOÁN TRƯỞNG' }, { t: 'PHỤ TRÁCH BỘ PHẬN' }, { t: 'NGƯỜI ĐỀ NGHỊ', name: S(v, 'hoTen') }]),
  },
  {
    key: 'de-nghi-tam-ung', label: 'Giấy đề nghị tạm ứng', group: 'Tài chính',
    note: 'Đề nghị tạm ứng kinh phí trước khi thực hiện công việc, có thời hạn thanh toán tạm ứng.',
    fields: [...ORG, { k: 'kinhGui', label: 'Kính gửi', type: 'textarea', def: '- Hiệu trưởng Trường Đại học Kinh tế - ĐHQGHN;\n- Phòng Kế hoạch - Tài chính.', wide: true }, { k: 'hoTen', label: 'Họ tên người đề nghị', me: true }, { k: 'donVi', label: 'Bộ phận (hoặc địa chỉ)', me: true },
      { k: 'soTien', label: 'Số tiền đề nghị tạm ứng (đồng)', type: 'money' }, { k: 'lyDo', label: 'Lý do tạm ứng', type: 'textarea', wide: true, ph: 'Tạm ứng kinh phí tổ chức Hội thảo … theo dự toán đã duyệt' }, { k: 'thoiHan', label: 'Thời hạn thanh toán', ph: 'Trước ngày 31/12/2026' }],
    file: (v) => `De_nghi_tam_ung_${slugFile(S(v, 'hoTen'))}`,
    body: (v) => orgHeader(v) + title('GIẤY ĐỀ NGHỊ TẠM ỨNG') + kinhGui(S(v, 'kinhGui')) + kv('Tên tôi là', S(v, 'hoTen')) + kv('Bộ phận (hoặc địa chỉ)', S(v, 'donVi'))
      + money('Đề nghị cho tạm ứng số tiền', parseMoney(S(v, 'soTien'))) + kv('Lý do tạm ứng', S(v, 'lyDo')) + kv('Thời hạn thanh toán', S(v, 'thoiHan'))
      + signs([{ t: 'THỦ TRƯỞNG ĐƠN VỊ' }, { t: 'KẾ TOÁN TRƯỞNG' }, { t: 'PHỤ TRÁCH BỘ PHẬN' }, { t: 'NGƯỜI ĐỀ NGHỊ TẠM ỨNG', name: S(v, 'hoTen') }]),
  },
  {
    key: 'danh-sach-chi-tra', label: 'Danh sách chi trả, ký nhận', group: 'Tài chính',
    note: 'Danh sách người nhận tiền (bồi dưỡng, thù lao, hỗ trợ…) có cột ký nhận, tự cộng tổng và viết bằng chữ.',
    fields: [...ORG, { k: 'tieuDe', label: 'Tên danh sách', def: 'DANH SÁCH CHI TRẢ VÀ KÝ NHẬN', wide: true }, { k: 'noiDung', label: 'Nội dung chi', wide: true, ph: 'Chi bồi dưỡng báo cáo viên Hội thảo … ngày …' },
      { k: 'ds', label: 'Danh sách', type: 'rows', cols: [{ k: 'ten', label: 'Họ và tên', w: 2400 }, { k: 'dv', label: 'Đơn vị', w: 1900 }, { k: 'nd', label: 'Nội dung', w: 1900 }, { k: 'tien', label: 'Số tiền (đồng)', w: 1500, type: 'money' }], sum: 'tien', def: [['', '', '', ''], ['', '', '', '']] }],
    file: (v) => `Danh_sach_chi_tra_${slugFile(S(v, 'noiDung'))}`,
    body: (v) => {
      const rows = RW(v, 'ds').map((r) => [...r, '']);
      const total = sumRows(v, 'ds', 3);
      return orgHeader(v) + title((S(v, 'tieuDe') || 'DANH SÁCH CHI TRẢ VÀ KÝ NHẬN').toUpperCase(), S(v, 'noiDung'))
        + grid([{ k: 'ten', label: 'Họ và tên', w: 2400 }, { k: 'dv', label: 'Đơn vị', w: 1800 }, { k: 'nd', label: 'Nội dung', w: 1800 }, { k: 'tien', label: 'Số tiền (đồng)', w: 1500, type: 'money' }, { k: 'ky', label: 'Ký nhận', w: 1300 }], rows, { sum: 'tien', minRows: 5 })
        + PR([['Tổng số tiền bằng chữ: ', {}], [total ? `${numberToWords(total)}./.` : dots, { i: true }]], { after: 60 })
        + signs([{ t: 'NGƯỜI LẬP' }, { t: 'KẾ TOÁN' }, { t: 'THỦ TRƯỞNG ĐƠN VỊ' }]);
    },
  },
  {
    key: 'phieu-trinh', label: 'Phiếu trình giải quyết công việc', group: 'Hành chính',
    note: 'Điền thẳng vào mẫu Phiếu trình của Trường (giữ nguyên bảng luân chuyển: ngày giờ nhận, ký, trả, chuyển cho). Mục để trống giữ dấu chấm để điền tay.',
    original: { href: '/mau/Phieu_trinh_giai_quyet_cong_viec.docx', label: 'Tải mẫu gốc (trống)' },
    build: async (v) => (await import('./phieuTrinh')).buildPhieuTrinh(v),
    fields: [
      { k: 'boPhan', label: 'Khoa, phòng trình', ph: 'Khoa Kinh tế phát triển', me: true },
      { k: 'kinhGui', label: 'Kính gửi', def: 'Ban Giám hiệu Trường Đại học Kinh tế', wide: true },
      { k: 'tenCongViec', label: 'Tên công việc', type: 'textarea', wide: true, ph: 'Trình kế hoạch tổ chức chương trình …' },
      { k: 'deXuat', label: 'Đề xuất', type: 'textarea', wide: true, ph: 'Kính trình BGH và Phòng … xem xét, phê duyệt' },
      { k: 'hoSo', label: 'Hồ sơ kèm theo (mỗi dòng một tài liệu)', type: 'textarea', wide: true },
      { k: 'canBo', label: 'Cán bộ thực hiện (mỗi dòng một người)', type: 'textarea', me: true },
    ],
    file: (v) => `Phieu_trinh_${slugFile(S(v, 'tenCongViec').slice(0, 40))}`,
    body: (v) => title('PHIẾU TRÌNH GIẢI QUYẾT CÔNG VIỆC') + kv('Tên công việc', S(v, 'tenCongViec')) + kv('Đề xuất', S(v, 'deXuat')),
  },
  {
    key: 'danh-gia-cong-chuc', label: 'Phiếu đánh giá, phân loại công chức (ĐG.01)', group: 'Hành chính',
    note: 'Mẫu ĐG.01 của ĐHQGHN (Mẫu số 02 theo Nghị định 02/VBHN-BNV). Bạn điền phần tự đánh giá; phần ý kiến tập thể, lãnh đạo và kết quả của Giám đốc ĐHQGHN để dòng chấm điền tay. Tiêu chí phân loại (Điều 18 đến 21) có trong mẫu gốc.',
    original: { href: 'https://docs.google.com/document/d/1bEDSKVQcABC2u4046j1xHS8XzLXF_t0O/edit', label: 'Mở mẫu gốc (tài khoản VNU)' },
    fields: [
      { k: 'nam', label: 'Năm đánh giá', ph: '2026' }, { k: 'coQuan', label: 'Tên đơn vị', def: 'Trường Đại học Kinh tế', me: true },
      { k: 'hoTen', label: 'Họ và tên', me: true }, { k: 'chucVu', label: 'Chức vụ, chức danh', me: true }, { k: 'donVi', label: 'Đơn vị công tác', me: true },
      { k: 'ngach', label: 'Ngạch công chức' }, { k: 'bac', label: 'Bậc' }, { k: 'heSo', label: 'Hệ số lương' },
      { k: 'c1', label: '1. Chấp hành đường lối, chủ trương, chính sách của Đảng và pháp luật của Nhà nước', type: 'textarea', wide: true },
      { k: 'c2', label: '2. Phẩm chất chính trị, đạo đức, lối sống, tác phong và lề lối làm việc', type: 'textarea', wide: true },
      { k: 'c3', label: '3. Năng lực, trình độ chuyên môn, nghiệp vụ', type: 'textarea', wide: true },
      { k: 'c4', label: '4. Tiến độ và kết quả thực hiện nhiệm vụ', type: 'textarea', wide: true },
      { k: 'c5', label: '5. Tinh thần trách nhiệm và phối hợp trong thực hiện nhiệm vụ', type: 'textarea', wide: true },
      { k: 'c6', label: '6. Thái độ phục vụ nhân dân', type: 'textarea', wide: true },
      { k: 'c7', label: '7. Kết quả hoạt động của cơ quan, tổ chức, đơn vị được giao lãnh đạo, quản lý (nếu có)', type: 'textarea', wide: true },
      { k: 'c8', label: '8. Năng lực lãnh đạo, quản lý (nếu có)', type: 'textarea', wide: true },
      { k: 'c9', label: '9. Năng lực tập hợp, đoàn kết công chức (nếu có)', type: 'textarea', wide: true },
      { k: 'uuNhuoc', label: 'II.1. Đánh giá ưu, nhược điểm', type: 'textarea', wide: true },
      { k: 'phanLoai', label: 'II.2. Tự phân loại', type: 'select', options: ['', 'Hoàn thành xuất sắc nhiệm vụ', 'Hoàn thành tốt nhiệm vụ', 'Hoàn thành nhiệm vụ nhưng còn hạn chế về năng lực', 'Không hoàn thành nhiệm vụ'], def: '' },
      { k: 'ngay', label: 'Ngày tự đánh giá', type: 'date' },
    ],
    file: (v) => `DG01_${slugFile(S(v, 'hoTen'))}`,
    body: (v) => {
      const items = ['1. Chấp hành đường lối, chủ trương, chính sách của Đảng và pháp luật của Nhà nước:', '2. Phẩm chất chính trị, đạo đức, lối sống, tác phong và lề lối làm việc:', '3. Năng lực, trình độ chuyên môn, nghiệp vụ:', '4. Tiến độ và kết quả thực hiện nhiệm vụ:', '5. Tinh thần trách nhiệm và phối hợp trong thực hiện nhiệm vụ:', '6. Thái độ phục vụ nhân dân:', '7. Kết quả hoạt động của cơ quan, tổ chức, đơn vị được giao lãnh đạo, quản lý:', '8. Năng lực lãnh đạo, quản lý:', '9. Năng lực tập hợp, đoàn kết công chức:'];
      return dgHeader(v, 'Mẫu ĐG 01', '02') + title('PHIẾU ĐÁNH GIÁ VÀ PHÂN LOẠI CÔNG CHỨC', `Năm ${S(v, 'nam') || '……'}`)
        + kvDots('Họ và tên', S(v, 'hoTen')) + kvDots('Chức vụ, chức danh', S(v, 'chucVu')) + kvDots('Đơn vị công tác', S(v, 'donVi'))
        + P(`Ngạch công chức: ${S(v, 'ngach') || '……………………'}    Bậc: ${S(v, 'bac') || '…………'}    Hệ số lương: ${S(v, 'heSo') || '…………'}`, { after: 60 })
        + section('I. TỰ ĐÁNH GIÁ KẾT QUẢ CÔNG TÁC, TU DƯỠNG, RÈN LUYỆN CỦA CÔNG CHỨC')
        + items.map((t, i) => P(t, { after: 0, keep: true }) + answer(S(v, `c${i + 1}`))).join('')
        + section('II. TỰ ĐÁNH GIÁ, PHÂN LOẠI CỦA CÔNG CHỨC') + P('1. Đánh giá ưu, nhược điểm:', { after: 0, keep: true }) + answer(S(v, 'uuNhuoc'), 2)
        + P('2. Phân loại đánh giá:', { after: 0, keep: true })
        + P('Công chức căn cứ các tiêu chí từ điều 18 đến điều 21 Nghị định số 02/VBHN-BNV để tự phân loại đánh giá theo một trong bốn mức sau: Hoàn thành xuất sắc nhiệm vụ; hoàn thành tốt nhiệm vụ; hoàn thành nhiệm vụ nhưng còn hạn chế về năng lực; không hoàn thành nhiệm vụ.', { i: true, sz: 26, after: 60 })
        + (S(v, 'phanLoai') ? P(S(v, 'phanLoai'), { b: true, first: 567, after: 60 }) : dotLines(1))
        + signRight(dgDate(S(v, 'ngay')), 'Công chức tự đánh giá', '(ký, ghi rõ họ và tên)', S(v, 'hoTen'))
        + section('III. Ý KIẾN CỦA TẬP THỂ ĐƠN VỊ VÀ LÃNH ĐẠO TRỰC TIẾP QUẢN LÝ CÔNG CHỨC')
        + P('1. Ý kiến của tập thể đơn vị nơi công chức công tác:', { after: 0, keep: true }) + dotLines(2)
        + P('2. Nhận xét của lãnh đạo trực tiếp quản lý công chức:', { after: 0, keep: true }) + dotLines(2)
        + signRight(dgDate(''), 'Thủ trưởng trực tiếp đánh giá', '(ký, ghi rõ họ và tên)')
        + section('IV. KẾT QUẢ ĐÁNH GIÁ, PHÂN LOẠI CÔNG CHỨC CỦA GIÁM ĐỐC ĐHQGHN')
        + P('1. Nhận xét ưu, nhược điểm:', { after: 0, keep: true }) + dotLines(2)
        + P('2. Kết quả đánh giá, phân loại công chức:', { after: 0, keep: true })
        + P('(Phân loại đánh giá theo 1 trong 4 mức sau: Hoàn thành xuất sắc nhiệm vụ; hoàn thành tốt nhiệm vụ; hoàn thành nhiệm vụ nhưng còn hạn chế về năng lực; không hoàn thành nhiệm vụ)', { i: true, sz: 26, after: 60 }) + dotLines(2)
        + signRight(dgDate(''), 'Giám đốc', '(ký, ghi rõ họ và tên, đóng dấu)');
    },
  },
  {
    key: 'danh-gia-vien-chuc', label: 'Phiếu đánh giá, phân loại viên chức, người lao động (ĐG.02)', group: 'Hành chính',
    note: 'Mẫu ĐG.02 của ĐHQGHN (Mẫu số 03 theo Nghị định 02/VBHN-BNV), dùng cho giảng viên, chuyên viên, người lao động. Bạn điền phần tự đánh giá; phần ý kiến tập thể, lãnh đạo và cấp có thẩm quyền để dòng chấm điền tay. Tiêu chí phân loại (Điều 25 đến 28) có trong mẫu gốc.',
    original: { href: 'https://docs.google.com/document/d/1eOFPVzBqSBorPlK5mRSAVh_1YmyE76ge/edit', label: 'Mở mẫu gốc (tài khoản VNU)' },
    fields: [
      { k: 'nam', label: 'Năm đánh giá', ph: '2026' }, { k: 'coQuan', label: 'Tên đơn vị', def: 'Trường Đại học Kinh tế', me: true },
      { k: 'hoTen', label: 'Họ và tên', me: true }, { k: 'chucVu', label: 'Chức danh nghề nghiệp', me: true }, { k: 'donVi', label: 'Đơn vị công tác', me: true },
      { k: 'hang', label: 'Hạng chức danh nghề nghiệp (viên chức)' }, { k: 'bac', label: 'Bậc' }, { k: 'heSo', label: 'Hệ số lương' },
      { k: 'c1', label: '1. Kết quả thực hiện công việc hoặc nhiệm vụ theo hợp đồng làm việc/hợp đồng lao động đã ký kết và những nhiệm vụ đột xuất', type: 'textarea', wide: true },
      { k: 'c2', label: '2. Việc thực hiện quy định về đạo đức nghề nghiệp', type: 'textarea', wide: true },
      { k: 'c3', label: '3. Tinh thần trách nhiệm, thái độ phục vụ nhân dân, tinh thần hợp tác với đồng nghiệp và việc thực hiện quy tắc ứng xử', type: 'textarea', wide: true },
      { k: 'c4', label: '4. Việc thực hiện các nghĩa vụ khác của viên chức/người lao động', type: 'textarea', wide: true },
      { k: 'c5', label: '5. Năng lực lãnh đạo, quản lí, điều hành và tổ chức thực hiện nhiệm vụ (viên chức quản lí)', type: 'textarea', wide: true },
      { k: 'c6', label: '6. Kết quả hoạt động của đơn vị được giao phụ trách (viên chức quản lí)', type: 'textarea', wide: true },
      { k: 'uuNhuoc', label: 'II.1. Đánh giá ưu, nhược điểm', type: 'textarea', wide: true },
      { k: 'phanLoai', label: 'II.2. Tự phân loại', type: 'select', options: ['', ...PHAN_LOAI], def: '' },
      { k: 'ngay', label: 'Ngày tự đánh giá', type: 'date' },
    ],
    file: (v) => `DG02_${slugFile(S(v, 'hoTen'))}`,
    body: (v) => {
      const items = ['1. Kết quả thực hiện công việc hoặc nhiệm vụ theo hợp đồng làm việc/hợp đồng lao động đã ký kết và những nhiệm vụ đột xuất', '2. Việc thực hiện quy định về đạo đức nghề nghiệp', '3. Tinh thần trách nhiệm, thái độ phục vụ nhân dân, tinh thần hợp tác với đồng nghiệp và việc thực hiện quy tắc ứng xử của viên chức/người lao động', '4. Việc thực hiện các nghĩa vụ khác của viên chức/người lao động'];
      const ql = ['5. Năng lực lãnh đạo, quản lí, điều hành và tổ chức thực hiện nhiệm vụ', '6. Kết quả hoạt động của đơn vị được giao phụ trách'];
      return dgHeader(v, 'Mẫu ĐG 02', '03') + title('PHIẾU ĐÁNH GIÁ VÀ PHÂN LOẠI VIÊN CHỨC, NGƯỜI LAO ĐỘNG', `Năm ${S(v, 'nam') || '……'}`)
        + kvDots('Họ và tên', S(v, 'hoTen')) + kvDots('Chức danh nghề nghiệp', S(v, 'chucVu')) + kvDots('Đơn vị công tác', S(v, 'donVi'))
        + P(`Hạng chức danh nghề nghiệp (đối với viên chức): ${S(v, 'hang') || '…………'}    Bậc: ${S(v, 'bac') || '…………'}    Hệ số lương: ${S(v, 'heSo') || '…………'}`, { after: 60 })
        + section('I. TỰ ĐÁNH GIÁ KẾT QUẢ CÔNG TÁC, TU DƯỠNG, RÈN LUYỆN')
        + items.map((t, i) => P(t, { after: 0, keep: true }) + answer(S(v, `c${i + 1}`))).join('')
        + P('Viên chức quản lí đánh giá thêm các nội dung sau:', { i: true, after: 0, keep: true })
        + ql.map((t, i) => P(t, { after: 0, keep: true }) + answer(S(v, `c${i + 5}`))).join('')
        + section('II. TỰ ĐÁNH GIÁ, PHÂN LOẠI CỦA VIÊN CHỨC, NGƯỜI LAO ĐỘNG') + P('1. Đánh giá ưu, nhược điểm', { after: 0, keep: true }) + answer(S(v, 'uuNhuoc'), 3)
        + P('2. Phân loại đánh giá', { after: 0, keep: true })
        + P('VC, NLĐ căn cứ vào quy định tại điều 25 đến điều 28 Nghị định số 02/VBHN để tự phân loại đánh giá theo một trong bốn mức sau: Hoàn thành xuất sắc nhiệm vụ; hoàn thành tốt nhiệm vụ; hoàn thành nhiệm vụ; không hoàn thành nhiệm vụ.', { i: true, sz: 26, after: 60 })
        + (S(v, 'phanLoai') ? P(S(v, 'phanLoai'), { b: true, first: 567, after: 60 }) : dotLines(2))
        + signRight(dgDate(S(v, 'ngay')), 'Viên chức/NLĐ tự đánh giá', '(ký, ghi rõ họ và tên)', S(v, 'hoTen'))
        + section('III. Ý KIẾN CỦA TẬP THỂ ĐƠN VỊ VÀ LÃNH ĐẠO TRỰC TIẾP QUẢN LÍ VIÊN CHỨC VÀ NGƯỜI LAO ĐỘNG')
        + P('1. Ý kiến của tập thể đơn vị nơi viên chức và người lao động công tác', { after: 0, keep: true }) + dotLines(3)
        + P('2. Nhận xét của lãnh đạo trực tiếp quản lý viên chức và người lao động', { after: 0, keep: true }) + dotLines(3)
        + P('3. Nhận xét ưu, nhược điểm', { after: 0, keep: true }) + dotLines(3)
        + signRight(dgDate(''), 'Thủ trưởng trực tiếp đánh giá', '(ký, ghi rõ họ và tên)')
        + section('IV. KẾT QUẢ ĐÁNH GIÁ, PHÂN LOẠI VIÊN CHỨC, NGƯỜI LAO ĐỘNG CỦA CẤP CÓ THẨM QUYỀN')
        + P('1. Đánh giá ưu, nhược điểm', { after: 0, keep: true }) + dotLines(3)
        + P('2. Kết quả phân loại viên chức, người lao động', { after: 0, keep: true })
        + P('(Phân loại đánh giá theo 1 trong 4 mức sau: Hoàn thành xuất sắc nhiệm vụ; hoàn thành tốt nhiệm vụ; hoàn thành nhiệm vụ; không hoàn thành nhiệm vụ)', { i: true, sz: 26, after: 60 }) + dotLines(3)
        + signRight(dgDate(''), 'THỦ TRƯỞNG ĐƠN VỊ', '(ký, ghi rõ họ và tên, đóng dấu)');
    },
  },
  {
    key: 'bao-cao-cong-viec', label: 'Báo cáo công việc tuần, tháng', group: 'Hành chính',
    note: 'Kết quả kỳ này, tồn tại, kế hoạch kỳ tới và đề xuất; dùng cho báo cáo tuần hoặc tháng.',
    fields: [...ORG, { k: 'ky', label: 'Loại báo cáo', type: 'select', options: ['tuần', 'tháng'], def: 'tuần' }, { k: 'kyBaoCao', label: 'Kỳ báo cáo', ph: 'Tuần 46 (từ 09/11 đến 13/11/2026)' }, { k: 'hoTen', label: 'Người báo cáo', me: true }, { k: 'chucVu', label: 'Chức vụ', me: true },
      { k: 'ketQua', label: 'I. Kết quả thực hiện', type: 'rows', cols: [{ k: 'cv', label: 'Công việc', w: 3600 }, { k: 'kq', label: 'Kết quả, tiến độ', w: 3400 }, { k: 'gc', label: 'Ghi chú', w: 1800 }], def: [['', '', '']] },
      { k: 'tonTai', label: 'II. Tồn tại, khó khăn', type: 'textarea', wide: true },
      { k: 'keHoach', label: 'III. Kế hoạch kỳ tới', type: 'rows', cols: [{ k: 'cv', label: 'Công việc', w: 4600 }, { k: 'han', label: 'Thời hạn', w: 1800 }, { k: 'ng', label: 'Người phụ trách', w: 2400 }], def: [['', '', '']] },
      { k: 'deXuat', label: 'IV. Đề xuất, kiến nghị', type: 'textarea', wide: true }],
    file: (v) => `Bao_cao_${S(v, 'ky') === 'tháng' ? 'thang' : 'tuan'}_${slugFile(S(v, 'kyBaoCao'))}`,
    body: (v) => orgHeader(v) + title(`BÁO CÁO CÔNG VIỆC ${(S(v, 'ky') || 'tuần').toUpperCase()}`, S(v, 'kyBaoCao'))
      + kv('Người báo cáo', [S(v, 'hoTen'), S(v, 'chucVu')].filter(Boolean).join(' - '))
      + section('I. KẾT QUẢ THỰC HIỆN') + grid([{ k: 'cv', label: 'Công việc', w: 3600 }, { k: 'kq', label: 'Kết quả, tiến độ', w: 3400 }, { k: 'gc', label: 'Ghi chú', w: 1800 }], RW(v, 'ketQua'), { minRows: 3 })
      + section('II. TỒN TẠI, KHÓ KHĂN') + textBlock(S(v, 'tonTai'))
      + section('III. KẾ HOẠCH ' + ((S(v, 'ky') || 'tuần') === 'tháng' ? 'THÁNG TỚI' : 'TUẦN TỚI')) + grid([{ k: 'cv', label: 'Công việc', w: 4600 }, { k: 'han', label: 'Thời hạn', w: 1800 }, { k: 'ng', label: 'Người phụ trách', w: 2400 }], RW(v, 'keHoach'), { minRows: 3 })
      + section('IV. ĐỀ XUẤT, KIẾN NGHỊ') + textBlock(S(v, 'deXuat'))
      + signs([{ t: 'XÁC NHẬN CỦA PHỤ TRÁCH ĐƠN VỊ' }, { t: 'NGƯỜI BÁO CÁO', name: S(v, 'hoTen') }]),
  },
  {
    key: 'don-cong-tac', label: 'Đơn xin đi công tác', group: 'Hành chính',
    note: 'Đơn cá nhân xin đi công tác trong nước hoặc nước ngoài, có ý kiến của lãnh đạo đơn vị.',
    fields: [{ k: 'kinhGui', label: 'Kính gửi', type: 'textarea', def: KINH_GUI_TRUONG, wide: true }, ...ME, { k: 'noiDen', label: 'Nơi đến công tác', ph: 'Đại học Kyoto, Nhật Bản' }, { k: 'tuNgay', label: 'Từ ngày', type: 'date' }, { k: 'denNgay', label: 'Đến ngày', type: 'date' },
      { k: 'mucDich', label: 'Mục đích, nội dung công tác', type: 'textarea', wide: true }, { k: 'phuongTien', label: 'Phương tiện', ph: 'Máy bay' }, { k: 'kinhPhi', label: 'Kinh phí', type: 'select', options: ['Đơn vị chi trả', 'Bên mời chi trả', 'Đề tài, dự án chi trả', 'Tự túc'], def: 'Đơn vị chi trả' },
      { k: 'banGiao', label: 'Người nhận bàn giao công việc', wide: true }, { k: 'diaDanh', label: 'Địa danh', def: 'Hà Nội', me: true }, { k: 'ngay', label: 'Ngày làm đơn', type: 'date' }],
    file: (v) => `Don_di_cong_tac_${slugFile(S(v, 'hoTen'))}`,
    body: (v) => nationHeader() + title('ĐƠN XIN ĐI CÔNG TÁC') + kinhGui(S(v, 'kinhGui'))
      + kv('Tôi tên là', S(v, 'hoTen')) + kv('Chức vụ, chức danh', S(v, 'chucVu')) + kv('Đơn vị công tác', S(v, 'donVi'))
      + P(`Tôi làm đơn này kính đề nghị cho phép tôi đi công tác tại ${S(v, 'noiDen') || dots} từ ngày ${vnDate(S(v, 'tuNgay'))} đến ngày ${vnDate(S(v, 'denNgay'))}.`, { first: 567 })
      + kv('Mục đích, nội dung công tác', S(v, 'mucDich')) + kv('Phương tiện', S(v, 'phuongTien')) + kv('Kinh phí', S(v, 'kinhPhi'))
      + P(`Trong thời gian đi công tác, công việc của tôi được bàn giao cho ${S(v, 'banGiao') || dots}. Tôi xin chấp hành đúng quy định và báo cáo kết quả sau chuyến công tác.`, { first: 567 })
      + P('Trân trọng cảm ơn./.', { first: 567 })
      + signs([{ t: 'Ý KIẾN CỦA LÃNH ĐẠO ĐƠN VỊ', sub: '(Ký, ghi rõ họ tên)' }, { t: 'NGƯỜI LÀM ĐƠN', name: S(v, 'hoTen') }], dateLine(S(v, 'diaDanh'), S(v, 'ngay'))),
  },
  {
    key: 'de-cuong-hoc-phan', label: 'Đề cương học phần', group: 'Giảng dạy, nghiên cứu',
    note: 'Bố cục đề cương học phần thông dụng: thông tin chung, mục tiêu, chuẩn đầu ra, nội dung, học liệu, đánh giá. Đối chiếu mẫu hiện hành của Trường trước khi nộp.',
    fields: [...ORG.slice(0, 3), { k: 'tenHp', label: 'Tên học phần', wide: true }, { k: 'tenTa', label: 'Tên tiếng Anh', wide: true }, { k: 'maHp', label: 'Mã học phần' }, { k: 'soTc', label: 'Số tín chỉ', type: 'number' }, { k: 'loai', label: 'Loại học phần', type: 'select', options: ['Bắt buộc', 'Tự chọn'], def: 'Bắt buộc' }, { k: 'tienQuyet', label: 'Học phần tiên quyết' },
      { k: 'gioHoc', label: 'Phân bổ giờ', ph: 'Lý thuyết 30; Thảo luận 15; Tự học 90', wide: true }, { k: 'giangVien', label: 'Giảng viên (mỗi dòng một người)', type: 'textarea', wide: true, me: true },
      { k: 'mucTieu', label: 'Mục tiêu học phần', type: 'textarea', wide: true }, { k: 'clo', label: 'Chuẩn đầu ra (CLO)', type: 'rows', cols: [{ k: 'ma', label: 'Mã CLO', w: 1100 }, { k: 'mt', label: 'Mô tả chuẩn đầu ra', w: 5800 }, { k: 'md', label: 'Mức độ (Bloom)', w: 1900 }], def: [['CLO1', '', ''], ['CLO2', '', '']] },
      { k: 'tomTat', label: 'Tóm tắt nội dung', type: 'textarea', wide: true },
      { k: 'noiDung', label: 'Nội dung chi tiết, lịch trình', type: 'rows', cols: [{ k: 'tuan', label: 'Tuần/Buổi', w: 1100 }, { k: 'nd', label: 'Nội dung', w: 4600 }, { k: 'clo', label: 'CLO', w: 1100 }, { k: 'ht', label: 'Hình thức dạy học', w: 2000 }], def: [['1', '', '', ''], ['2', '', '', '']] },
      { k: 'hocLieuBb', label: 'Học liệu bắt buộc (mỗi dòng một tài liệu)', type: 'textarea', wide: true }, { k: 'hocLieuTk', label: 'Học liệu tham khảo', type: 'textarea', wide: true },
      { k: 'danhGia', label: 'Kiểm tra, đánh giá', type: 'rows', cols: [{ k: 'ht', label: 'Hình thức', w: 3600 }, { k: 'tt', label: 'Tỷ trọng (%)', w: 1500 }, { k: 'clo', label: 'CLO đánh giá', w: 1800 }, { k: 'gc', label: 'Ghi chú', w: 1900 }], def: [['Chuyên cần', '10', '', ''], ['Bài tập, kiểm tra giữa kỳ', '30', '', ''], ['Thi cuối kỳ', '60', '', '']] },
      { k: 'diaDanh', label: 'Địa danh', def: 'Hà Nội', me: true }, { k: 'ngay', label: 'Ngày', type: 'date' }],
    file: (v) => `De_cuong_${slugFile(S(v, 'maHp') || S(v, 'tenHp'))}`,
    body: (v) => orgHeader(v) + title('ĐỀ CƯƠNG HỌC PHẦN', S(v, 'tenHp').toUpperCase())
      + section('1. Thông tin chung') + kv('Tên học phần (tiếng Việt)', S(v, 'tenHp'), { left: 284 }) + kv('Tên học phần (tiếng Anh)', S(v, 'tenTa'), { left: 284 }) + kv('Mã học phần', S(v, 'maHp'), { left: 284 }) + kv('Số tín chỉ', S(v, 'soTc'), { left: 284 })
      + kv('Loại học phần', S(v, 'loai'), { left: 284 }) + kv('Học phần tiên quyết', S(v, 'tienQuyet') || 'Không', { left: 284 }) + kv('Phân bổ giờ', S(v, 'gioHoc'), { left: 284 }) + kv('Giảng viên', lines(S(v, 'giangVien')).join('; '), { left: 284 })
      + section('2. Mục tiêu học phần') + textBlock(S(v, 'mucTieu'))
      + section('3. Chuẩn đầu ra học phần') + grid([{ k: 'ma', label: 'Mã CLO', w: 1100 }, { k: 'mt', label: 'Mô tả chuẩn đầu ra', w: 5800 }, { k: 'md', label: 'Mức độ (Bloom)', w: 1900 }], RW(v, 'clo'), { stt: false })
      + section('4. Tóm tắt nội dung học phần') + textBlock(S(v, 'tomTat'))
      + section('5. Nội dung chi tiết và lịch trình') + grid([{ k: 'tuan', label: 'Tuần/ Buổi', w: 1100 }, { k: 'nd', label: 'Nội dung', w: 4600 }, { k: 'clo', label: 'CLO', w: 1100 }, { k: 'ht', label: 'Hình thức dạy học', w: 2000 }], RW(v, 'noiDung'), { stt: false, minRows: 3 })
      + section('6. Học liệu') + P('6.1. Học liệu bắt buộc', { i: true, after: 0 }) + (lines(S(v, 'hocLieuBb')).map((t, n) => P(`[${n + 1}] ${t}`, { left: 284 })).join('') || P(`[1] ${dots}`, { left: 284 }))
      + P('6.2. Học liệu tham khảo', { i: true, after: 0 }) + (lines(S(v, 'hocLieuTk')).map((t, n) => P(`[${n + 1}] ${t}`, { left: 284 })).join('') || P(`[1] ${dots}`, { left: 284 }))
      + section('7. Phương pháp, hình thức kiểm tra, đánh giá') + grid([{ k: 'ht', label: 'Hình thức', w: 3600 }, { k: 'tt', label: 'Tỷ trọng (%)', w: 1500 }, { k: 'clo', label: 'CLO đánh giá', w: 1800 }, { k: 'gc', label: 'Ghi chú', w: 1900 }], RW(v, 'danhGia'))
      + signs([{ t: 'TRƯỞNG KHOA' }, { t: 'CHỦ NHIỆM BỘ MÔN' }, { t: 'GIẢNG VIÊN BIÊN SOẠN', name: lines(S(v, 'giangVien'))[0] ?? '' }], dateLine(S(v, 'diaDanh'), S(v, 'ngay'))),
  },
  {
    key: 'thuyet-minh-de-tai', label: 'Đề cương đề tài NCKH', group: 'Giảng dạy, nghiên cứu',
    note: 'Đề cương chi tiết đề án/dự án/dự án tư vấn chính sách/dự án chuyển giao thương mại hóa theo mẫu của Trường Đại học Kinh tế (21 mục). Phần thông tin chủ trì được nhớ cho lần sau; dự toán chi tiết (Phụ lục) lập ở mẫu "Dự toán, quyết toán kinh phí".',
    fields: [
      { k: 'ten', label: '1. Tên (tiếng Việt)', type: 'textarea', wide: true }, { k: 'tenTa', label: 'Tên tiếng Anh', type: 'textarea', wide: true },
      { k: 'soThang', label: '2. Thời gian thực hiện (tháng)', type: 'number', def: '12' }, { k: 'batDau', label: 'Bắt đầu (tháng/năm)', ph: '01/2027' }, { k: 'ketThuc', label: 'Kết thúc (tháng/năm)', ph: '12/2027' },
      { k: 'linhVuc', label: '3. Lĩnh vực ưu tiên', ph: 'Giải pháp xã hội' },
      { k: 'trung', label: '4. Có trùng với đề án/dự án đã hoặc đang tiến hành? (nếu có, nêu lý do)', type: 'textarea', def: 'Không trùng.', wide: true },
      { k: 'hoTen', label: '5.1 Chủ trì: Họ và tên', me: true }, { k: 'ngaySinh', label: 'Ngày, tháng, năm sinh', me: true }, { k: 'gioiTinh', label: 'Nam/Nữ', type: 'select', options: ['', 'Nam', 'Nữ'], def: '' }, { k: 'chuyenMon', label: 'Chuyên môn đào tạo', ph: 'Tiến sĩ Kinh tế', me: true },
      { k: 'chucVu', label: 'Chức vụ', me: true }, { k: 'donVi', label: 'Đơn vị công tác', ph: 'Khoa …, Trường Đại học Kinh tế, ĐHQGHN', me: true }, { k: 'dienThoai', label: 'Điện thoại', me: true }, { k: 'email', label: 'E-mail', me: true },
      { k: 'diaChi', label: 'Địa chỉ liên hệ', def: '144 Xuân Thủy, Cầu Giấy, Hà Nội', wide: true, me: true },
      { k: 'hoatDong', label: 'Tóm tắt hoạt động nghiên cứu của chủ trì', type: 'rows', cols: [{ k: 'tg', label: 'Thời gian', w: 1000 }, { k: 'ten', label: 'Tên đề tài/công trình', w: 3600 }, { k: 'tc', label: 'Tư cách tham gia', w: 1600 }, { k: 'cap', label: 'Cấp quản lý/nơi công bố', w: 2600 }], def: [['', '', '', '']] },
      { k: 'sdh', label: 'Đào tạo sau đại học trong 5 năm gần nhất', type: 'rows', cols: [{ k: 'tg', label: 'Thời gian', w: 1400 }, { k: 'ncs', label: 'Tên nghiên cứu sinh', w: 3700 }, { k: 'ths', label: 'Tên học viên cao học', w: 3700 }], def: [['', '', '']] },
      { k: 'phoiHop', label: '6. Cơ quan phối hợp và cộng tác viên chính', type: 'rows', cols: [{ k: 'cq', label: 'Cơ quan phối hợp', w: 3200 }, { k: 'ten', label: 'Họ và tên', w: 3000 }, { k: 'vt', label: 'Vai trò', w: 2600 }], def: [['', '', 'Thành viên chính'], ['', '', 'Thư ký khoa học']] },
      { k: 'tongQuan', label: '7.1 Tổng quan cơ sở lý luận và các nghiên cứu liên quan', type: 'textarea', wide: true, rows: 4 },
      { k: 'boiCanh', label: '7.2 Bối cảnh chính sách và tính thời sự', type: 'textarea', wide: true, rows: 3 },
      { k: 'khoangTrong', label: '7.3 Vấn đề thực tiễn đặt ra và khoảng trống cần nghiên cứu', type: 'textarea', wide: true, rows: 3 },
      { k: 'lyDo', label: '7.4 Lý do lựa chọn', type: 'textarea', wide: true }, { k: 'nhiemVu', label: '7.5 Các nhiệm vụ nghiên cứu chính', type: 'textarea', wide: true },
      { k: 'diaBan', label: '8. Địa bàn tiến hành nghiên cứu', type: 'textarea', wide: true },
      { k: 'mucTieuTq', label: '9.1 Mục tiêu tổng quát', type: 'textarea', wide: true }, { k: 'mucTieuCt', label: '9.2 Mục tiêu cụ thể (mỗi dòng một mục tiêu)', type: 'textarea', wide: true },
      { k: 'doiTuong', label: '10. Đối tượng và phạm vi nghiên cứu', type: 'textarea', wide: true }, { k: 'phuongPhap', label: '11. Các phương pháp nghiên cứu được sử dụng', type: 'textarea', wide: true, rows: 3 },
      { k: 'chuyenDe', label: '12. Các chuyên đề nghiên cứu dự kiến', type: 'rows', cols: [{ k: 'ten', label: 'Tên chuyên đề', w: 5200 }, { k: 'sp', label: 'Sản phẩm', w: 3600 }], def: [['', 'Báo cáo chuyên đề'], ['', 'Báo cáo chuyên đề']] },
      { k: 'cauTruc', label: '13. Cấu trúc dự kiến báo cáo kết quả (mỗi dòng một phần)', type: 'textarea', wide: true, def: 'Phần 1. Cơ sở lý luận\nPhần 2. Thực trạng\nPhần 3. Giải pháp và kiến nghị' },
      { k: 'daNganh', label: '14. Tính đa ngành và liên ngành', type: 'textarea', wide: true }, { k: 'coSo', label: '15. Khả năng sử dụng cơ sở vật chất, trang thiết bị', type: 'textarea', wide: true }, { k: 'hopTac', label: '16. Khả năng hợp tác quốc tế', type: 'textarea', wide: true },
      { k: 'hoatDongNc', label: '17. Các hoạt động nghiên cứu', type: 'checks', options: HD_NC, def: 'Nghiên cứu lý thuyết\nĐiều tra khảo sát\nViết báo cáo khoa học\nHội thảo khoa học', wide: true },
      { k: 'kqKhoaHoc', label: '18.1 Kết quả khoa học', type: 'textarea', wide: true },
      { k: 'sanPham', label: '18.2 Kết quả ứng dụng (sản phẩm)', type: 'rows', cols: [{ k: 'nhom', label: 'Nhóm sản phẩm', w: 3000 }, { k: 'sp', label: 'Sản phẩm dự kiến/minh chứng nghiệm thu', w: 5800 }], def: [['Báo cáo tổng hợp', ''], ['Bài báo khoa học', '']] },
      { k: 'tiepNhan', label: 'Địa chỉ tiếp nhận dự kiến', wide: true },
      { k: 'kqDaoTao', label: '18.3 Kết quả đào tạo', type: 'textarea', wide: true }, { k: 'kqNangLuc', label: '18.4 Tăng cường năng lực và khả năng ứng dụng', type: 'textarea', wide: true },
      { k: 'khungTienDo', label: '19. Khung tiến độ', type: 'textarea', wide: true, def: 'Khung tiến độ dự kiến: 12 tháng kể từ khi nhiệm vụ được phê duyệt. Các mốc thời gian trong bảng được ký hiệu từ T1 đến T12, tương ứng với các tháng thực hiện.' },
      { k: 'tienDo', label: '19. Nội dung và tiến độ thực hiện (dòng "Công việc …" ghi dưới chuyên đề)', type: 'rows', cols: [{ k: 'hd', label: 'Hoạt động nghiên cứu', w: 4000 }, { k: 'tu', label: 'Từ tháng', w: 1100 }, { k: 'den', label: 'Đến tháng', w: 1100 }, { k: 'sp', label: 'Sản phẩm khoa học', w: 2600 }],
        def: [['Xây dựng đề cương chi tiết, kế hoạch khảo sát và phân công nhiệm vụ', 'T1', 'T1', 'Đề cương triển khai'], ['Chuyên đề 1: ', 'T1', 'T2', 'Báo cáo chuyên đề'], ['Công việc 1: ', '', '', ''], ['Chuyên đề 2: ', 'T2', 'T3', 'Báo cáo chuyên đề'], ['Hoàn thiện báo cáo tổng hợp, hồ sơ nghiệm thu', 'T12', 'T12', 'Báo cáo tổng hợp']] },
      { k: 'luuY', label: 'Lưu ý về tiến độ (nếu có)', type: 'textarea', wide: true },
      { k: 'nguon', label: '20. Nguồn kinh phí', type: 'select', options: ['Quỹ phát triển tiềm lực KH&CN', 'Nguồn ngân sách nhà nước', 'Nguồn khác'], def: 'Quỹ phát triển tiềm lực KH&CN' },
      { k: 'canCuKp', label: '20. Căn cứ xác định kinh phí', type: 'textarea', wide: true, ph: 'Kinh phí được xác định theo khối lượng thực hiện các chuyên đề, phạm vi khảo sát, số buổi hội thảo và định mức chi của đơn vị chủ trì.' },
      { k: 'kinhPhi', label: '20. Phân bổ kinh phí dự kiến (để trống "Trả công lao động" và "Chi khác" thì lấy tổng từ Phụ lục 2, Phụ lục 3)', type: 'rows', cols: [{ k: 'kc', label: 'Khoản chi', w: 3400 }, { k: 'tong', label: 'Tổng số (đồng)', w: 1800, type: 'money' }, { k: 'khoan', label: 'Trong đó khoán chi (đồng)', w: 1800, type: 'money' }, { k: 'nam2', label: 'Phần chi năm thứ hai (đồng)', w: 1800, type: 'money' }], def: KP_ROWS.map((r) => [r, '', '', '']) },
      { k: 'phuLuc', label: 'Kèm phụ lục dự toán', type: 'select', options: ['Có', 'Không'], def: 'Có' },
      { k: 'congLd', label: 'Phụ lục 2. Dự toán công lao động khoa học (dòng "Chuyên đề …", "Công việc …" để trống hệ số; thành tiền = hệ số × định mức × số tháng)', type: 'rows', cols: [{ k: 'nd', label: 'Nội dung, công việc / chức danh', w: 3800 }, { k: 'hs', label: 'Hệ số', w: 900 }, { k: 'sn', label: 'Số người', w: 900 }, { k: 'dm', label: 'Định mức (đồng/tháng)', w: 1800, type: 'money' }, { k: 'th', label: 'Số tháng quy đổi', w: 1100 }],
        def: [['Chuyên đề 1: ', '', '', '', ''], ['Công việc 1: ', '', '', '', ''], ['Thành viên chính đề tài', '0,8', '1', '25000000', '0,3'], ['Chuyên đề 2: ', '', '', '', ''], ['Công việc 1: ', '', '', '', ''], ['Thành viên chính đề tài', '0,8', '1', '25000000', '0,3'], ['Thù lao chủ nhiệm đề tài', '1,0', '1', '25000000', '1,2'], ['Thù lao thư ký khoa học', '0,3', '1', '25000000', '1,2']] },
      { k: 'chiKhac', label: 'Phụ lục 3. Dự toán chi khác', type: 'rows', cols: [{ k: 'nd', label: 'Nội dung', w: 3400 }, { k: 'dg', label: 'Diễn giải (số lượng × đơn giá)', w: 3400 }, { k: 'tien', label: 'Thành tiền (đồng)', w: 2000, type: 'money' }], sum: 'tien',
        def: [['Kinh phí quản lý, điều phối nhiệm vụ', '', ''], ['Hội thảo khoa học', '', ''], ['Nghiệm thu và đánh giá kết quả', '', ''], ['In ấn, văn phòng phẩm', '', '']] },
      { k: 'tlViet', label: '21.1 Tài liệu tiếng Việt (mỗi dòng một tài liệu)', type: 'textarea', wide: true, rows: 3 }, { k: 'tlAnh', label: '21.2 Tài liệu tiếng Anh', type: 'textarea', wide: true, rows: 3 },
      { k: 'diaDanh', label: 'Địa danh', def: 'Hà Nội', me: true }, { k: 'ngay', label: 'Ngày', type: 'date' }],
    file: (v) => `De_cuong_NCKH_${slugFile(S(v, 'ten'))}`,
    body: (v) => {
      const L = { left: 0, first: 0 } as P;
      const head = layout([[3900, P('ĐẠI HỌC QUỐC GIA HÀ NỘI', { sz: 26, jc: 'center', after: 0 }) + P('TRƯỜNG ĐẠI HỌC KINH TẾ', { sz: 26, b: true, jc: 'center', after: 0 }) + rule(1150)],
        [5560, P('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { sz: 24, b: true, jc: 'center', after: 0 }) + P('Độc lập - Tự do - Hạnh phúc', { sz: 26, b: true, jc: 'center', after: 0 }) + rule(950)]]);
      const sub = (t: string) => P(t, { b: true, i: true, before: 60, after: 60, keep: true });
      const kp = RW(v, 'kinhPhi');
      const kpCols: Col[] = [{ k: 'n', label: 'Nguồn kinh phí', w: 2150 }, { k: 't', label: 'Tổng số', w: 1200, type: 'number' }, ...KP_ROWS.map((l, i) => ({ k: `c${i}`, label: l, w: 1200, type: 'number' as const }))];
      const byKhoan = (col: number) => KP_ROWS.map((name, i) => parseMoney((kp.find((r) => r[0] === name) ?? kp[i] ?? [])[col] ?? ''));
      const pl2 = congLd(RW(v, 'congLd'));
      const pl3 = RW(v, 'chiKhac').reduce((a, r) => a + parseMoney(r[2] ?? ''), 0);
      const tong = byKhoan(1).map((n, i) => n || (i === 0 ? pl2.total : i === 4 ? pl3 : 0)), khoan = byKhoan(2), khong = tong.map((t, i) => Math.max(0, t - khoan[i]));
      const nam2 = byKhoan(3);
      const sumOf = (a: number[]) => a.reduce((x, y) => x + y, 0);
      const tr = (n: number) => { if (!n) return ''; const t = Math.round(n / 1000) / 1000; const [i, f] = String(t).split('.'); return vnd(Number(i)) + (f ? `,${f}` : ''); };
      const row = (label: string, a: number[]) => [label, tr(sumOf(a)), ...a.map(tr)];
      const quy = S(v, 'nguon') !== 'Nguồn ngân sách nhà nước';
      const kpRows = [row('Tổng kinh phí', tong), row(`Trong đó: ${S(v, 'nguon') || 'Quỹ phát triển tiềm lực KH&CN'}`, tong), row('a. Kinh phí khoán chi', khoan), row('b. Kinh phí không khoán chi', khong), ...(quy ? [row('Nguồn ngân sách nhà nước', [0, 0, 0, 0, 0])] : [])];
      const checks = lines(S(v, 'hoatDongNc'));
      const tl = (s: string) => (lines(s).length ? lines(s).map((t, i) => P(`${i + 1}. ${t.replace(/^\d+[.)]\s*/, '')}`, { left: 284, first: -284 })).join('') : P(dots + dots.slice(0, 13)));
      return head + P('ĐỀ CƯƠNG CHI TIẾT', { b: true, sz: 30, jc: 'center', before: 240, after: 0, keep: true })
        + P('(đề án/dự án/dự án tư vấn chính sách/dự án chuyển giao thương mại hóa)', { i: true, jc: 'center', after: 240 })
        + section('1. Tên đề án/dự án/dự án tư vấn chính sách/dự án chuyển giao thương mại hóa') + kv('Tiếng Việt', S(v, 'ten'), L) + kv('Tiếng Anh', S(v, 'tenTa'), L)
        + PR([['2. Thời gian thực hiện: ', { b: true }], [S(v, 'soThang') ? `${S(v, 'soThang')} tháng` : '…… tháng', {}]], { after: 60, keep: true })
        + P(`Bắt đầu từ tháng ${monthYear(S(v, 'batDau'))} đến tháng ${monthYear(S(v, 'ketThuc'))}`, { after: 60 })
        + section('3. Đề tài thuộc lĩnh vực ưu tiên:') + P(S(v, 'linhVuc') || dots)
        + section('4. Đề án/dự án/dự án tư vấn chính sách/dự án chuyển giao thương mại hóa có trùng với một Đề án/dự án/dự án tư vấn chính sách/dự án chuyển giao thương mại hóa đã hoặc đang tiến hành không? Nếu có, nêu lý do') + textBlock(S(v, 'trung'))
        + section('5. Chủ trì') + kv('5.1 Họ và tên', S(v, 'hoTen'))
        + layout([[5200, kvS('Ngày, tháng, năm sinh', S(v, 'ngaySinh'))], [4260, kvS('Nam/Nữ', S(v, 'gioiTinh'))]])
        + kv('Chuyên môn đào tạo', S(v, 'chuyenMon')) + kv('Chức vụ', S(v, 'chucVu')) + kv('Đơn vị công tác', S(v, 'donVi')) + kv('Địa chỉ liên hệ', S(v, 'diaChi'))
        + layout([[5200, kvS('Điện thoại', S(v, 'dienThoai'))], [4260, kvS('E-mail', S(v, 'email'))]])
        + P('Tóm tắt hoạt động nghiên cứu của chủ trì (các chương trình, đề tài nghiên cứu khoa học đã tham gia, các công trình đã công bố liên quan tới phương hướng của đề tài)', { i: true, before: 60, keep: true })
        + grid([{ k: 'tg', label: 'Thời gian', w: 1000 }, { k: 'ten', label: 'Tên đề tài/công trình', w: 3600 }, { k: 'tc', label: 'Tư cách tham gia', w: 1600 }, { k: 'cap', label: 'Cấp quản lý/nơi công bố', w: 2600 }], RW(v, 'hoatDong'), { stt: false, minRows: 3 })
        + P('Đào tạo sau đại học trong 5 năm gần nhất', { i: true, keep: true })
        + grid([{ k: 'tg', label: 'Thời gian', w: 1400 }, { k: 'ncs', label: 'Tên nghiên cứu sinh', w: 3700 }, { k: 'ths', label: 'Tên học viên cao học', w: 3700 }], RW(v, 'sdh'), { stt: false })
        + section('6. Cơ quan phối hợp và cộng tác viên chính') + P('(Ghi rõ các đơn vị và cá nhân đã được mời và nhận lời mời tham gia đề tài; mỗi cá nhân tham gia đề tài phải có bản Lý lịch khoa học theo biểu mẫu BM 02/2008/ĐHKT-NCKH và ý kiến xác nhận đồng ý tham gia thực hiện đề tài)', { i: true, keep: true })
        + grid([{ k: 'cq', label: 'Cơ quan phối hợp', w: 3200 }, { k: 'ten', label: 'Họ và tên', w: 3000 }, { k: 'vt', label: 'Vai trò', w: 2600 }], RW(v, 'phoiHop'))
        + section('7. THUYẾT MINH SỰ CẦN THIẾT HÌNH THÀNH ĐỀ ÁN/DỰ ÁN')
        + sub('7.1. Tổng quan cơ sở lý luận và các nghiên cứu liên quan') + textBlock(S(v, 'tongQuan'))
        + sub('7.2. Bối cảnh chính sách và tính thời sự') + textBlock(S(v, 'boiCanh'))
        + sub('7.3. Vấn đề thực tiễn đặt ra và khoảng trống cần nghiên cứu') + textBlock(S(v, 'khoangTrong'))
        + sub('7.4. Lý do lựa chọn') + textBlock(S(v, 'lyDo'))
        + sub('7.5. Các nhiệm vụ nghiên cứu chính') + textBlock(S(v, 'nhiemVu'))
        + section('8. ĐỊA BÀN TIẾN HÀNH NGHIÊN CỨU') + textBlock(S(v, 'diaBan'))
        + section('9. MỤC TIÊU') + sub('9.1. Mục tiêu tổng quát') + textBlock(S(v, 'mucTieuTq')) + sub('9.2. Mục tiêu cụ thể') + textBlock(S(v, 'mucTieuCt'))
        + section('10. ĐỐI TƯỢNG VÀ PHẠM VI NGHIÊN CỨU') + textBlock(S(v, 'doiTuong'))
        + section('11. CÁC PHƯƠNG PHÁP NGHIÊN CỨU ĐƯỢC SỬ DỤNG') + textBlock(S(v, 'phuongPhap'))
        + section('12. CÁC CHUYÊN ĐỀ NGHIÊN CỨU DỰ KIẾN')
        + (RW(v, 'chuyenDe').filter((r) => r.some(Boolean)).map((r, i) => PR([[`Chuyên đề ${i + 1}: `, { b: true }], [r[0] || dots, {}]], { first: 567, after: 0 }) + PR([['Sản phẩm: ', { i: true }], [r[1] || dots, {}]], { first: 567 })).join('') || P(dots + dots, { first: 567 }))
        + section('13. CẤU TRÚC DỰ KIẾN BÁO CÁO KẾT QUẢ') + textBlock(S(v, 'cauTruc'))
        + section('14. TÍNH ĐA NGÀNH VÀ LIÊN NGÀNH') + textBlock(S(v, 'daNganh'))
        + section('15. KHẢ NĂNG SỬ DỤNG CƠ SỞ VẬT CHẤT, TRANG THIẾT BỊ') + textBlock(S(v, 'coSo'))
        + section('16. KHẢ NĂNG HỢP TÁC QUỐC TẾ') + textBlock(S(v, 'hopTac'))
        + section('17. CÁC HOẠT ĐỘNG NGHIÊN CỨU')
        + layout([[4730, HD_NC.slice(0, 4).map((o) => P(`${checks.includes(o) ? '☒' : '☐'}  ${o}`, { after: 40 })).join('')], [4730, HD_NC.slice(4).map((o) => P(`${checks.includes(o) ? '☒' : '☐'}  ${o}`, { after: 40 })).join('')]])
        + section('18. KẾT QUẢ DỰ KIẾN') + sub('18.1. Kết quả khoa học') + textBlock(S(v, 'kqKhoaHoc'))
        + sub('18.2. Kết quả ứng dụng') + grid([{ k: 'nhom', label: 'Nhóm sản phẩm', w: 3000 }, { k: 'sp', label: 'Sản phẩm dự kiến/minh chứng nghiệm thu', w: 5800 }], RW(v, 'sanPham'))
        + kv('Địa chỉ tiếp nhận dự kiến', S(v, 'tiepNhan'))
        + sub('18.3. Kết quả đào tạo') + textBlock(S(v, 'kqDaoTao'))
        + sub('18.4. Tăng cường năng lực và khả năng ứng dụng') + textBlock(S(v, 'kqNangLuc'))
        + section('19. NỘI DUNG VÀ TIẾN ĐỘ THỰC HIỆN') + (S(v, 'khungTienDo') ? P(`- ${S(v, 'khungTienDo').replace(/^-\s*/, '')}`, { first: 567 }) : '')
        + tienDoTable(RW(v, 'tienDo')) + (S(v, 'luuY') ? PR([['Lưu ý: ', { b: true, i: true }], [S(v, 'luuY'), { i: true }]]) : '')
        + section('20. PHÂN BỔ KINH PHÍ DỰ KIẾN') + (S(v, 'canCuKp') ? textBlock(S(v, 'canCuKp'), { keep: true }) : '') + P('Đơn vị tính: triệu đồng', { i: true, jc: 'right', after: 0, keep: true })
        + grid(kpCols, kpRows, { stt: false, minRows: kpRows.length })
        + section('21. TÀI LIỆU THAM KHẢO') + sub('21.1. Tài liệu tiếng Việt') + tl(S(v, 'tlViet')) + sub('21.2. Tài liệu tiếng Anh') + tl(S(v, 'tlAnh'))
        + signs([{ t: '', sub: '' }, { t: 'CHỦ NHIỆM NHIỆM VỤ', name: S(v, 'hoTen') }], dateLine(S(v, 'diaDanh'), S(v, 'ngay')))
        + (S(v, 'phuLuc') === 'Không' ? '' : phuLuc(tong, khoan, nam2, pl2, RW(v, 'chiKhac')));
    },
  },
  {
    key: 'ly-lich-khoa-hoc', label: 'Lý lịch khoa học (Mẫu 04/KHCN)', group: 'Giảng dạy, nghiên cứu',
    note: 'Điền thẳng vào file Mẫu 04/KHCN gốc của ĐHQGHN (giữ nguyên phông, cỡ chữ, bố cục). Mục để trống giữ dấu chấm để điền tay.',
    build: async (v) => (await import('./mau04')).buildMau04(v),
    original: { href: '/mau/Mau_04_KHCN_Ly_lich_khoa_hoc.docx', label: 'Tải mẫu gốc (trống)' },
    fields: [
      { k: 'hoTen', label: '1. Họ và tên', me: true }, { k: 'namSinh', label: '2. Năm sinh', me: true }, { k: 'gioiTinh', label: 'Giới tính', type: 'select', options: ['', 'Nam', 'Nữ'], def: '' },
      { k: 'diaChi', label: '3. Địa chỉ liên hệ', wide: true, me: true }, { k: 'dienThoai', label: 'Điện thoại', me: true }, { k: 'email', label: 'Email', me: true },
      { k: 'hocVi', label: '4.1. Học vị', me: true }, { k: 'hocHam', label: '4.2. Học hàm', me: true }, { k: 'pgsNam', label: 'Năm bổ nhiệm PGS', me: true }, { k: 'pgsNoi', label: 'Tổ chức bổ nhiệm PGS', me: true }, { k: 'gsNam', label: 'Năm bổ nhiệm GS', me: true }, { k: 'gsNoi', label: 'Tổ chức bổ nhiệm GS', me: true },
      { k: 'coQuanCt', label: '5. Tên cơ quan', def: 'Trường Đại học Kinh tế - ĐHQGHN', me: true }, { k: 'boMon', label: 'Phòng TN, Bộ môn, Trung tâm, Khoa, Viện', me: true }, { k: 'diaChiCq', label: 'Địa chỉ cơ quan', def: '144 Xuân Thủy, Cầu Giấy, Hà Nội', wide: true, me: true }, { k: 'dtCq', label: 'Điện thoại cơ quan', me: true }, { k: 'emailCq', label: 'Email cơ quan', me: true },
      { k: 'daoTao', label: '6. Quá trình đào tạo', type: 'rows', cols: [{ k: 'bac', label: 'Bậc đào tạo', w: 1500 }, { k: 'noi', label: 'Nơi đào tạo', w: 3400 }, { k: 'cm', label: 'Chuyên môn', w: 2600 }, { k: 'nam', label: 'Năm tốt nghiệp', w: 1300 }], def: [['Đại học', '', '', ''], ['Thạc sĩ', '', '', ''], ['Tiến sĩ', '', '', ''], ['TSKH', '', '', '']] },
      { k: 'khoaKhac', label: '7. Các khóa đào tạo khác', type: 'rows', cols: [{ k: 'vb', label: 'Văn bằng', w: 1800 }, { k: 'ten', label: 'Tên khóa đào tạo', w: 3200 }, { k: 'noi', label: 'Nơi đào tạo', w: 2400 }, { k: 'tg', label: 'Thời gian đào tạo', w: 1400 }], def: [['', '', '', '']] },
      { k: 'sach', label: '8. Sách chuyên khảo, giáo trình (mỗi dòng một sách)', type: 'textarea', wide: true },
      { k: 'wos', label: '9.1. Số bài WoS/Scopus', type: 'number' }, { k: 'qtKhac', label: '9.2. Số bài tạp chí quốc tế khác', type: 'number' }, { k: 'trongNuoc', label: '9.3. Số bài tạp chí trong nước', type: 'number' }, { k: 'hoiNghi', label: '9.4. Số báo cáo hội nghị quốc tế', type: 'number' },
      { k: 'congBo', label: 'Danh mục công bố (mỗi dòng một công trình)', type: 'textarea', wide: true, rows: 4 },
      { k: 'shtt', label: '10. Bằng sở hữu trí tuệ', type: 'rows', cols: [{ k: 'ten', label: 'Tên và nội dung văn bằng', w: 3800 }, { k: 'so', label: 'Số, ký hiệu', w: 1800 }, { k: 'noi', label: 'Nơi cấp', w: 1800 }, { k: 'nam', label: 'Năm cấp', w: 1400 }], def: [['', '', '', '']] },
      { k: 'spNuocNgoai', label: '11.1. Số sản phẩm ứng dụng ở nước ngoài', type: 'number' }, { k: 'spTrongNuoc', label: '11.2. Số sản phẩm ứng dụng trong nước', type: 'number' },
      { k: 'sanPham', label: '11.3. Sản phẩm ứng dụng, chuyển giao', type: 'rows', cols: [{ k: 'ten', label: 'Tên sản phẩm', w: 3200 }, { k: 'tg', label: 'Thời gian, hình thức, quy mô, địa chỉ áp dụng', w: 3400 }, { k: 'cd', label: 'Công dụng', w: 2200 }], def: [['', '', '']] },
      { k: 'chuNhiem', label: '12.1. Nhiệm vụ KH&CN đã và đang chủ nhiệm', type: 'rows', cols: [{ k: 'ten', label: 'Tên nhiệm vụ/Mã số', w: 3000 }, { k: 'tg', label: 'Thời gian (bắt đầu - kết thúc)', w: 1800 }, { k: 'cq', label: 'Cơ quan quản lý nhiệm vụ, thuộc Chương trình (nếu có)', w: 2200 }, { k: 'tt', label: 'Tình trạng nhiệm vụ', w: 1800 }], def: [['', '', '', '']] },
      { k: 'thamGia', label: '12.2. Nhiệm vụ KH&CN đã và đang tham gia', type: 'rows', cols: [{ k: 'ten', label: 'Tên nhiệm vụ/Mã số', w: 3000 }, { k: 'tg', label: 'Thời gian (bắt đầu - kết thúc)', w: 1800 }, { k: 'cq', label: 'Cơ quan quản lý nhiệm vụ, thuộc Chương trình (nếu có)', w: 2200 }, { k: 'tt', label: 'Tình trạng nhiệm vụ', w: 1800 }], def: [['', '', '', '']] },
      { k: 'tsDaDt', label: '13.1. Số tiến sĩ đã đào tạo', type: 'number' }, { k: 'ncsDang', label: '13.2. Số NCS đang hướng dẫn', type: 'number' }, { k: 'thsDaDt', label: '13.3. Số thạc sĩ đã đào tạo', type: 'number' },
      { k: 'ncs', label: '13.4. Nghiên cứu sinh đã/đang hướng dẫn', type: 'rows', cols: [{ k: 'ten', label: 'Họ tên NCS', w: 1800 }, { k: 'la', label: 'Tên luận án', w: 2600 }, { k: 'vt', label: 'Vai trò hướng dẫn (chính hay phụ)', w: 1400 }, { k: 'tg', label: 'Thời gian đào tạo', w: 1300 }, { k: 'cq', label: 'Cơ quan công tác, địa chỉ liên hệ', w: 1700 }], def: [['', '', '', '', '']] },
      { k: 'ths', label: 'Thạc sĩ đã hướng dẫn', type: 'rows', cols: [{ k: 'ten', label: 'Họ tên ThS', w: 1800 }, { k: 'la', label: 'Tên luận văn', w: 2600 }, { k: 'vt', label: 'Vai trò hướng dẫn (chính hay phụ)', w: 1400 }, { k: 'tg', label: 'Thời gian đào tạo', w: 1300 }, { k: 'cq', label: 'Cơ quan công tác, địa chỉ liên hệ', w: 1700 }], def: [['', '', '', '', '']] },
      { k: 'khac', label: 'Những thông tin khác về các hoạt động KH&CN', type: 'textarea', wide: true },
      { k: 'diaDanh', label: 'Địa danh', def: 'Hà Nội', me: true }, { k: 'ngay', label: 'Ngày khai', type: 'date' },
    ],
    file: (v) => `Ly_lich_khoa_hoc_${slugFile(S(v, 'hoTen'))}`,
    body: (v) => {
      const n = (k: string) => S(v, k) || '……';
      const L = { left: 284 };
      const ncsCols: Col[] = [{ k: 'ten', label: 'Họ tên NCS/ThS', w: 1800 }, { k: 'la', label: 'Tên luận án của NCS (đã bảo vệ luận án TS hoặc đang làm NCS), luận văn của ThS', w: 2600 }, { k: 'vt', label: 'Vai trò hướng dẫn (chính hay phụ)', w: 1400 }, { k: 'tg', label: 'Thời gian đào tạo', w: 1300 }, { k: 'cq', label: 'Cơ quan công tác của TS, NCS, ThS, địa chỉ liên hệ (nếu có)', w: 1700 }];
      const sub = (label: string) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${tc(Math.round(600 * TW / 9400), P(label.split(' ')[0], { b: true, sz: TSZ, jc: 'center', after: 0 }))}${tc(TW - Math.round(600 * TW / 9400), P(label.split(' ').slice(1).join(' '), { b: true, sz: TSZ, after: 0 }), '<w:gridSpan w:val="5"/>')}</w:tr>`;
      const ncsTable = grid(ncsCols, [], { minRows: 0 }).replace(/<\/w:tbl>/, () => {
        const scale = TW / (600 + ncsCols.reduce((a, c) => a + c.w, 0));
        const ws = [600, ...ncsCols.map((c) => c.w)].map((w) => Math.round(w * scale));
        const rowsOf = (rs: string[][]) => {
          const f = rs.filter((r) => r.some((x) => x?.trim()));
          return (f.length ? f : [['', '', '', '', ''], ['', '', '', '', '']]).map((r, i) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${tc(ws[0], P(String(i + 1), { sz: TSZ, jc: 'center', after: 0 }))}${r.map((c, j) => tc(ws[j + 1], P(c ?? '', { sz: TSZ, after: 0, line: 240 }))).join('')}</w:tr>`).join('');
        };
        return `${sub('I Nghiên cứu sinh')}${rowsOf(RW(v, 'ncs'))}${sub('II Thạc sĩ')}${rowsOf(RW(v, 'ths'))}</w:tbl>`;
      });
      const head = layout([[5600, ''], [3860, P('MẪU 04/ KHCN', { b: true, sz: 26, jc: 'center', after: 0 }) + P('(Ban hành kèm theo Quyết định số     /QĐ-ĐHQGHN ngày     tháng     năm 2022 của Giám đốc Đại học Quốc gia Hà Nội)', { i: true, sz: 22, jc: 'center', after: 0, line: 240 })]]);
      const titleRow = layout([[7600, P('LÝ LỊCH KHOA HỌC', { b: true, sz: 32, jc: 'center', before: 240, after: 0 }) + P('(Dành cho các cán bộ đăng ký chủ nhiệm và tham gia thực hiện các nhiệm vụ KH&CN của ĐHQGHN)', { i: true, sz: 26, jc: 'center' })],
        [1700, `<w:tbl><w:tblPr><w:tblW w:w="1500" w:type="dxa"/>${B1}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="1500"/></w:tblGrid><w:tr><w:trPr><w:trHeight w:val="2000" w:hRule="exact"/></w:trPr>${tc(1500, P('Ảnh', { jc: 'center', sz: 24, after: 0 }) + P('3x4', { jc: 'center', sz: 24, after: 0 }))}</w:tr></w:tbl><w:p/>`]]);
      const list = (k: string) => (lines(S(v, k)).length ? lines(S(v, k)) : ['……………………………………………………………………', '……………………………………………………………………']).map((t, i) => P(`[${i + 1}] ${t}`, { left: 0 })).join('');
      return head + titleRow
        + kv('1. Họ và tên', S(v, 'hoTen')) + PR([[`2. Năm sinh: ${n('namSinh')}`, {}], [`\t\t\tGiới tính: ${n('gioiTinh')}`, {}]])
        + kv('3. Địa chỉ liên hệ', S(v, 'diaChi')) + kvS('Điện thoại', S(v, 'dienThoai')) + kv('Email', S(v, 'email'))
        + P('4. Học hàm, học vị:', { after: 60 }) + kv('4.1. Học vị', S(v, 'hocVi')) + kv('4.2. Học hàm', S(v, 'hocHam'))
        + kv('Năm được bổ nhiệm chức danh Phó Giáo sư, tổ chức bổ nhiệm', [S(v, 'pgsNam'), S(v, 'pgsNoi')].filter(Boolean).join(', ')) + kv('Năm được bổ nhiệm chức danh Giáo sư, tổ chức bổ nhiệm', [S(v, 'gsNam'), S(v, 'gsNoi')].filter(Boolean).join(', '))
        + P('5. Cơ quan công tác:', { after: 60 }) + kv('Tên cơ quan', S(v, 'coQuanCt')) + kv('Phòng TN, Bộ môn, Trung tâm, Khoa, Viện', S(v, 'boMon')) + kv('Địa chỉ Cơ quan', S(v, 'diaChiCq'))
        + section('6. Quá trình đào tạo') + grid([{ k: 'bac', label: 'Bậc đào tạo', w: 1500 }, { k: 'noi', label: 'Nơi đào tạo', w: 3400 }, { k: 'cm', label: 'Chuyên môn', w: 2600 }, { k: 'nam', label: 'Năm tốt nghiệp', w: 1300 }], RW(v, 'daoTao').length ? RW(v, 'daoTao') : [['Đại học'], ['Thạc sĩ'], ['Tiến sĩ'], ['TSKH']], { stt: false, minRows: 4, sz: 24 })
        + section('7. Các khoá đào tạo khác (nếu có)') + grid([{ k: 'vb', label: 'Văn bằng', w: 1800 }, { k: 'ten', label: 'Tên khoá đào tạo', w: 3200 }, { k: 'noi', label: 'Nơi đào tạo', w: 2400 }, { k: 'tg', label: 'Thời gian đào tạo', w: 1400 }], RW(v, 'khoaKhac'), { stt: false })
        + section('8. Sách chuyên khảo, giáo trình (Tên tác giả; tên sách, giáo trình; NXB; nơi xuất bản; năm xuất bản)') + list('sach')
        + section('9. Các công trình khoa học đã công bố')
        + P(`9.1. Số bài đăng trên các tạp chí quốc tế thuộc danh mục Web of Science/SCOPUS: ${n('wos')}`, L) + P(`9.2. Số bài báo đăng trên các tạp chí quốc tế không thuộc danh mục Web of Science/SCOPUS: ${n('qtKhac')}`, L)
        + P(`9.3. Số bài báo đăng trên các tạp chí chuyên ngành trong nước: ${n('trongNuoc')}`, L) + P(`9.4. Số báo cáo tham gia các Hội nghị khoa học Quốc tế: ${n('hoiNghi')}`, L)
        + P('Liệt kê đầy đủ các công bố nêu trên từ trước đến nay theo thứ tự thời gian, ưu tiên các dòng đầu cho 5 công trình tiêu biểu, xuất sắc nhất, các công trình có liên quan tới vấn đề chuyên môn của nhiệm vụ (tên tác giả, năm xuất bản, tên công trình, tên tạp chí, volume, trang số):', L) + list('congBo')
        + section('10. Bằng sở hữu trí tuệ đã được cấp') + grid([{ k: 'ten', label: 'Tên và nội dung văn bằng', w: 3800 }, { k: 'so', label: 'Số, Ký hiệu', w: 1800 }, { k: 'noi', label: 'Nơi cấp', w: 1800 }, { k: 'nam', label: 'Năm cấp', w: 1400 }], RW(v, 'shtt'))
        + section('11. Sản phẩm được ứng dụng, chuyển giao') + P(`11.1. Số lượng sản phẩm KH&CN ứng dụng ở nước ngoài: ${n('spNuocNgoai')}`) + P(`11.2. Số lượng sản phẩm KH&CN ứng dụng trong nước: ${n('spTrongNuoc')}`) + P('11.3. Liệt kê chi tiết các sản phẩm theo bảng sau:')
        + grid([{ k: 'ten', label: 'Tên sản phẩm', w: 3200 }, { k: 'tg', label: 'Thời gian, hình thức, quy mô, địa chỉ áp dụng', w: 3400 }, { k: 'cd', label: 'Công dụng', w: 2200 }], RW(v, 'sanPham'))
        + section('12. Nhiệm vụ KH&CN các cấp đã chủ trì hoặc tham gia') + P('12.1. Nhiệm vụ KH&CN đã và đang chủ nhiệm')
        + grid([{ k: 'ten', label: 'Tên nhiệm vụ/Mã số', w: 3000 }, { k: 'tg', label: 'Thời gian (bắt đầu - kết thúc)', w: 1800 }, { k: 'cq', label: 'Cơ quan quản lý nhiệm vụ, thuộc Chương trình (nếu có)', w: 2200 }, { k: 'tt', label: 'Tình trạng nhiệm vụ (đã nghiệm thu/ chưa nghiệm thu/ không hoàn thành)', w: 1800 }], RW(v, 'chuNhiem'), { stt: false })
        + P('12.2. Nhiệm vụ KH&CN đã và đang tham gia với tư cách thành viên')
        + grid([{ k: 'ten', label: 'Tên nhiệm vụ/Mã số', w: 3000 }, { k: 'tg', label: 'Thời gian (bắt đầu - kết thúc)', w: 1800 }, { k: 'cq', label: 'Cơ quan quản lý nhiệm vụ, thuộc Chương trình (nếu có)', w: 2200 }, { k: 'tt', label: 'Tình trạng nhiệm vụ (đã nghiệm thu/ chưa nghiệm thu/ không hoàn thành)', w: 1800 }], RW(v, 'thamGia'), { stt: false })
        + section('13. Quá trình tham gia đào tạo sau đại học') + P(`13.1. Số lượng tiến sĩ đã đào tạo: ${n('tsDaDt')}`) + P(`13.2. Số lượng NCS đang hướng dẫn: ${n('ncsDang')}`) + P(`13.3. Số lượng thạc sĩ đã đào tạo: ${n('thsDaDt')}`) + P('13.4. Thông tin chi tiết:')
        + ncsTable
        + P('NHỮNG THÔNG TIN KHÁC VỀ CÁC HOẠT ĐỘNG KH&CN', { b: true, before: 120 }) + P('Tham gia các tổ chức, hiệp hội ngành nghề; thành viên Ban biên tập các tạp chí khoa học trong và ngoài nước; thành viên các hội đồng khoa học quốc gia, quốc tế; ...', { i: true }) + textBlock(S(v, 'khac'))
        + signs([{ t: 'XÁC NHẬN CỦA\nĐƠN VỊ CHỦ TRÌ', sub: '' }, { t: 'NGƯỜI KHAI', sub: '(Họ tên và chữ ký)', name: S(v, 'hoTen') }], dateLine(S(v, 'diaDanh'), S(v, 'ngay')));
    },
  },
  // ===== Bộ hồ sơ thanh toán hoạt động (dựng theo bộ hồ sơ Kiến tập USI 18/12/2026 của Khoa KTPT) =====
  {
    key: 'de-nghi-tt-001', label: 'Giấy đề nghị thanh toán (Mẫu 001-HD) và Bảng tổng hợp', group: 'Tài chính',
    note: 'Chỉ dùng khi không tải được từ phần mềm. Bình thường tải Giấy đề nghị thanh toán có sẵn trên phần mềm dự trù (dutru.ueb.edu.vn) rồi ký. Theo bộ hồ sơ Kiến tập USI: trang 1 là Giấy đề nghị thanh toán Mẫu 001-HD (TT 107/2017/TT-BTC), trang 2 là Bảng tổng hợp thanh toán theo dự trù. Cột "Người nhận" ghi đúng "Người đề nghị" cho các khoản chi qua danh sách ký nhận; khoản trả thẳng cho nhà cung cấp ghi tên nhà cung cấp. Phần "Hình thức thanh toán" tự chia tiền theo người nhận.',
    fields: [
      { k: 'boPhan', label: 'Bộ phận', def: 'Khoa Kinh tế Phát triển', me: true },
      { k: 'maQHNS', label: 'Mã QHNS', ph: 'Để trống nếu chưa có' },
      { k: 'ngay', label: 'Ngày', type: 'date' },
      { k: 'hoTen', label: 'Người đề nghị thanh toán', me: true },
      { k: 'hoatDong', label: 'Tên hoạt động', type: 'textarea', wide: true, ph: 'Kiến tập cho sinh viên chuyên ngành … tại …, ngày …' },
      { k: 'maDuTru', label: 'Mã dự trù', ph: '20261123111315496.440' },
      { k: 'maJira', label: 'Mã Jira', ph: 'KKTPT-7439' },
      { k: 'nguon', label: 'Nguồn kinh phí', def: 'Ngân sách nhà nước (TBS)' },
      { k: 'stk', label: 'Số tài khoản người đề nghị', me: true },
      { k: 'nganHang', label: 'Ngân hàng', me: true },
      { k: 'kemTheo', label: 'Số chứng từ gốc kèm theo', type: 'number' },
      { k: 'lanhDao', label: 'Lãnh đạo ký Bảng tổng hợp', def: 'TRƯỞNG KHOA' },
      { k: 'chi', label: 'Các khoản chi (theo dự trù đã duyệt)', type: 'rows', cols: [
        { k: 'nd', label: 'Nội dung chi', w: 2300 }, { k: 'dg', label: 'Số lượng × đơn giá', w: 1500 }, { k: 'dt', label: 'Dự trù đã duyệt', w: 1300, type: 'money' },
        { k: 'dn', label: 'Đề nghị thanh toán', w: 1300, type: 'money' }, { k: 'nn', label: 'Người nhận', w: 1300 }, { k: 'ct', label: 'Chứng từ kèm theo', w: 1800 }], sum: 'dn',
        def: [['Công tác phí giảng viên đi cùng', '2 người × 200.000', '', '', 'Người đề nghị', 'Giấy cử; Giấy đi đường; Bảng kê'], ['Thuê xe (có hóa đơn)', '', '', '', 'Nhà xe', 'Hợp đồng; BB nghiệm thu, thanh lý; hóa đơn']] },
    ],
    file: (v) => `De_nghi_thanh_toan_001HD_${slugFile(S(v, 'hoatDong'))}`,
    body: (v) => {
      const rows = RW(v, 'chi').filter((r) => r.some((x) => String(x ?? '').trim()));
      const total = rows.reduce((a, r) => a + parseMoney(r[3] ?? ''), 0);
      const totalDt = rows.reduce((a, r) => a + parseMoney(r[2] ?? ''), 0);
      const groups = new Map<string, number>();
      for (const r of rows) { const k = (r[4] ?? '').trim() || 'Người đề nghị'; groups.set(k, (groups.get(k) ?? 0) + parseMoney(r[3] ?? '')); }
      const isMe = (k: string) => /người đề nghị/i.test(k);
      const htLines = [...groups].map(([k, n]) => isMe(k)
        ? `- ${vnd(n)} đồng chuyển cho người đề nghị để chi trả các khoản có danh sách ký nhận: ${S(v, 'hoTen') || dots}, số tài khoản ${S(v, 'stk') || dots}, tại Ngân hàng ${S(v, 'nganHang') || dots};`
        : `- ${vnd(n)} đồng thanh toán cho ${k} (chuyển khoản theo hợp đồng, hóa đơn);`);
      const ma = [S(v, 'maDuTru') && `mã dự trù ${S(v, 'maDuTru')}`, S(v, 'maJira') && `mã Jira ${S(v, 'maJira')}`].filter(Boolean).join(', ');
      const noiDung = `Thanh toán kinh phí tổ chức ${S(v, 'hoatDong') || dots}${ma ? ` (${ma})` : ''}, chi tiết theo Bảng tổng hợp thanh toán kèm theo.`;
      const left = P('TRƯỜNG ĐẠI HỌC KINH TẾ', { sz: 26, b: true, jc: 'left', after: 0 }) + P((S(v, 'boPhan') || 'KHOA ……………').toUpperCase(), { sz: 26, b: true, jc: 'left', after: 0 }) + P(`Mã QHNS: ${S(v, 'maQHNS') || '…………………………'}`, { sz: 26, jc: 'left', after: 0 });
      const right = P('Mẫu số 001-HD', { sz: 26, b: true, jc: 'center', after: 0 }) + P('(Ban hành kèm theo Thông tư 107/2017/TT-BTC ngày 24/11/2017 của Bộ Tài chính)', { sz: 22, i: true, jc: 'center', after: 0 });
      const d = S(v, 'ngay').match(/^(\d{4})-(\d{2})-(\d{2})$/);
      const page1 = layout([[5000, left], [4460, right]]) + title('GIẤY ĐỀ NGHỊ THANH TOÁN') + P(d ? `Ngày ${d[3]} tháng ${d[2]} năm ${d[1]}` : 'Ngày …… tháng …… năm ……', { i: true, jc: 'center', after: 200 })
        + kv('Họ và tên người đề nghị thanh toán', S(v, 'hoTen')) + kv('Bộ phận', S(v, 'boPhan')) + kv('Nội dung thanh toán', noiDung)
        + money('Số tiền', total).replace('Bằng chữ: ', 'Viết bằng chữ: ')
        + P('Hình thức thanh toán: chuyển khoản, cụ thể:', { after: 60 }) + htLines.map((t) => P(t, { first: 567, after: 40 })).join('')
        + P(`(Kèm theo ${S(v, 'kemTheo') || '………'} chứng từ gốc)`, { i: true, after: 60 })
        + signs([{ t: 'Người kí duyệt' }, { t: 'Kế toán trưởng' }, { t: 'Người đề nghị', name: S(v, 'hoTen') }]);
      const sub = `${S(v, 'hoatDong')}\n(Mã dự trù: ${S(v, 'maDuTru') || '……'} · Mã Jira: ${S(v, 'maJira') || '……'} · Nguồn: ${S(v, 'nguon') || '……'} · Hình thức: chuyển khoản)`;
      const tbl = rowsTable([TT, { k: 'nd', label: 'Nội dung chi', w: 1900 }, { k: 'dg', label: 'Số lượng × đơn giá (đồng)', w: 1400 }, { k: 'dt', label: 'Dự trù đã duyệt (đồng)', w: 1650, type: 'money' }, { k: 'dn', label: 'Đề nghị thanh toán (đồng)', w: 1650, type: 'money' }, { k: 'nn', label: 'Người nhận', w: 1000 }, { k: 'ct', label: 'Chứng từ kèm theo', w: 1500 }],
        rows.map((r, i) => ({ cells: [r[0] ?? '', r[1] ?? '', parseMoney(r[2] ?? '') ? vnd(parseMoney(r[2] ?? '')) : '', parseMoney(r[3] ?? '') ? vnd(parseMoney(r[3] ?? '')) : '', r[4] ?? '', r[5] ?? ''], no: String(i + 1) })),
        ['', 'Tổng cộng', '', totalDt ? vnd(totalDt) : '', total ? vnd(total) : '', '', '']);
      const note = [...groups].map(([k, n]) => `${isMe(k) ? 'chuyển cho người đề nghị' : `chuyển cho ${k}`}: ${vnd(n)} đồng`).join('; ');
      const page2 = PAGE + P('BẢNG TỔNG HỢP THANH TOÁN THEO DỰ TRÙ KINH PHÍ', { b: true, jc: 'center', after: 0 }) + lines(sub).map((t) => P(t, { i: true, jc: 'center', sz: 26, after: 0 })).join('') + P('', { after: 120 })
        + tbl + (note ? P(`Ghi chú: ${note}.`, { i: true, sz: 26 }) : '')
        + signs([{ t: 'NGƯỜI LẬP BẢNG', name: S(v, 'hoTen') }, { t: (S(v, 'lanhDao') || 'TRƯỞNG KHOA').toUpperCase() }]);
      return page1 + page2;
    },
  },
  {
    key: 'hop-dong-thue', label: 'Hợp đồng thuê dịch vụ, Biên bản nghiệm thu và thanh lý', group: 'Tài chính',
    note: 'Theo Hợp đồng thuê xe của bộ hồ sơ Kiến tập USI (Điều 1–6) và Biên bản nghiệm thu, thanh lý đi kèm. Các điều khoản đã điền sẵn câu chữ của bản mẫu; sửa lại nếu thuê dịch vụ khác. Giá trị hợp đồng, bằng chữ và giá trị thanh lý tự tính từ bảng.',
    guide: [
      'Soạn theo báo giá của đơn vị được chọn trong 03 báo giá: tên công ty, mã số thuế, loại xe, số lượng, đơn giá, tổng tiền phải khớp báo giá và Tờ trình xét chọn.',
      'Trình file mẫu hợp đồng và biên bản lên Jira, kèm 03 báo giá và Tờ trình, để Ban Giám hiệu duyệt trước khi in ký.',
      'Đại diện Bên A là Phó Hiệu trưởng, không ghi tên cán bộ Khoa; ghi kèm quyết định phân công công tác làm căn cứ ủy quyền.',
      'Căn cứ dự trù chỉ ghi tên dự trù, không ghi số phiếu và mã Jira. Phần xe chỉ ghi số chỗ và biển số, không ghi tên lái xe.',
      'Kiểm tra địa chỉ, điện thoại, tên ngân hàng và số tài khoản hiện hành của Bên B trước khi in ký.',
      'Được duyệt trên Jira thì nộp bản cứng cho Phòng KH-TC; Phòng (kế toán) trình Ban Giám hiệu ký, đóng dấu Trường.',
    ],
    original: { href: 'https://drive.google.com/file/d/1gUle0YFE6DyrvLUd4ZykSBvF-KBVP8ah/view', label: 'Xem hợp đồng mẫu (Kiến tập USI)' },
    fields: [
      { k: 'tieuDe', label: 'Tên hợp đồng', def: 'HỢP ĐỒNG THUÊ XE' },
      { k: 'soHD', label: 'Số hợp đồng', def: '……/2026/HĐTX' },
      { k: 'veViec', label: 'Về việc', wide: true, ph: 'thuê xe đưa đón đoàn kiến tập tại Công ty …' },
      { k: 'ngay', label: 'Ngày ký', type: 'date' },
      { k: 'canCu', label: 'Căn cứ (mỗi dòng một căn cứ)', type: 'textarea', wide: true, rows: 6, def: 'Căn cứ Bộ luật Dân sự số 91/2015/QH13 ngày 24/11/2015;\nCăn cứ Luật Thương mại số 36/2005/QH11 ngày 14/6/2005;\nCăn cứ Kế hoạch số ……/KH-ĐHKT ngày …/…/…… về việc ……;\nCăn cứ Quyết định số ……/QĐ-ĐHKT ngày …/…/…… của Trường Đại học Kinh tế về việc phân công công tác của Hiệu trưởng và các Phó Hiệu trưởng;\nCăn cứ Dự trù kinh phí …… (ghi tên dự trù) đã được phê duyệt;\nCăn cứ nhu cầu và khả năng của hai bên.' },
      { k: 'noiKy', label: 'Địa điểm ký', def: 'Trường Đại học Kinh tế – Đại học Quốc gia Hà Nội', wide: true },
      { k: 'benA', label: 'Bên A (bên thuê)', def: 'TRƯỜNG ĐẠI HỌC KINH TẾ – ĐẠI HỌC QUỐC GIA HÀ NỘI', wide: true },
      { k: 'diaChiA', label: 'Địa chỉ Bên A', def: '144 Xuân Thủy, phường Cầu Giấy, thành phố Hà Nội', wide: true },
      { k: 'mstA', label: 'Mã số thuế Bên A' }, { k: 'dtA', label: 'Điện thoại Bên A' }, { k: 'tkA', label: 'Tài khoản Bên A' }, { k: 'nhA', label: 'Tại (ngân hàng, KBNN)' },
      { k: 'daiDienA', label: 'Đại diện Bên A' }, { k: 'chucVuA', label: 'Chức vụ đại diện Bên A', def: 'Phó Hiệu trưởng' },
      { k: 'uyQuyenA', label: 'Căn cứ ủy quyền của đại diện Bên A (Hiệu trưởng ký thì xóa dòng này)', wide: true, def: 'Theo ủy quyền tại Quyết định số ……/QĐ-ĐHKT ngày …/…/…… về việc phân công công tác của Hiệu trưởng và các Phó Hiệu trưởng' },
      { k: 'benB', label: 'Bên B (bên cho thuê, cung cấp)', wide: true, ph: 'CÔNG TY …' },
      { k: 'diaChiB', label: 'Địa chỉ Bên B', wide: true }, { k: 'tkB', label: 'Tài khoản Bên B', ph: 'Số tài khoản – Ngân hàng, chi nhánh', wide: true },
      { k: 'mstB', label: 'Mã số thuế Bên B' }, { k: 'dtB', label: 'Điện thoại Bên B' }, { k: 'daiDienB', label: 'Đại diện Bên B' }, { k: 'chucVuB', label: 'Chức vụ đại diện Bên B', def: 'Giám đốc' },
      { k: 'dieu1', label: 'Điều 1. Nội dung công việc', type: 'textarea', wide: true, rows: 3, ph: 'Bên B cung cấp cho Bên A 03 xe ô tô chở khách …' },
      { k: 'thoiGian', label: 'Thời gian', wide: true, ph: 'Thứ Sáu, ngày 18/12/2026, đi về trong ngày.' },
      { k: 'loTrinh', label: 'Lộ trình', wide: true },
      { k: 'gioDon', label: 'Giờ đón, giờ về', wide: true, def: 'Giờ đón: ……… giờ ……… tại Trường Đại học Kinh tế; giờ về dự kiến: ……… giờ ………' },
      { k: 'dieu1Them', label: 'Điều 1: ghi chú thêm', wide: true, ph: 'Xe 1 (45 chỗ): biển số ……; Xe 2 (29 chỗ): biển số ……', def: 'Biển số xe (Bên B cung cấp): Xe 1 (…… chỗ): biển số ……; Xe 2 (…… chỗ): biển số …….' },
      { k: 'hang', label: 'Điều 2. Bảng giá trị hợp đồng', type: 'rows', cols: [{ k: 'loai', label: 'Loại xe / hạng mục', w: 3000 }, { k: 'sl', label: 'Số lượng', w: 1200, type: 'number' }, { k: 'dg', label: 'Đơn giá (đồng)', w: 1800, type: 'money' }], def: [['Xe 45 chỗ', '', ''], ['Xe 29 chỗ', '', '']] },
      { k: 'giaGom', label: 'Điều 2: giá đã bao gồm', type: 'textarea', wide: true, def: 'Giá trên đã bao gồm thuế giá trị gia tăng, nhiên liệu, phí cầu đường, bến bãi, chi phí lái xe và các chi phí khác để thực hiện hợp đồng. Bên A không phải trả thêm bất kỳ khoản nào ngoài giá trị hợp đồng.' },
      { k: 'dieu3', label: 'Điều 3. Phương thức thanh toán (mỗi dòng một ý)', type: 'textarea', wide: true, rows: 3, def: 'Hình thức: chuyển khoản vào tài khoản của Bên B ghi tại hợp đồng này.\nThời hạn: Bên A thanh toán 100% giá trị hợp đồng sau khi hai bên ký Biên bản nghiệm thu và thanh lý hợp đồng và Bên B xuất hóa đơn giá trị gia tăng (hóa đơn điện tử) hợp lệ cho Bên A.\nHồ sơ thanh toán: hợp đồng, biên bản nghiệm thu và thanh lý hợp đồng, hóa đơn giá trị gia tăng, giấy đề nghị thanh toán của Bên B.' },
      { k: 'dieu4', label: 'Điều 4. Trách nhiệm của Bên A (mỗi dòng một ý)', type: 'textarea', wide: true, rows: 3, def: 'Thông báo chính xác số lượng người, giờ đón, địa điểm đón và lộ trình cho Bên B.\nQuản lý đoàn, nhắc nhở hành khách giữ gìn vệ sinh, tài sản trên xe.\nThanh toán đầy đủ, đúng hạn theo Điều 3.' },
      { k: 'dieu5', label: 'Điều 5. Trách nhiệm của Bên B (mỗi dòng một ý)', type: 'textarea', wide: true, rows: 4, def: 'Bố trí xe đúng loại, đúng số lượng, đúng giờ; xe đời mới, có điều hòa, đủ điều kiện kỹ thuật, có đầy đủ giấy tờ và bảo hiểm hành khách theo quy định.\nBố trí lái xe có giấy phép phù hợp, có kinh nghiệm, không sử dụng rượu bia, chấp hành đúng Luật Trật tự, an toàn giao thông đường bộ.\nTrường hợp xe hỏng hoặc sự cố trên đường, Bên B có trách nhiệm điều xe khác thay thế kịp thời, không làm ảnh hưởng đến lịch trình của Bên A và tự chịu mọi chi phí phát sinh.\nChịu trách nhiệm trước pháp luật về an toàn của hành khách trong quá trình vận chuyển; xuất hóa đơn giá trị gia tăng cho Bên A.' },
      { k: 'soBan', label: 'Số bản, mỗi bên giữ', wide: true, def: 'lập thành 04 bản có giá trị pháp lý như nhau, Bên A giữ 03 bản, Bên B giữ 01 bản' },
      { k: 'ngayNT', label: 'Ngày nghiệm thu, thanh lý', type: 'date' },
      { k: 'khoiLuong', label: 'Biên bản: khối lượng, chất lượng công việc', type: 'textarea', wide: true, rows: 3, ph: 'Bên B đã cung cấp đủ 03 xe ô tô … đúng loại xe, đúng thời gian, lộ trình và bảo đảm an toàn theo hợp đồng.' },
      { k: 'tamUng', label: 'Số tiền Bên A đã tạm ứng (đồng)', type: 'money', def: '0' },
    ],
    file: (v) => `Hop_dong_va_BB_thanh_ly_${slugFile(S(v, 'benB'))}`,
    body: (v) => {
      const items = RW(v, 'hang').filter((r) => r.some((x) => String(x ?? '').trim()));
      const amt = (r: string[]) => num(r[1] ?? '') * parseMoney(r[2] ?? '');
      const total = items.reduce((a, r) => a + amt(r), 0);
      const qty = items.reduce((a, r) => a + num(r[1] ?? ''), 0);
      const tu = parseMoney(S(v, 'tamUng'));
      const dmy = (iso: string) => { const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `ngày ${m[3]} tháng ${m[2]} năm ${m[1]}` : 'ngày …… tháng …… năm ……'; };
      const nh = nationHeader();
      const party = (lbl: string, name: string, rows: [string, string][]) => PR([[`${lbl}: `, { b: true }], [name || dots, { b: true }]], { before: 120, after: 60 }) + rows.map(([a, b]) => kv(a, b, { jc: 'left' })).join('');
      const parties = party('BÊN THUÊ (Bên A)', S(v, 'benA'), [['Địa chỉ', S(v, 'diaChiA')], ['Mã số thuế', S(v, 'mstA')], ['Điện thoại', S(v, 'dtA')], ['Tài khoản số', `${S(v, 'tkA') || dots} tại: ${S(v, 'nhA') || dots}`], ['Đại diện', `${S(v, 'daiDienA') || dots}    Chức vụ: ${S(v, 'chucVuA') || dots}`]])
        + (S(v, 'uyQuyenA') ? P(`(${S(v, 'uyQuyenA').replace(/^\(|\)$/g, '')})`, { i: true, jc: 'left', after: 60 }) : '')
        + party('BÊN CHO THUÊ (Bên B)', S(v, 'benB'), [['Địa chỉ', S(v, 'diaChiB')], ['Tài khoản', S(v, 'tkB')], ['Mã số thuế', S(v, 'mstB')], ['Điện thoại', S(v, 'dtB')], ['Người đại diện', `${S(v, 'daiDienB') || dots}    Chức vụ: ${S(v, 'chucVuB') || dots}`]]);
      const bullets = (s: string) => lines(s).map((t) => P(t, { first: 567, after: 40 })).join('');
      const tbl = rowsTable([TT, { k: 'l', label: 'Loại xe / hạng mục', w: 3000 }, { k: 's', label: 'Số lượng', w: 1100, type: 'number' }, { k: 'd', label: 'Đơn giá (đồng)', w: 1800, type: 'money' }, { k: 't', label: 'Thành tiền (đồng)', w: 2000, type: 'money' }],
        items.map((r, i) => ({ cells: [r[0] ?? '', r[1] ?? '', parseMoney(r[2] ?? '') ? vnd(parseMoney(r[2] ?? '')) : '', amt(r) ? vnd(amt(r)) : ''], no: String(i + 1) })),
        ['', 'Tổng cộng', qty ? String(qty).padStart(2, '0') : '', '', total ? vnd(total) : '']);
      const signAB = signs([{ t: 'ĐẠI DIỆN BÊN A', sub: '(Ký, họ tên, đóng dấu)', name: S(v, 'daiDienA') }, { t: 'ĐẠI DIỆN BÊN B', sub: '(Ký, họ tên, đóng dấu)', name: S(v, 'daiDienB') }]);
      const hd = nh + title(S(v, 'tieuDe').toUpperCase() || 'HỢP ĐỒNG') + P(`Số: ${S(v, 'soHD') || '……'}`, { jc: 'center', after: 0 }) + (S(v, 'veViec') ? P(`(V/v ${S(v, 'veViec')})`, { i: true, jc: 'center', after: 160 }) : '')
        + lines(S(v, 'canCu')).map((t) => P(t, { i: true, first: 567, after: 40 })).join('')
        + P(`Hôm nay, ${dmy(S(v, 'ngay'))}, tại ${S(v, 'noiKy') || dots}, chúng tôi gồm:`, { first: 567, before: 60 }) + parties
        + P('Hai bên thống nhất ký kết hợp đồng với các điều khoản sau:', { first: 567, before: 60 })
        + section('Điều 1. Nội dung công việc') + bullets(S(v, 'dieu1')) + (S(v, 'thoiGian') ? P(`Thời gian: ${S(v, 'thoiGian')}`, { first: 567, after: 40 }) : '') + (S(v, 'loTrinh') ? P(`Lộ trình: ${S(v, 'loTrinh')}`, { first: 567, after: 40 }) : '') + bullets(S(v, 'gioDon')) + bullets(S(v, 'dieu1Them'))
        + section('Điều 2. Giá trị hợp đồng') + tbl + PR([['Bằng chữ: ', {}], [total ? `${numberToWords(total)} chẵn./.` : dots, { i: true }]], { first: 567 }) + bullets(S(v, 'giaGom'))
        + section('Điều 3. Phương thức thanh toán') + bullets(S(v, 'dieu3'))
        + section('Điều 4. Trách nhiệm của Bên A') + bullets(S(v, 'dieu4'))
        + section('Điều 5. Trách nhiệm của Bên B') + bullets(S(v, 'dieu5'))
        + section('Điều 6. Điều khoản chung')
        + P('Hai bên cam kết thực hiện đúng các điều khoản của hợp đồng. Trong quá trình thực hiện nếu có vướng mắc, hai bên cùng bàn bạc giải quyết trên tinh thần hợp tác; trường hợp không thống nhất được thì đưa ra Tòa án có thẩm quyền giải quyết.', { first: 567, after: 40 })
        + P(`Hợp đồng có hiệu lực từ ngày ký và tự thanh lý khi hai bên hoàn thành nghĩa vụ. Hợp đồng được ${S(v, 'soBan') || dots}.`, { first: 567 })
        + signAB;
      const bb = PAGE + nh + title('BIÊN BẢN NGHIỆM THU VÀ THANH LÝ HỢP ĐỒNG') + P(`(${S(v, 'tieuDe') ? S(v, 'tieuDe').charAt(0) + S(v, 'tieuDe').slice(1).toLowerCase() : 'Hợp đồng'} số ${S(v, 'soHD') || '……'} ${dmy(S(v, 'ngay'))})`, { i: true, jc: 'center', after: 160 })
        + P(`Hôm nay, ${dmy(S(v, 'ngayNT'))}, tại ${S(v, 'noiKy') || dots}, chúng tôi gồm:`, { first: 567 }) + parties
        + P('Hai bên cùng nghiệm thu và thống nhất thanh lý hợp đồng như sau:', { first: 567, before: 60 })
        + section('1. Khối lượng, chất lượng công việc') + textBlock(S(v, 'khoiLuong'))
        + section('2. Giá trị thanh lý')
        + P(`Giá trị hợp đồng: ${total ? vnd(total) : dots} đồng. Giá trị nghiệm thu, thanh lý: ${total ? vnd(total) : dots} đồng (Bằng chữ: ${total ? `${numberToWords(total)} chẵn./.` : dots}). Số tiền Bên A đã tạm ứng: ${vnd(tu)} đồng. Số tiền Bên A còn phải thanh toán cho Bên B: ${total ? vnd(total - tu) : dots} đồng.`, { first: 567 })
        + P('Bên A thanh toán bằng chuyển khoản vào tài khoản của Bên B sau khi nhận được hóa đơn giá trị gia tăng hợp lệ.', { first: 567 })
        + section('3. Kết luận')
        + P(`Hai bên thống nhất thanh lý hợp đồng. Sau khi Bên A thanh toán đủ số tiền trên, hai bên không còn nghĩa vụ nào đối với nhau theo hợp đồng. Biên bản được ${S(v, 'soBan') || dots}.`, { first: 567 })
        + signAB;
      return hd + bb;
    },
  },
  {
    key: 'quyet-dinh-cu-cong-tac', label: 'Quyết định cử cán bộ đi công tác, Giấy giao nhiệm vụ', group: 'Hành chính',
    note: 'Theo bộ Quyết định 4968/QĐ-ĐHKT ngày 17/12/2026 Trường đã ban hành (HD 2825, Mẫu 02 và 03). Một file Word gồm 3 phần: Quyết định, Danh sách cán bộ đi công tác, Giấy giao nhiệm vụ.',
    guide: [
      'Ai làm: Phòng TCNS soạn và trình ký. Đơn vị điền sẵn dự thảo để Phòng TCNS chỉ cần rà soát, cấp số.',
      'Khi nào: sau khi kế hoạch được duyệt, gửi Phòng TCNS ít nhất 04 ngày làm việc trước chuyến đi. Quyết định phải ban hành trước ngày đi, không ghi lùi ngày.',
      'Gửi kèm: công văn hoặc tờ trình đề nghị cử, kế hoạch đã duyệt, bản photo dự trù kinh phí.',
      'Để trống số và ngày ban hành: Phòng TCNS cấp. Khi có số, ghi vào giấy đi đường.',
      'Tên cán bộ phải khớp ở kế hoạch, quyết định, giấy đi đường và bảng kê công tác phí; người không có tên trong quyết định thì không đưa vào bảng kê công tác phí.',
      'Không nhầm với Quyết định ban hành đề cương học phần (ví dụ 4954/QĐ-ĐHKT): quyết định đó có trước kế hoạch và là căn cứ của kế hoạch.',
    ],
    original: { href: '/mau/Mau_Quyet_dinh_cu_di_cong_tac_va_Giay_giao_nhiem_vu.docx', label: 'Tải bản trống (Word)' },
    fields: [
      { k: 'so', label: 'Số quyết định (Phòng TCNS cấp)', def: '……/QĐ-ĐHKT' },
      { k: 'ngay', label: 'Ngày ban hành (để trống, Phòng TCNS điền)', type: 'date' },
      { k: 'veViec', label: 'Trích yếu', wide: true, def: 'Về việc cho phép cán bộ đi công tác' },
      { k: 'canCu', label: 'Căn cứ chung (mỗi dòng một căn cứ)', type: 'textarea', wide: true, rows: 6, def: 'Căn cứ Quyết định số 290/QĐ-TTg ngày 06 tháng 3 năm 2007 của Thủ tướng Chính phủ về việc thành lập Trường Đại học Kinh tế thuộc Đại học Quốc gia Hà Nội;\nCăn cứ Quyết định số 3568/QĐ-ĐHQGHN ngày 08 tháng 10 năm 2014 của Giám đốc Đại học Quốc gia Hà Nội về việc ban hành Quy định về tổ chức và hoạt động của các đơn vị thành viên và đơn vị trực thuộc ĐHQGHN;\nCăn cứ Quyết định số 3438/QĐ-ĐHKT ngày 15/9/2026 của Hiệu trưởng Trường Đại học Kinh tế về việc ban hành Quy chế về tổ chức và hoạt động của Trường Đại học Kinh tế - Đại học Quốc gia Hà Nội;\nCăn cứ Hướng dẫn số 2825/HD-ĐHKT ngày 23 tháng 10 năm 2017 của Trường Đại học Kinh tế về việc hướng dẫn quy trình cử công chức, viên chức và người lao động đi công tác trong nước;' },
      { k: 'canCuKH', label: 'Căn cứ kế hoạch, thư mời (dùng cho cả Giấy giao nhiệm vụ)', type: 'textarea', wide: true, ph: 'Căn cứ Kế hoạch số …/KH-ĐHKT ngày … của Khoa Kinh tế Phát triển về việc …' },
      { k: 'noiDung', label: 'Nội dung công tác', wide: true, ph: 'đưa sinh viên chuyên ngành …, khóa … đi kiến tập' },
      { k: 'thoiGian', label: 'Thời gian', ph: 'Ngày 18/12/2026' },
      { k: 'diaDiem', label: 'Địa điểm', ph: 'Thành phố Hải Phòng' },
      { k: 'canBo', label: 'Danh sách cán bộ (tên khớp kế hoạch, giấy đi đường, bảng kê)', type: 'rows', cols: [{ k: 'ten', label: 'Họ và tên (kèm học vị)', w: 2800 }, { k: 'cd', label: 'Chức vụ/vai trò trong đoàn', w: 2300 }, { k: 'dv', label: 'Đơn vị', w: 2700 }], def: [['', 'Giảng viên', 'Khoa Kinh tế Phát triển'], ['', 'Giảng viên', 'Khoa Kinh tế Phát triển']] },
      { k: 'kinhPhi', label: 'Phương tiện, công tác phí (Điều 2)', type: 'textarea', wide: true, def: 'Phương tiện đi lại, công tác phí và các chi phí khác trong thời gian cán bộ đi công tác thực hiện theo dự trù kinh phí đã được phê duyệt.' },
      { k: 'nhiemVu', label: 'Trách nhiệm trong Giấy giao nhiệm vụ (mỗi dòng một ý)', type: 'textarea', wide: true, rows: 5, def: 'Thực hiện đúng các quy định đối với cán bộ được cử đi công tác theo quy định hiện hành của Nhà nước, ĐHQGHN và của Trường Đại học Kinh tế;\nTham gia đầy đủ, đúng kế hoạch và chương trình chuyến công tác;\nTin bài kèm hình ảnh minh họa về chuyến công tác (nếu có);\nThông tin liên hệ của các cơ quan, tổ chức, cá nhân làm việc trong chuyến công tác (nếu có);\nThông tin liên hệ của các đối tác khác (nếu có).' },
      { k: 'noiNhan', label: 'Nơi nhận (mỗi dòng một nơi)', type: 'textarea', def: 'Như Điều 3;\nLưu: VT, TCNS.' },
      { k: 'thamQuyen', label: 'Người ký', type: 'select', options: ['Phó Hiệu trưởng ký thay', 'Hiệu trưởng'], def: 'Phó Hiệu trưởng ký thay' },
      { k: 'nguoiKy', label: 'Họ tên người ký (để trống nếu chưa rõ)' },
    ],
    file: (v) => `Du_thao_QD_cu_di_cong_tac_${slugFile(S(v, 'diaDiem'))}`,
    body: (v) => {
      const cb = RW(v, 'canBo').filter((r) => String(r[0] ?? '').trim());
      const rs = cb.length ? cb : [['', '', ''], ['', '', '']];
      const strip = (s: string) => s.replace(/[;.,\s]+$/, '');
      const so = S(v, 'so') || '……/QĐ-ĐHKT';
      const ngay = dateLine('', S(v, 'ngay')).replace(/^.*?, /, '');
      const kh = strip(S(v, 'canCuKH')) || 'Căn cứ Kế hoạch số ……/KH-ĐHKT ngày …/…/…… của …… về việc ……';
      const nd = strip(S(v, 'noiDung')) || dots;
      const tg = strip(S(v, 'thoiGian'));
      const dd = strip(S(v, 'diaDiem'));
      const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
      const ky = S(v, 'thamQuyen') === 'Hiệu trưởng' ? ['HIỆU TRƯỞNG'] : ['KT. HIỆU TRƯỞNG', 'PHÓ HIỆU TRƯỞNG'];
      const kem = (t: string) => P(`(${t} Quyết định số ${so} ${ngay} của Hiệu trưởng Trường Đại học Kinh tế, ĐHQGHN)`, { i: true, jc: 'center', after: 200, keep: true });
      const L = { after: 20, line: 240, sz: 26 }; // cỡ 13 để phần chữ ký nằm cùng trang
      const qd = orgHeader({ ngay: S(v, 'ngay') }, P(`Số: ${so}`, { sz: 26, jc: 'center', after: 0 }))
        + P('QUYẾT ĐỊNH', { b: true, jc: 'center', before: 120, after: 0, keep: true }) + P(S(v, 'veViec') || 'Về việc cho phép cán bộ đi công tác', { b: true, jc: 'center', after: 0, keep: true }) + rule(3500)
        + P('HIỆU TRƯỞNG TRƯỜNG ĐẠI HỌC KINH TẾ', { b: true, jc: 'center', after: 40, keep: true })
        + [...lines(S(v, 'canCu')).map(strip), kh].map((t) => P(`${t};`, { i: true, first: 567, ...L })).join('')
        + P('Theo đề nghị của Trưởng phòng Tổ chức Nhân sự.', { i: true, first: 567, ...L })
        + P('QUYẾT ĐỊNH:', { b: true, jc: 'center', before: 40, after: 40, keep: true })
        + PR([['Điều 1. ', { b: true }], [`Cử các cán bộ có tên tại Phụ lục đính kèm ${nd}, cụ thể như sau:`, {}]], { first: 567, ...L })
        + P(`Thời gian: ${tg ? `${tg}.` : dots}`, { first: 567, ...L }) + P(`Địa điểm: ${dd ? `${dd}.` : dots}`, { first: 567, ...L })
        + PR([['Điều 2. ', { b: true }], ['Trách nhiệm và chế độ công tác phí:', {}]], { first: 567, ...L })
        + P(`1. ${strip(S(v, 'kinhPhi')) || dots}.`, { first: 567, ...L })
        + P('2. Các cán bộ có tên tại Điều 1 thực hiện đầy đủ các nghĩa vụ đối với cán bộ được cử đi công tác theo quy định hiện hành của Trường Đại học Kinh tế - ĐHQGHN.', { first: 567, ...L })
        + PR([['Điều 3. ', { b: true }], ['Quyết định có hiệu lực kể từ ngày ký. Trưởng phòng Tổ chức Nhân sự, Trưởng phòng Kế hoạch - Tài chính, Trưởng các đơn vị có liên quan và các cán bộ có tên tại Điều 1 chịu trách nhiệm thi hành Quyết định này./.', {}]], { first: 567, ...L, after: 60 })
        + layout([[4300, P('Nơi nhận:', { b: true, i: true, sz: 24, after: 0, jc: 'left' }) + lines(S(v, 'noiNhan')).map((t) => P(`- ${t}`, { sz: 22, after: 0, jc: 'left' })).join('')],
          [5160, ky.map((t) => P(t, { b: true, jc: 'center', after: 0 })).join('') + P('', { after: 0, line: 240 }).repeat(4) + P(S(v, 'nguoiKy'), { b: true, jc: 'center', after: 0 })]], true);
      const ds = PAGE + P('DANH SÁCH CÁN BỘ ĐI CÔNG TÁC', { b: true, jc: 'center', after: 0, keep: true }) + kem('Kèm theo')
        + rowsTable([{ k: '_stt', label: 'STT', w: 700 }, { k: 't', label: 'Họ và tên', w: 3200 }, { k: 'c', label: 'Chức vụ/vai trò trong đoàn', w: 2400 }, { k: 'd', label: 'Đơn vị', w: 2900 }], rs.map((r, i) => ({ cells: [r[0] ?? '', r[1] ?? '', r[2] ?? ''], no: String(i + 1) })));
      const nv = lines(S(v, 'nhiemVu')).map(strip);
      const left = P('ĐẠI HỌC QUỐC GIA HÀ NỘI', { sz: 26, jc: 'center', after: 0 }) + P('TRƯỜNG ĐẠI HỌC KINH TẾ', { sz: 26, b: true, jc: 'center', after: 0 }) + rule(1150);
      const right = P('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { sz: 24, b: true, jc: 'center', after: 0 }) + P('Độc lập - Tự do - Hạnh phúc', { sz: 26, b: true, jc: 'center', after: 0 }) + rule(950);
      const gnv = PAGE + layout([[3900, left], [5560, right]]) + P('GIẤY GIAO NHIỆM VỤ', { b: true, jc: 'center', before: 240, after: 0, keep: true }) + kem('Ban hành kèm theo')
        + P(`${kh}.`, { first: 567 })
        + P(`Trường Đại học Kinh tế cử các cán bộ có tên trong Quyết định số ${so} ${ngay} về việc ${nd}${dd ? ` tại ${low(dd)}` : ''}${tg ? `, thời gian: ${low(tg)}` : ''}. Cán bộ được cử đi công tác có trách nhiệm:`, { first: 567 })
        + nv.map((t, i) => P(`- ${t}${i === nv.length - 1 ? './.' : ';'}`, { first: 567 })).join('');
      return qd + ds + gnv;
    },
  },
  {
    key: 'cu-di-cong-tac', label: 'Giấy cử đi công tác, Giấy đi đường, Bảng kê công tác phí', group: 'Tài chính',
    note: 'Theo bộ hồ sơ Kiến tập USI: một file gồm Giấy cử đi công tác, một Giấy đi đường cho mỗi người và Bảng kê thanh toán công tác phí. Họ tên có thể kèm học vị (TS., ThS.); Giấy đi đường tự bỏ học vị. Lưu ý: ngày ký Giấy cử phải trước ngày đi.',
    original: { href: 'https://drive.google.com/file/d/1Es7Mhjv0qdVQoqzRx2veArgc7mc7HDS4/view', label: 'Xem bộ mẫu (Kiến tập USI)' },
    fields: [
      { k: 'boPhan', label: 'Đơn vị cử', def: 'Khoa Kinh tế Phát triển', me: true },
      { k: 'soGCT', label: 'Số Giấy cử', def: '……/GCT-KTPT' },
      { k: 'ngay', label: 'Ngày ký Giấy cử', type: 'date' },
      { k: 'canCu', label: 'Căn cứ', type: 'textarea', wide: true, ph: 'Căn cứ Kế hoạch triển khai … đã được Ban Giám hiệu Trường Đại học Kinh tế phê duyệt;' },
      { k: 'canBo', label: 'Cán bộ được cử', type: 'rows', cols: [{ k: 'ten', label: 'Họ và tên (kèm học vị)', w: 2400 }, { k: 'cd', label: 'Chức danh', w: 1800 }, { k: 'dv', label: 'Đơn vị', w: 2000 }, { k: 'ng', label: 'Số ngày', w: 800, type: 'number' }, { k: 'pc', label: 'Phụ cấp lưu trú (đồng/ngày)', w: 1400, type: 'money' }], def: [['', 'Giảng viên', 'Khoa Kinh tế Phát triển', '1', '200000']] },
      { k: 'noiDen', label: 'Đi công tác tại', wide: true, ph: 'Công ty …, Khu công nghiệp …, thành phố …' },
      { k: 'noiDenNgan', label: 'Nơi đến (ghi ngắn trên Giấy đi đường)', ph: 'Công ty USI Việt Nam, Hải Phòng' },
      { k: 'noiDi', label: 'Nơi đi', def: 'Hà Nội' },
      { k: 'noiVe', label: 'Nơi về', def: 'Hà Nội' },
      { k: 'noiDung', label: 'Nội dung công tác', wide: true, ph: 'Phụ trách đoàn sinh viên đi kiến tập học phần …' },
      { k: 'tuNgay', label: 'Từ ngày', type: 'date' }, { k: 'denNgay', label: 'Đến ngày', type: 'date' },
      { k: 'thoiGianGhi', label: 'Thời gian (ghi trên Giấy cử)', wide: true, ph: '01 ngày, Thứ Sáu, ngày 18/12/2026 (đi về trong ngày)' },
      { k: 'phuongTien', label: 'Phương tiện', def: 'Ô tô do Nhà trường thuê' },
      { k: 'ptNgan', label: 'Phương tiện (ghi ngắn)', def: 'Ô tô thuê' },
      { k: 'kinhPhi', label: 'Kinh phí', wide: true, def: 'Chi theo Phiếu dự trù kinh phí đã được phê duyệt (mã dự trù ……)' },
      { k: 'noiNhan', label: 'Nơi nhận (mỗi dòng một nơi)', type: 'textarea', def: 'Như trên;\nPhòng Kế hoạch – Tài chính (để thanh toán);\nLưu: VT, KTPT.' },
      { k: 'chucKy', label: 'Chức danh người ký', def: 'LÃNH ĐẠO KHOA' },
      { k: 'nguoiKy', label: 'Người ký', ph: 'PGS.TS. Lưu Quốc Đạt' },
      { k: 'hoTen', label: 'Người lập Bảng kê', me: true },
      { k: 'tieuDeBK', label: 'Dòng phụ đề Bảng kê', wide: true, ph: 'Kiến tập tại Công ty USI Việt Nam, Hải Phòng, ngày 18/12/2026' },
    ],
    file: (v) => `Giay_cu_di_cong_tac_${slugFile(S(v, 'noiDenNgan') || S(v, 'noiDen'))}`,
    body: (v) => {
      const cb = RW(v, 'canBo').filter((r) => r.some((x) => String(x ?? '').trim()));
      const plain = (s: string) => s.replace(/^((GS|PGS)\.\s*)?(TS|ThS|CN|KS|BS)\.\s*/i, '').trim();
      const head = (so: string) => {
        const left = P('TRƯỜNG ĐẠI HỌC KINH TẾ', { sz: 26, jc: 'center', after: 0 }) + P((S(v, 'boPhan') || 'KHOA ……').toUpperCase(), { sz: 26, b: true, jc: 'center', after: 0 }) + rule(1150) + (so ? P(`Số: ${so}`, { sz: 26, jc: 'center', after: 0 }) : '');
        const right = P('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { sz: 24, b: true, jc: 'center', after: 0 }) + P('Độc lập - Tự do - Hạnh phúc', { sz: 26, b: true, jc: 'center', after: 0 }) + rule(950) + P(dateLine('Hà Nội', S(v, 'ngay')), { sz: 26, i: true, jc: 'center', after: 0 });
        return layout([[3900, left], [5560, right]]);
      };
      const ky = S(v, 'chucKy') || 'LÃNH ĐẠO KHOA';
      const gct = head(S(v, 'soGCT')) + title('GIẤY CỬ ĐI CÔNG TÁC') + P(ky, { b: true, jc: 'center', after: 120 })
        + textBlock(S(v, 'canCu'), { i: true }) + P('Cử các cán bộ có tên sau:', { first: 567 })
        + rowsTable([TT, { k: 't', label: 'Họ và tên', w: 3000 }, { k: 'c', label: 'Chức danh', w: 2400 }, { k: 'd', label: 'Đơn vị', w: 3000 }], cb.map((r, i) => ({ cells: [r[0] ?? '', r[1] ?? '', r[2] ?? ''], no: String(i + 1) })))
        + kv('Đi công tác tại', S(v, 'noiDen')) + kv('Nội dung công tác', S(v, 'noiDung')) + kv('Thời gian', S(v, 'thoiGianGhi')) + kv('Phương tiện', S(v, 'phuongTien')) + kv('Kinh phí', S(v, 'kinhPhi'))
        + P('Các cán bộ có tên trên có trách nhiệm thực hiện nhiệm vụ được giao và thanh toán công tác phí theo quy định hiện hành./.', { first: 567 })
        + layout([[4200, P('Nơi nhận:', { b: true, i: true, sz: 24, after: 0, jc: 'left' }) + lines(S(v, 'noiNhan')).map((t) => P(`- ${t}`, { sz: 22, after: 0, jc: 'left' })).join('')], [5260, P(ky, { b: true, jc: 'center', after: 0 }) + P('', { after: 0 }).repeat(4) + P(S(v, 'nguoiKy'), { b: true, jc: 'center', after: 0 })]], true);
      const gdd = cb.map((r) => {
        const ng = num(r[3] ?? '') || 1; const pc = parseMoney(r[4] ?? ''); const t = ng * pc;
        const row = (a: string, d: string, pt: string, n: string, cn: string) => [a, d, pt, n, '', cn];
        return PAGE + head('………') + title('GIẤY ĐI ĐƯỜNG')
          + ([['Cấp cho', `${plain(r[0] ?? '')}        Chức vụ: ${r[1] ?? ''}`], ['Được cử đi công tác tại', S(v, 'noiDen')], ['Theo Giấy cử đi công tác số', `${S(v, 'soGCT') || '……'} ${dateLine('', S(v, 'ngay')).replace(/^.*?, /, '')}`],
            ['Từ ngày', `${vnDate(S(v, 'tuNgay'))} đến ngày ${vnDate(S(v, 'denNgay'))}`]] as [string, string][]).map(([a, b]) => PR([[`${a}: `, {}], [b || dots, {}]], { sz: 26, after: 20 })).join('')
          + layout([[4200, P('Tiền ứng trước: Không', { after: 0, jc: 'left' })], [5260, P(`${dateLine('', S(v, 'ngay')).replace(/^.*?, /, 'Ngày ').replace('Ngày ngày', 'Ngày')}`, { i: true, sz: 26, jc: 'center', after: 0 }) + P(ky, { b: true, jc: 'center', after: 0 }) + P('(Ký, họ tên, đóng dấu)', { i: true, sz: 24, jc: 'center', after: 0 }) + P('', { after: 0 }).repeat(2) + P(S(v, 'nguoiKy'), { b: true, jc: 'center', after: 0 })]], true)
          + P('', { after: 0, line: 200 }) + grid([{ k: 'a', label: 'Nơi đi, nơi đến', w: 2350 }, { k: 'b', label: 'Ngày', w: 1450 }, { k: 'c', label: 'Phương tiện', w: 1250 }, { k: 'd', label: 'Số ngày công tác', w: 900 }, { k: 'e', label: 'Lý do lưu trú', w: 850 }, { k: 'f', label: 'Chứng nhận của cơ quan nơi đến (ký, đóng dấu)', w: 2200 }],
            [row(`Nơi đi: ${S(v, 'noiDi')}`, vnDate(S(v, 'tuNgay')), S(v, 'ptNgan'), '', ''), row(`Nơi đến: ${S(v, 'noiDenNgan')}`, vnDate(S(v, 'tuNgay')), '', String(ng).padStart(2, '0'), ''), row(`Nơi đi: ${S(v, 'noiDenNgan')}`, vnDate(S(v, 'denNgay')), S(v, 'ptNgan'), '', ''), row(`Nơi đến: ${S(v, 'noiVe')}`, vnDate(S(v, 'denNgay')), '', '', '')], { stt: false, minRows: 4 })
          + P('- Vé người: …… vé × …… đồng = …… đồng', { after: 0, sz: 26 }) + P(`- Phụ cấp lưu trú: ${String(ng).padStart(2, '0')} ngày × ${pc ? vnd(pc) : '……'} đồng = ${t ? vnd(t) : '……'} đồng`, { after: 0, sz: 26 })
          + PR([['Tổng cộng: ', { b: true }], [t ? `${vnd(t)} đồng (Bằng chữ: ${numberToWords(t)} chẵn./.)` : dots, {}]], { after: 60, sz: 26 })
          + layout([['Người đi công tác', plain(r[0] ?? '')], ['Phụ trách bộ phận', ''], ['Kế toán trưởng', ''], ['Duyệt', '']].map(([t, n]) => [2365, P(t, { b: true, sz: 24, jc: 'center', after: 0 }) + P('(Ký, họ tên)', { i: true, sz: 22, jc: 'center', after: 0 }) + P('', { after: 0, sz: 22 }).repeat(2) + P(n, { b: true, sz: 24, jc: 'center', after: 0 })] as [number, string]), true);
      }).join('');
      const total = cb.reduce((a, r) => a + (num(r[3] ?? '') || 1) * parseMoney(r[4] ?? ''), 0);
      const bk = PAGE + head('') + title('BẢNG KÊ THANH TOÁN CÔNG TÁC PHÍ', S(v, 'tieuDeBK'))
        + rowsTable([TT, { k: 't', label: 'Họ và tên', w: 2800 }, { k: 'n', label: 'Số ngày', w: 900, type: 'number' }, { k: 'p', label: 'Mức phụ cấp (đồng/ngày)', w: 1600, type: 'money' }, { k: 'tt', label: 'Thành tiền (đồng)', w: 1600, type: 'money' }, { k: 'k', label: 'Ký nhận', w: 1500 }],
          cb.map((r, i) => { const ng = num(r[3] ?? '') || 1; const pc = parseMoney(r[4] ?? ''); return { cells: [plain(r[0] ?? ''), String(ng).padStart(2, '0'), pc ? vnd(pc) : '', pc ? vnd(ng * pc) : '', ''], no: String(i + 1) }; }),
          ['', 'Tổng cộng', '', '', total ? vnd(total) : '', ''])
        + PR([['Số tiền bằng chữ: ', {}], [total ? `${numberToWords(total)} chẵn./.` : dots, { i: true }]])
        + signs([{ t: 'NGƯỜI LẬP BẢNG', name: S(v, 'hoTen') }, { t: ky, name: S(v, 'nguoiKy') }]);
      return gct + gdd + bk;
    },
  },
  {
    key: 'bang-ke-thu-lao', label: 'Bảng kê thanh toán thù lao (giảng viên, báo cáo viên)', group: 'Tài chính',
    note: 'Theo bộ hồ sơ Kiến tập USI. Bảng giảng viên: Nội dung | Họ tên | Số lượng | Đơn giá | Thành tiền | Ký nhận. Bảng báo cáo viên: Họ tên | Đơn vị | Nội dung | Thành tiền | Ký nhận. Thành tiền tự tính = số lượng × đơn giá nếu để trống. Số lượng phải khớp dự trù và Bảng tổng hợp.',
    original: { href: 'https://drive.google.com/file/d/1_h1H3ASIzf3pj2g0izcMJH9mAjZvMzJN/view', label: 'Xem bảng kê đã ký (Kiến tập USI)' },
    fields: [
      { k: 'boPhan', label: 'Đơn vị', def: 'Khoa Kinh tế Phát triển', me: true },
      { k: 'ngay', label: 'Ngày', type: 'date' },
      { k: 'loai', label: 'Loại bảng kê', type: 'select', options: ['Thù lao giảng viên', 'Thù lao báo cáo viên'], def: 'Thù lao giảng viên' },
      { k: 'hoatDong', label: 'Hoạt động (dòng dưới tiêu đề)', type: 'textarea', wide: true, ph: 'Kiến tập cho sinh viên chuyên ngành … tại …, ngày …' },
      { k: 'ds', label: 'Danh sách', type: 'rows', cols: [{ k: 'nd', label: 'Nội dung', w: 2200 }, { k: 'ten', label: 'Họ và tên', w: 2000 }, { k: 'dv', label: 'Đơn vị (bảng BCV)', w: 1600 }, { k: 'sl', label: 'Số lượng', w: 1000 }, { k: 'dg', label: 'Đơn giá', w: 1200, type: 'money' }, { k: 'tt', label: 'Thành tiền', w: 1300, type: 'money' }], def: [['', '', '', '', '', '']] },
      { k: 'hoTen', label: 'Người lập bảng', me: true },
      { k: 'chucKy', label: 'Chức danh người ký', def: 'ĐẠI DIỆN KHOA' },
      { k: 'nguoiKy', label: 'Người ký', ph: 'PGS.TS. Lưu Quốc Đạt' },
    ],
    file: (v) => `Bang_ke_${slugFile(S(v, 'loai'))}`,
    body: (v) => {
      const rs = RW(v, 'ds').filter((r) => r.some((x) => String(x ?? '').trim()));
      const tt = (r: string[]) => parseMoney(r[5] ?? '') || Math.round(num(String(r[3] ?? '').replace(/[^\d.,]/g, '')) * parseMoney(r[4] ?? ''));
      const total = rs.reduce((a, r) => a + tt(r), 0);
      const gv = S(v, 'loai') !== 'Thù lao báo cáo viên';
      const m = (n: number) => (n ? vnd(n) : '');
      const tbl = gv
        ? rowsTable([TT, { k: 'nd', label: 'Nội dung', w: 2200 }, { k: 't', label: 'Họ và tên người nhận', w: 2100 }, { k: 's', label: 'Số lượng', w: 1000 }, { k: 'd', label: 'Đơn giá (đồng)', w: 1300, type: 'money' }, { k: 'tt', label: 'Thành tiền (đồng)', w: 1400, type: 'money' }, { k: 'k', label: 'Ký nhận', w: 1300 }],
          rs.map((r, i) => ({ cells: [r[0] ?? '', r[1] ?? '', r[3] ?? '', m(parseMoney(r[4] ?? '')), m(tt(r)), ''], no: String(i + 1) })), ['', 'Tổng cộng', '', '', '', m(total), ''])
        : rowsTable([TT, { k: 't', label: 'Họ và tên', w: 2300 }, { k: 'dv', label: 'Đơn vị', w: 1900 }, { k: 'nd', label: 'Nội dung', w: 2300 }, { k: 'tt', label: 'Thành tiền (đồng)', w: 1400, type: 'money' }, { k: 'k', label: 'Ký nhận', w: 1300 }],
          rs.map((r, i) => ({ cells: [r[1] ?? '', r[2] ?? '', r[0] ?? '', m(tt(r)), ''], no: String(i + 1) })), ['', 'Tổng cộng', '', '', m(total), '']);
      const left = P('TRƯỜNG ĐẠI HỌC KINH TẾ', { sz: 26, jc: 'center', after: 0 }) + P((S(v, 'boPhan') || 'KHOA ……').toUpperCase(), { sz: 26, b: true, jc: 'center', after: 0 }) + rule(1150);
      const right = P('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { sz: 24, b: true, jc: 'center', after: 0 }) + P('Độc lập - Tự do - Hạnh phúc', { sz: 26, b: true, jc: 'center', after: 0 }) + rule(950) + P(dateLine('Hà Nội', S(v, 'ngay')), { sz: 26, i: true, jc: 'center', after: 0 });
      return layout([[3900, left], [5560, right]]) + title(gv ? 'BẢNG KÊ THANH TOÁN THÙ LAO GIẢNG VIÊN' : 'BẢNG KÊ THANH TOÁN THÙ LAO BÁO CÁO VIÊN', S(v, 'hoatDong')) + tbl
        + PR([['Số tiền bằng chữ: ', {}], [total ? `${numberToWords(total)} chẵn./.` : dots, { i: true }]])
        + signs([{ t: 'NGƯỜI LẬP BẢNG', name: S(v, 'hoTen') }, { t: S(v, 'chucKy') || 'ĐẠI DIỆN KHOA', name: S(v, 'nguoiKy') }]);
    },
  },
  {
    key: 'ds-ho-tro-sv', label: 'Danh sách sinh viên nhận hỗ trợ', group: 'Tài chính',
    note: 'Theo Danh sách sinh viên nhận hỗ trợ tiền ăn trưa (Kiến tập USI). Có thể dán cả danh sách từ Excel vào bảng (Mã SV, Họ tên, Lớp, Số tiền). Tiền hỗ trợ Phòng KH-TC chuyển cho người đề nghị để chi trả. Bỏ cột ký nhận nếu Phòng KH-TC không yêu cầu.',
    original: { href: 'https://drive.google.com/file/d/1WCGoyOdbLjqCpAsgqJAaHSw0jIqq-sQj/view', label: 'Xem danh sách mẫu (Kiến tập USI)' },
    fields: [
      { k: 'boPhan', label: 'Đơn vị', def: 'Khoa Kinh tế Phát triển', me: true },
      { k: 'ngay', label: 'Ngày', type: 'date' },
      { k: 'tieuDe', label: 'Tên danh sách', wide: true, def: 'DANH SÁCH SINH VIÊN NHẬN HỖ TRỢ TIỀN ĂN TRƯA' },
      { k: 'hoatDong', label: 'Hoạt động (dòng dưới tiêu đề)', type: 'textarea', wide: true },
      { k: 'kyNhan', label: 'Cột ký nhận', type: 'select', options: ['Có cột ký nhận', 'Không có cột ký nhận'], def: 'Có cột ký nhận' },
      { k: 'ds', label: 'Danh sách sinh viên (dán từ Excel được)', type: 'rows', cols: [{ k: 'ma', label: 'Mã SV', w: 1300 }, { k: 'ten', label: 'Họ và tên', w: 2600 }, { k: 'lop', label: 'Lớp', w: 1300 }, { k: 'stk', label: 'Số tài khoản (nếu cần)', w: 1600 }, { k: 'nh', label: 'Ngân hàng (nếu cần)', w: 1300 }, { k: 'tien', label: 'Số tiền', w: 1200, type: 'money' }], sum: 'tien', def: [['', '', '', '', '', '']] },
      { k: 'hoTen', label: 'Người lập danh sách', me: true },
      { k: 'chucKy', label: 'Chức danh người ký', def: 'TRƯỞNG KHOA' },
      { k: 'nguoiKy', label: 'Người ký' },
    ],
    file: (v) => `Danh_sach_SV_${slugFile(S(v, 'tieuDe'))}`,
    body: (v) => {
      const rs = RW(v, 'ds').filter((r) => r.some((x) => String(x ?? '').trim()));
      const total = rs.reduce((a, r) => a + parseMoney(r[5] ?? ''), 0);
      const ky = !/^Không/.test(S(v, 'kyNhan'));
      const bank = rs.some((r) => String(r[3] ?? '').trim() || String(r[4] ?? '').trim());
      const cols: Col[] = [TT, { k: 'ma', label: 'Mã SV', w: 1300 }, { k: 'ten', label: 'Họ và tên', w: 2600 }, { k: 'lop', label: 'Lớp', w: 1200 }, ...(bank ? [{ k: 'stk', label: 'Số tài khoản', w: 1600 }, { k: 'nh', label: 'Ngân hàng', w: 1300 }] : []), { k: 'tien', label: 'Số tiền (đồng)', w: 1300, type: 'money' }, ...(ky ? [{ k: 'ky', label: 'Ký nhận', w: 1300 }] : [])];
      const left = P('TRƯỜNG ĐẠI HỌC KINH TẾ', { sz: 26, jc: 'center', after: 0 }) + P((S(v, 'boPhan') || 'KHOA ……').toUpperCase(), { sz: 26, b: true, jc: 'center', after: 0 }) + rule(1150);
      const right = P('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { sz: 24, b: true, jc: 'center', after: 0 }) + P('Độc lập - Tự do - Hạnh phúc', { sz: 26, b: true, jc: 'center', after: 0 }) + rule(950) + P(dateLine('Hà Nội', S(v, 'ngay')), { sz: 26, i: true, jc: 'center', after: 0 });
      const body = rs.map((r, i) => ({ cells: [r[0] ?? '', r[1] ?? '', r[2] ?? '', ...(bank ? [r[3] ?? '', r[4] ?? ''] : []), parseMoney(r[5] ?? '') ? vnd(parseMoney(r[5] ?? '')) : '', ...(ky ? [''] : [])], no: String(i + 1) }));
      const foot = ['', '', `Tổng cộng: ${rs.length} sinh viên`, '', ...(bank ? ['', ''] : []), total ? vnd(total) : '', ...(ky ? [''] : [])];
      return layout([[3900, left], [5560, right]]) + title((S(v, 'tieuDe') || 'DANH SÁCH SINH VIÊN NHẬN HỖ TRỢ').toUpperCase(), S(v, 'hoatDong')) + rowsTable(cols, body, foot)
        + PR([['Số tiền bằng chữ: ', {}], [total ? `${numberToWords(total)} chẵn./.` : dots, { i: true }]])
        + signs([{ t: 'NGƯỜI LẬP DANH SÁCH', name: S(v, 'hoTen') }, { t: S(v, 'chucKy') || 'TRƯỞNG KHOA', name: S(v, 'nguoiKy') }]);
    },
  },
  {
    key: 'to-trinh-xet-chon', label: 'Tờ trình (biên bản) xét chọn nhà cung cấp', group: 'Tài chính',
    note: 'Còn gọi là biên bản xét chọn. Theo mẫu Tờ trình đề nghị lựa chọn đơn vị cung cấp dịch vụ của Khoa Kinh tế Phát triển: một bảng so sánh 03 nhà cung cấp, năm ô ký (Người lập, Lãnh đạo Khoa, Phòng KH-TC, Kế toán trưởng, Ban Giám hiệu phê duyệt). Bắt buộc với hợp đồng từ 10 triệu đồng.',
    guide: [
      'Ngày tờ trình sau ngày của 03 báo giá và trước ngày ký hợp đồng.',
      'Tên công ty, đơn giá, số lượng chép đúng theo từng báo giá; ô giá nhập thành tiền của cả dòng.',
      'Tổng cộng và đơn vị có giá thấp nhất tự tính. Chọn đơn vị khác thì phải ghi rõ lý do.',
    ],
    original: { href: '/mau/Mau_To_trinh_xet_chon_nha_cung_cap.docx', label: 'Tải bản trống (Word)' },
    fields: [
      { k: 'boPhan', label: 'Đơn vị trình', def: 'Khoa Kinh tế Phát triển', me: true },
      { k: 'ngay', label: 'Ngày', type: 'date' },
      { k: 'dichVu', label: 'Dịch vụ cần thuê, mua', def: 'dịch vụ thuê xe', wide: true },
      { k: 'phucVu', label: 'Phục vụ hoạt động', wide: true, ph: 'đoàn kiến tập tại Công ty … ngày …' },
      { k: 'kinhGui', label: 'Kính gửi (mỗi dòng một nơi)', type: 'textarea', def: 'Ban Giám hiệu\nPhòng Kế hoạch - Tài chính', wide: true },
      { k: 'canCu', label: 'Căn cứ (mỗi dòng một căn cứ)', type: 'textarea', wide: true, rows: 3, def: 'Căn cứ Kế hoạch số ……/KH-…… ngày …… về việc ……;\nCăn cứ Dự trù kinh phí …… (ghi tên dự trù) đã được phê duyệt;\nCăn cứ 03 báo giá của nhà cung cấp;' },
      { k: 'ncc1', label: 'Nhà cung cấp 1', wide: true }, { k: 'ncc2', label: 'Nhà cung cấp 2', wide: true }, { k: 'ncc3', label: 'Nhà cung cấp 3', wide: true },
      { k: 'hang', label: 'Bảng so sánh giá (thành tiền từng dòng, đã gồm VAT)', type: 'rows', cols: [{ k: 'nd', label: 'Nội dung', w: 2600 }, { k: 'dvt', label: 'Đơn vị tính', w: 1000 }, { k: 'sl', label: 'Số lượng', w: 900 }, { k: 'g1', label: 'Nhà cung cấp 1', w: 1500, type: 'money' }, { k: 'g2', label: 'Nhà cung cấp 2', w: 1500, type: 'money' }, { k: 'g3', label: 'Nhà cung cấp 3', w: 1500, type: 'money' }], def: [['Thuê xe 45 chỗ', 'Xe', '', '', '', ''], ['Thuê xe 29 chỗ', 'Xe', '', '', '', '']] },
      { k: 'vat', label: 'Ghi chú thuế ở dòng tổng cộng', def: 'đã bao gồm VAT 8%' },
      { k: 'chon', label: 'Đơn vị đề nghị chọn', type: 'select', options: ['Giá thấp nhất', 'Nhà cung cấp 1', 'Nhà cung cấp 2', 'Nhà cung cấp 3'], def: 'Giá thấp nhất' },
      { k: 'lyDo', label: 'Lý do chọn', type: 'textarea', wide: true, def: 'có giá thấp nhất trong 03 báo giá, đáp ứng đủ số lượng, chủng loại, thời gian theo kế hoạch và nằm trong mức dự trù được duyệt' },
      { k: 'hoTen', label: 'Người lập', me: true },
      { k: 'nguoiKy', label: 'Lãnh đạo đơn vị ký' },
    ],
    file: (v) => `To_trinh_xet_chon_NCC_${slugFile(S(v, 'dichVu'))}`,
    body: (v) => {
      const dv = S(v, 'boPhan') || 'Đơn vị';
      const rs = RW(v, 'hang').filter((r) => r.slice(2).some((x) => String(x ?? '').trim()));
      const names = [1, 2, 3].map((n) => S(v, `ncc${n}`));
      const totals = [3, 4, 5].map((c) => rs.reduce((a, r) => a + parseMoney(r[c] ?? ''), 0));
      const priced = totals.filter(Boolean);
      const picked = Number(S(v, 'chon').match(/^Nhà cung cấp (\d)$/)?.[1] ?? 0);
      const at = picked ? picked - 1 : priced.length ? totals.indexOf(Math.min(...priced)) : -1;
      const ncc = names[at] || dots;
      const g = totals[at] || 0;
      const left = P('TRƯỜNG ĐẠI HỌC KINH TẾ', { sz: 26, jc: 'center', after: 0 }) + P(dv.toUpperCase(), { sz: 26, b: true, jc: 'center', after: 0 }) + rule(1150);
      const right = P('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { sz: 24, b: true, jc: 'center', after: 0 }) + P('Độc lập - Tự do - Hạnh phúc', { sz: 26, b: true, jc: 'center', after: 0 }) + rule(950) + P(dateLine('Hà Nội', S(v, 'ngay')), { sz: 26, i: true, jc: 'center', after: 0 });
      // Bảng so sánh: 4 cột đầu gộp dọc hai dòng tiêu đề, "Giá thành" gộp ngang 3 nhà cung cấp.
      const w = [540, 2214, 850, 850, 1650, 1600, 1650];
      const T = (t: string, o: P = {}) => P(t, { sz: 24, jc: 'center', after: 0, line: 240, ...o });
      const row = (cells: string) => `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="400"/></w:trPr>${cells}</w:tr>`;
      const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
      const heads = ['TT', 'Nội dung', 'Đơn vị tính', 'Số lượng'];
      const table = `<w:tbl><w:tblPr><w:tblW w:w="${TW}" w:type="dxa"/>${B1}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0"/></w:tblPr><w:tblGrid>${w.map((x) => `<w:gridCol w:w="${x}"/>`).join('')}</w:tblGrid>`
        + row(heads.map((h, i) => tc(w[i], T(h, { b: true }), '<w:vMerge w:val="restart"/>')).join('') + tc(sum(w.slice(4)), T('Giá thành (VNĐ)', { b: true }), '<w:gridSpan w:val="3"/>'))
        + row(heads.map((_, i) => tc(w[i], '', '<w:vMerge/>')).join('') + names.map((n, i) => tc(w[4 + i], T(n || '………', { b: true }))).join(''))
        + (rs.length ? rs : [['', '', '', '', '', '']]).map((r, i) => row([String(i + 1), r[0], r[1], r[2]].map((x, c) => tc(w[c], T(x ?? ''))).join('') + [3, 4, 5].map((c) => tc(w[c + 1], T(parseMoney(r[c] ?? '') ? vnd(parseMoney(r[c] ?? '')) : '', { jc: 'right' }))).join(''))).join('')
        + row(tc(sum(w.slice(0, 4)), PR([['Tổng cộng', { b: true }], [S(v, 'vat') ? ` (${S(v, 'vat')})` : '', {}]], { sz: 24, jc: 'center', after: 0, line: 240 }), '<w:gridSpan w:val="4"/>') + totals.map((t, i) => tc(w[4 + i], T(t ? vnd(t) : '', { b: true, jc: 'right' }))).join(''))
        + '</w:tbl>';
      const B: P = { sz: 26, after: 60, line: 252 };
      return layout([[3900, left], [5560, right]])
        + P('TỜ TRÌNH', { b: true, sz: 28, jc: 'center', before: 200, after: 0, keep: true })
        + P(`Về việc đề nghị lựa chọn đơn vị cung cấp ${S(v, 'dichVu') || dots}`, { b: true, sz: 26, jc: 'center', after: 0, keep: true })
        + P(`Phục vụ ${S(v, 'phucVu') || dots}`, { b: true, sz: 26, jc: 'center', after: 120, keep: true })
        + PR([['Kính gửi:', {}]], { ...B, left: 1701, jc: 'left', after: 0 }) + lines(S(v, 'kinhGui')).map((t) => P(`-  ${t}`, { ...B, left: 2835, jc: 'left', after: 0 })).join('') + P('', { after: 0, line: 160 })
        + lines(S(v, 'canCu')).map((t) => P(t.replace(/[;.,]$/, '') + ';', { ...B, i: true, first: 567 })).join('')
        + P(`${dv} đã tìm hiểu, so sánh và phân tích 03 nhà cung cấp cụ thể như sau:`, { ...B, first: 567, keep: true })
        + table
        + P(`${ncc} ${S(v, 'lyDo').replace(/[.;]$/, '') || dots}.`, { ...B, first: 567, before: 120 })
        + P(`${dv} kính đề nghị Ban Giám hiệu xem xét phê duyệt sử dụng dịch vụ của ${ncc} để cung cấp ${S(v, 'dichVu') || dots} phục vụ ${S(v, 'phucVu') || dots}, giá trị ${g ? `${vnd(g)} đồng (Bằng chữ: ${numberToWords(g)} chẵn)` : dots}.`, { ...B, first: 567 })
        + P('Xin trân trọng cảm ơn!', { ...B, first: 567, keep: true })
        + layout(([[['NGƯỜI', 'LẬP'], S(v, 'hoTen')], [['LÃNH ĐẠO', /^khoa/i.test(dv) ? 'KHOA' : 'ĐƠN VỊ'], S(v, 'nguoiKy')], [['PHÒNG KH-TC', '(NGƯỜI NHẬN)'], ''], [['KẾ TOÁN', 'TRƯỞNG'], ''], [['BAN GIÁM HIỆU', 'PHÊ DUYỆT'], '']] as [string[], string][])
          .map(([t, name], i) => [[1754, 1850, 1950, 1750, 2050][i], t.map((x) => P(x, { b: true, sz: 22, jc: 'center', after: 0, line: 240, keep: true })).join('') + P('(Ký, ghi rõ họ tên)', { i: true, sz: 18, jc: 'center', after: 0, line: 240, keep: true }) + P('', { after: 0, line: 240, keep: true }).repeat(4) + P(name, { b: true, sz: 24, jc: 'center', after: 0, line: 240 })] as [number, string]), true).replaceAll('<w:vAlign w:val="center"/>', '<w:vAlign w:val="top"/>');
    },
  },
];

export const formFile = (def: FormDef, v: Values) => `${def.file(v).replace(/_+$/, '') || def.key}.docx`;
