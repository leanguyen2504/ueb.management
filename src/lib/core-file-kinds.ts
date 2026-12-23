// Loại tài liệu học phần (dùng chung cho máy chủ và trình duyệt).
export const CORE_FILE_KINDS = {
  de_cuong: 'Đề cương',
  slide: 'Slide',
  giao_trinh: 'Giáo trình',
  bai_tap: 'Bài tập',
  de_thi: 'Đề thi',
  khac: 'Khác',
} as const;
export type CoreFileKind = keyof typeof CORE_FILE_KINDS;

export type CoreFile = {
  id: string;
  course_key: string;
  kind: CoreFileKind;
  label: string | null;
  url: string | null;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
};

export const coreFileHref = (f: CoreFile) => (f.file_path ? `/jira/core/tep?p=${encodeURIComponent(f.file_path)}` : f.url!);

export function coreFileTitle(f: CoreFile) {
  if (f.label) return f.label;
  if (f.file_name) return f.file_name;
  const u = f.url ?? '';
  if (/docs\.google\.com\/presentation/.test(u)) return 'Google Slides';
  if (/docs\.google\.com\/document/.test(u)) return 'Google Docs';
  if (/docs\.google\.com\/spreadsheets/.test(u)) return 'Google Sheets';
  if (/drive\.google\.com\/drive\/folders/.test(u)) return 'Thư mục Drive';
  if (/drive\.google\.com/.test(u)) return 'Tệp trên Drive';
  try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'Link'; }
}
