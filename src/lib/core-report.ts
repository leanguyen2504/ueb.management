// Báo cáo Đăng ký CORE dạng Excel nhiều trang tính, để gửi các thầy cô trong khoa:
// Tổng quan, CORE 1, CORE 2, CORE 3 (và trang "Khác loại đã khai" nếu có).
// Xếp loại theo bộ môn phụ trách học phần, không theo loại CORE đã khai trên hệ thống:
//   CORE 1 = học phần của bộ môn mình; CORE 2 = bộ môn khác cùng khoa; CORE 3 = ngoài khoa.
import { CORE_CRITERIA, coreStatus, criterionState } from './core';
import type { XCell, XSheet } from './xlsx';

export type ReportReg = {
  code: string | null;
  name: string | null;
  dept: string | null;
  faculty: string | null;
  coreType: string | null;
  status: string | null;
  wave: string | null;
  createdAt: string | null;
  proof: boolean | null;
  head?: string | null;
  headEmail?: string | null;
  docs?: string[];
  tc1: string | null;
  tc2: string | null;
  tc3: string | null;
  tc4: string | null;
};

type Group = 'Core1' | 'Core2' | 'Core3';
const GROUP_LABEL: Record<Group, string> = { Core1: 'CORE 1', Core2: 'CORE 2', Core3: 'CORE 3' };

const norm = (s: string | null | undefined) => (s || '').trim().toLocaleLowerCase('vi');
const coreLabel = (t: string | null) => (t ? t.replace(/^core\s*/i, 'CORE ') : '—');

// Bộ môn của người đăng ký: bộ môn có nhiều đăng ký "Core1" nhất (CORE không gửi bộ môn của giảng viên).
export function homeOf(regs: ReportReg[]): { dept: string | null; faculty: string | null } {
  const tally = new Map<string, { n: number; dept: string; faculty: string | null }>();
  for (const r of regs) {
    if (norm(r.coreType) !== 'core1' || !r.dept) continue;
    const k = norm(r.dept);
    const t = tally.get(k) ?? { n: 0, dept: r.dept.trim(), faculty: null };
    t.n += 1;
    t.faculty ||= r.faculty?.trim() || null;
    tally.set(k, t);
  }
  const best = [...tally.values()].sort((a, b) => b.n - a.n)[0];
  return { dept: best?.dept ?? null, faculty: best?.faculty ?? null };
}

export function buildCoreReport(regs: ReportReg[], opts: { teacher: string; today?: Date }): XSheet[] {
  const today = opts.today ?? new Date();
  const list = regs.filter((r) => !['DELETED'].includes((r.status || '').toUpperCase()));
  const home = homeOf(list);
  // Học phần thiếu tên khoa: lấy khoa của học phần khác cùng bộ môn.
  const facultyOfDept = new Map<string, string>();
  for (const r of list) if (r.dept && r.faculty?.trim()) facultyOfDept.set(norm(r.dept), r.faculty.trim());
  const facultyOf = (r: ReportReg) => r.faculty?.trim() || (r.dept ? facultyOfDept.get(norm(r.dept)) : undefined) || '';

  const groupOf = (r: ReportReg): Group => {
    if (home.dept && norm(r.dept) === norm(home.dept)) return 'Core1';
    if (home.faculty && norm(facultyOf(r)) === norm(home.faculty)) return 'Core2';
    return 'Core3';
  };

  const sorted = [...list].sort((a, b) =>
    norm(facultyOf(a)).localeCompare(norm(facultyOf(b)), 'vi') || norm(a.dept).localeCompare(norm(b.dept), 'vi') || (a.code || '').localeCompare(b.code || ''));
  const by: Record<Group, ReportReg[]> = { Core1: [], Core2: [], Core3: [] };
  for (const r of sorted) by[groupOf(r)].push(r);

  const st = (r: ReportReg) => (r.status || '').toUpperCase();
  const count = (rs: ReportReg[], s: string) => rs.filter((r) => st(r) === s).length;
  const made = `Nguồn: hệ thống Đăng ký CORE (core.tradavn.com), xuất từ UEB Management ngày ${today.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}.`;

  const detailColumns = [
    { header: 'STT', width: 6 },
    { header: 'Mã HP', width: 14 },
    { header: 'Tên học phần', width: 46 },
    { header: 'Bộ môn phụ trách', width: 38 },
    { header: 'Khoa, Viện', width: 18 },
    { header: 'CORE đã khai', width: 12 },
    { header: 'Trạng thái', width: 16 },
    { header: 'Đợt', width: 34 },
    { header: 'Trưởng bộ môn', width: 26 },
    { header: 'Email Trưởng bộ môn', width: 26 },
    { header: 'Minh chứng đã nộp trên CORE', width: 48 },
    { header: 'Minh chứng GD độc lập', width: 14 },
    ...CORE_CRITERIA.map((c) => ({ header: `${c.short}: ${c.label}`, width: 22 })),
    { header: 'Ngày tạo', width: 12 },
  ];
  const detailRow = (r: ReportReg, i: number): XCell[] => [
    i + 1,
    r.code,
    r.name,
    r.dept,
    facultyOf(r),
    coreLabel(r.coreType),
    coreStatus(r.status).label,
    r.wave,
    r.head || null,
    r.headEmail || null,
    r.docs?.length ? r.docs.join('; ') : null,
    r.proof ? 'Đã có' : 'Chưa',
    ...CORE_CRITERIA.map((c) => criterionState(r[c.key], today).label),
    r.createdAt ? { date: r.createdAt.slice(0, 10) } : null,
  ];

  const scope: Record<Group, string> = {
    Core1: `Học phần của Bộ môn ${home.dept ?? '(chưa xác định)'}.`,
    Core2: `Học phần của các bộ môn khác trong ${home.faculty ?? 'khoa'}.`,
    Core3: `Học phần thuộc khoa, viện, tổ ngoài ${home.faculty ?? 'khoa'}.`,
  };
  const groupSheet = (g: Group): XSheet => ({
    name: GROUP_LABEL[g],
    intro: [
      `${GROUP_LABEL[g]} – ${scope[g]}`,
      `${by[g].length} học phần: ${count(by[g], 'APPROVED')} đã duyệt, ${count(by[g], 'PENDING')} chờ duyệt, ${count(by[g], 'DRAFT')} bản nháp, ${count(by[g], 'REJECTED')} bị trả lại.`,
    ],
    columns: detailColumns,
    rows: by[g].map(detailRow),
  });

  const groups: Group[] = ['Core1', 'Core2', 'Core3'];
  const summaryRow = (label: string, rs: ReportReg[]): XCell[] => [
    label, rs.length, count(rs, 'APPROVED'), count(rs, 'PENDING'), count(rs, 'DRAFT'), count(rs, 'REJECTED'),
    rs.filter((r) => r.proof).length,
    ...CORE_CRITERIA.map((c) => rs.filter((r) => criterionState(r[c.key], today).tone === 'ok').length),
  ];
  const overview: XSheet = {
    name: 'Tổng quan',
    intro: [
      `Báo cáo đăng ký CORE – ${opts.teacher}`,
      `Bộ môn: ${home.dept ?? '(chưa xác định)'} · ${home.faculty ?? ''} (suy ra từ các đăng ký đã khai CORE 1).`,
      'Cách xếp loại: CORE 1 = học phần của bộ môn mình; CORE 2 = học phần của bộ môn khác trong khoa; CORE 3 = học phần ngoài khoa.',
      'Tiêu chuẩn dạy độc lập: Minh chứng giảng dạy độc lập; ' + CORE_CRITERIA.map((c) => `${c.short} ${c.label.toLowerCase()}`).join('; ') + '.',
      made,
    ],
    columns: [
      { header: 'Loại', width: 12 },
      { header: 'Số học phần', width: 12 },
      { header: 'Đã duyệt', width: 10 },
      { header: 'Chờ duyệt', width: 10 },
      { header: 'Bản nháp', width: 10 },
      { header: 'Bị trả lại', width: 10 },
      { header: 'Có minh chứng GD độc lập', width: 14 },
      ...CORE_CRITERIA.map((c) => ({ header: `${c.short} đã hoàn thành`, width: 14 })),
    ],
    rows: [...groups.map((g) => summaryRow(GROUP_LABEL[g], by[g])), summaryRow('Tổng', list)],
  };

  const mismatch = sorted.filter((r) => r.coreType && norm(r.coreType) !== norm(groupOf(r)));
  const sheets = [overview, ...groups.map(groupSheet)];
  if (mismatch.length) {
    sheets.push({
      name: 'Khác loại đã khai',
      intro: ['Học phần có loại CORE đã khai trên hệ thống khác với cách xếp loại của báo cáo. Muốn khớp thì sửa lại trên core.tradavn.com.'],
      columns: [
        { header: 'Mã HP', width: 14 }, { header: 'Tên học phần', width: 46 }, { header: 'Bộ môn phụ trách', width: 38 },
        { header: 'Khoa, Viện', width: 18 }, { header: 'Đã khai', width: 10 }, { header: 'Theo báo cáo', width: 12 }, { header: 'Trạng thái', width: 16 },
      ],
      rows: mismatch.map((r) => [r.code, r.name, r.dept, facultyOf(r), coreLabel(r.coreType), GROUP_LABEL[groupOf(r)], coreStatus(r.status).label]),
    });
  }
  return sheets;
}
