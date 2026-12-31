// Hồ sơ nghề nghiệp: cùng cấu trúc với cv của Common Workspace (klea_workspace/common-workspace/app/views/profile.js).
export type CvField = { key: string; label: string; type?: 'text' | 'month' | 'url' | 'textarea' | 'checkbox' | 'select'; required?: boolean; max?: number; wide?: boolean; options?: string[]; placeholder?: string };
export type CvItem = Record<string, unknown>;
export type CvSection = { key: string; title: string; add: string; fields: CvField[] };
export type Cv = { nguon: 'ueb' | 'cw' | 'rieng'; cv: Record<string, unknown> };

const desc = (label: string): CvField => ({ key: 'description', label, type: 'textarea', max: 3000, wide: true });
const start: CvField = { key: 'start', label: 'Bắt đầu', type: 'month' };
const end: CvField = { key: 'end', label: 'Kết thúc', type: 'month' };

export const CV_SECTIONS: CvSection[] = [
  { key: 'experience', title: 'Kinh nghiệm làm việc', add: 'Thêm kinh nghiệm', fields: [
    { key: 'title', label: 'Chức danh', required: true, max: 160, wide: true },
    { key: 'org', label: 'Cơ quan', required: true, max: 160 },
    { key: 'type', label: 'Hình thức', type: 'select', options: ['Toàn thời gian', 'Bán thời gian', 'Tự kinh doanh', 'Tự do (freelance)', 'Hợp đồng', 'Thực tập', 'Tình nguyện'] },
    { ...start, required: true }, end,
    { key: 'current', label: 'Đang làm ở đây', type: 'checkbox', wide: true },
    { key: 'location', label: 'Địa điểm', max: 160 },
    { key: 'skills', label: 'Kỹ năng liên quan', max: 300 },
    desc('Mô tả công việc, thành tích'),
  ] },
  { key: 'education', title: 'Học vấn', add: 'Thêm học vấn', fields: [
    { key: 'school', label: 'Trường', required: true, max: 160, wide: true },
    { key: 'degree', label: 'Bằng cấp', max: 160, placeholder: 'Ví dụ: Thạc sĩ, Tiến sĩ' },
    { key: 'field', label: 'Ngành học', max: 160 },
    start, end,
    { key: 'current', label: 'Đang học ở đây', type: 'checkbox', wide: true },
    { key: 'grade', label: 'Kết quả, xếp loại', max: 160, wide: true },
    desc('Hoạt động, thành tích'),
  ] },
  { key: 'projects', title: 'Dự án, đề tài', add: 'Thêm dự án', fields: [
    { key: 'name', label: 'Tên dự án', required: true, max: 200, wide: true },
    start, end,
    { key: 'org', label: 'Gắn với (cơ quan, trường)', max: 160 },
    { key: 'url', label: 'Link', type: 'url', max: 300 },
    desc('Mô tả'),
  ] },
  { key: 'certifications', title: 'Chứng chỉ', add: 'Thêm chứng chỉ', fields: [
    { key: 'name', label: 'Tên chứng chỉ', required: true, max: 200, wide: true },
    { key: 'issuer', label: 'Đơn vị cấp', required: true, max: 160 },
    { key: 'issued', label: 'Ngày cấp', type: 'month' },
    { key: 'credential_id', label: 'Mã chứng chỉ', max: 80 },
    { key: 'url', label: 'Link xác minh', type: 'url', max: 300 },
    desc('Ghi chú'),
  ] },
  { key: 'awards', title: 'Giải thưởng, học bổng', add: 'Thêm giải thưởng', fields: [
    { key: 'title', label: 'Tên giải thưởng', required: true, max: 200, wide: true },
    { key: 'issuer', label: 'Đơn vị trao', max: 160 },
    { key: 'date', label: 'Thời gian', type: 'month' },
    desc('Mô tả'),
  ] },
  { key: 'test_scores', title: 'Điểm thi', add: 'Thêm điểm thi', fields: [
    { key: 'name', label: 'Bài thi', required: true, max: 120, placeholder: 'Ví dụ: IELTS' },
    { key: 'score', label: 'Điểm', required: true, max: 60 },
    { key: 'date', label: 'Thời gian', type: 'month' },
    { key: 'detail', label: 'Chi tiết', max: 300 },
  ] },
  { key: 'languages', title: 'Ngoại ngữ', add: 'Thêm ngôn ngữ', fields: [
    { key: 'name', label: 'Ngôn ngữ', required: true, max: 60 },
    { key: 'level', label: 'Trình độ', type: 'select', options: ['Bản ngữ', 'Thành thạo chuyên môn', 'Làm việc chuyên môn', 'Giao tiếp', 'Cơ bản'] },
  ] },
];

export const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
export const safeUrl = (v: unknown) => (/^https?:\/\/\S+$/i.test(str(v)) ? str(v) : null);
export const cvItems = (cv: Cv['cv'], key: string): CvItem[] =>
  (Array.isArray(cv[key]) ? (cv[key] as unknown[]) : []).filter((x): x is CvItem => !!x && typeof x === 'object' && !Array.isArray(x))
    .sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
export const cvSkills = (cv: Cv['cv']) => (Array.isArray(cv.skills) ? cv.skills : []).map(str).filter(Boolean);

const sortKey = (it: CvItem) => (it.current ? '9999' : str(it.end) || str(it.date) || str(it.issued) || str(it.start));
const ym = (v: unknown) => str(v).replace(/^(\d{4})-(\d{2}).*$/, '$2/$1');

// Ba dòng để hiện một mục: tên, cơ quan, thời gian.
export function cvLines(it: CvItem) {
  const name = str(it.title) || str(it.school) || str(it.name);
  const time = it.start || it.end || it.current
    ? [ym(it.start), it.current ? 'nay' : ym(it.end)].filter(Boolean).join(' – ') : ym(it.date) || ym(it.issued);
  return {
    name: it.score ? `${name}: ${str(it.score)}` : name,
    sub: [it.org, it.type, it.degree, it.field, it.issuer, it.level, it.grade, it.detail, it.location].map(str).filter(Boolean).join(' · '),
    time,
  };
}
