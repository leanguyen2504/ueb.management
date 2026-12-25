export type CalView = 'ngay' | 'tuan' | 'thang' | 'lich-bieu' | 'bang';

export const VIEW_LABEL: Record<CalView, string> = { ngay: 'Ngày', tuan: 'Tuần', thang: 'Tháng', 'lich-bieu': 'Lịch biểu', bang: 'Bảng' };

// Một nguồn lịch hiện ở cột trái (bật/tắt được), ví dụ "Lịch nhóm", "Lịch tuần BGH".
export type CalSource = { key: string; label: string; color: string };

export type CalItem = {
  key: string;
  source: string;
  title: string;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
  // Dòng phụ: loại, nhóm, người gặp...
  sub?: string | null;
  location?: string | null;
  description?: string | null;
  links?: { href: string; label: string; external?: boolean }[];
  deleteId?: string;
  // Màu riêng của mục (ghi đè màu nguồn) và cờ lịch dự kiến (vẽ viền nét đứt).
  color?: string;
  planned?: boolean;
  // Sửa được: "loai:id" (ví dụ "personal:…", "event:…"); kéo để dời, kéo mép dưới để đổi giờ kết thúc.
  editId?: string;
  // Giá trị gốc cho biểu mẫu sửa (tiêu đề gốc, loại, vai trò, nơi làm việc…).
  edit?: Record<string, string | boolean | null>;
  // Đổi được loại lịch (nút "Đổi loại lịch" trong ô chi tiết): bảng nguồn, id, nhóm con hiện tại
  // (lịch cá nhân) và có thông tin khách hay không.
  // Đánh dấu "đã diễn ra, tôi có tham gia" (chỉ có khi buổi đã bắt đầu).
  happened?: { table: CalTable; id: string; done: boolean };
  convert?: { table: CalTable; id: string; kind?: string | null; guest?: boolean };
};

// Các bảng lịch đổi qua lại được. Lịch tuần BGH (calendar_events) chỉ đọc nên không có ở đây.
export type CalTable = 'events' | 'bookings' | 'personal_items';
export const TABLE_LABEL: Record<CalTable, string> = { events: 'Lịch nhóm', bookings: 'Lịch gặp', personal_items: 'Lịch cá nhân' };

// Đổi loại lịch: chuyển sang bảng khác (hoặc đổi nhóm con trong lịch cá nhân). Trả về lỗi hoặc tên loại mới.
export type ConvertAction = (src: CalTable, id: string, dst: CalTable, opts: Record<string, string>) => Promise<{ error?: string; ok?: string }>;

// Đánh dấu hoặc bỏ dấu "đã diễn ra". Trả về lỗi (nếu có).
export type HappenedAction = (table: CalTable, id: string, on: boolean) => Promise<{ error?: string }>;

// Dời hoặc đổi giờ một mục khi kéo thả. Trả về lỗi (nếu có) để lịch hoàn tác.
export type MoveAction = (editId: string, starts_at: string, ends_at: string) => Promise<{ error?: string }>;

// Bảng màu giống Google Calendar, dùng cho các nguồn lịch.
export const PALETTE = ['#039be5', '#33b679', '#f4511e', '#8e24aa', '#e67c73', '#f6bf26', '#0b8043', '#3f51b5', '#d50000', '#616161'];
