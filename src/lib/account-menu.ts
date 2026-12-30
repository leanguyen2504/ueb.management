// Các mục trong menu ảnh đại diện mà mỗi người tự ẩn, hiện được (bảng menu_an).
// Hồ sơ cá nhân, Quản trị, giao diện và Đăng xuất luôn hiện.
export type AccountLink = { href: string; label: string; phoneOnly?: boolean };
export const ACCOUNT_LINKS: AccountLink[] = [
  { href: '/jira', label: 'Jira của tôi' },
  { href: '/core', label: 'Thông tin CORE' },
  { href: '/chi-so', label: 'Bộ chỉ số giảng viên' },
  { href: '/nckh', label: 'Cổng NCKH' },
  // Máy tính đã có bốn mục này ở thanh bên; chỉ có trong menu trên điện thoại (thanh dưới không có chỗ).
  { href: '/soan-thao', label: 'Soạn thảo văn bản', phoneOnly: true },
  { href: '/nghien-cuu', label: 'Công cụ nghiên cứu', phoneOnly: true },
  { href: '/hanh-chinh', label: 'Thủ tục hành chính', phoneOnly: true },
  { href: '/huong-dan', label: 'Hướng dẫn sử dụng', phoneOnly: true },
  { href: '/moi', label: 'Mời đồng nghiệp' },
];
export const cleanHidden = (v: unknown): string[] =>
  Array.isArray(v) ? ACCOUNT_LINKS.map((l) => l.href).filter((h) => v.includes(h)) : [];
