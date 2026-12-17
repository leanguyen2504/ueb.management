// Bộ hồ sơ hợp đồng và thanh toán theo mốc giá trị (dưới 100 triệu đồng).
// Nguồn: "Hướng dẫn bộ hồ sơ hợp đồng và thanh toán" – Phòng Kế hoạch - Tài chính (17/12/2026).
// Sửa bảng: mỗi dòng của CONTRACT_DOCS có một ô cho từng mốc trong CONTRACT_TIERS (cùng thứ tự).
// Giá trị ô: true = bắt buộc, false = không cần, chuỗi = ghi chú (ví dụ "Nếu có", "03 bản").

export type ContractTier = {
  key: string;
  label: string; // Tên mốc
  range: string; // Khoảng giá trị
  pay: string; // Hình thức thanh toán
  min: number; // đồng, tính cả
  max: number; // đồng, không tính
  cash?: boolean;
};

export const CONTRACT_TIERS: ContractTier[] = [
  { key: 'tm-5', label: 'Mốc 1 · Tiền mặt', range: 'Dưới 5 triệu', pay: 'Tiền mặt', min: 0, max: 5_000_000, cash: true },
  { key: 'ck-5', label: 'Mốc 1 · Chuyển khoản', range: 'Dưới 5 triệu', pay: 'Chuyển khoản', min: 0, max: 5_000_000 },
  { key: 'ck-10', label: 'Mốc 2', range: '5 – dưới 10 triệu', pay: 'Chuyển khoản', min: 5_000_000, max: 10_000_000 },
  { key: 'ck-20', label: 'Mốc 3', range: '10 – dưới 20 triệu', pay: 'Chuyển khoản', min: 10_000_000, max: 20_000_000 },
  { key: 'ck-100', label: 'Mốc 4', range: '20 – dưới 100 triệu', pay: 'Chuyển khoản', min: 20_000_000, max: 100_000_000 },
];

export type ContractDoc = { name: string; note?: string; cells: (boolean | string)[] };

export const CONTRACT_DOCS: ContractDoc[] = [
  { name: 'Chủ trương / kế hoạch đã được phê duyệt', note: 'Áp dụng cho mọi mốc', cells: [true, true, true, true, true] },
  { name: 'Dự toán kinh phí đã được phê duyệt', note: 'Áp dụng cho mọi mốc', cells: [true, true, true, true, true] },
  { name: 'Báo giá', cells: [false, '01 báo giá', '01 báo giá', '03 báo giá', '03 báo giá'] },
  { name: 'Tờ trình xét chọn nhà cung cấp', cells: [false, false, false, true, true] },
  { name: 'Quyết định lựa chọn nhà cung cấp', cells: [false, false, false, false, true] },
  { name: 'Hợp đồng', cells: [false, true, true, true, true] },
  { name: 'Biên bản bàn giao / nghiệm thu', cells: [false, 'Nếu có', 'Nếu có', 'Nếu có', 'Nếu có'] },
  { name: 'Biên bản thanh lý hợp đồng', cells: [false, true, true, true, true] },
  {
    name: 'Hóa đơn điện tử',
    note: 'Tiền mặt: xuất trước khi mua hoặc đúng ngày sử dụng dịch vụ. Chuyển khoản: có thể xuất sau, theo ngày bàn giao hoặc nghiệm thu.',
    cells: [true, true, true, true, true],
  },
  { name: 'Giấy đề nghị thanh toán (theo mẫu Phòng KH-TC)', note: 'Áp dụng cho mọi mốc', cells: [true, true, true, true, true] },
];

export const CONTRACT_NOTES: string[] = [
  'Áp dụng cho đơn vị tự làm hồ sơ thanh toán theo quy trình thanh toán nội bộ, hợp đồng dưới 100 triệu đồng. Mốc cuối được nới từ 20–50 triệu lên 20 – dưới 100 triệu.',
  'Hóa đơn điện tử ghi đúng tên đơn vị, địa chỉ, mã số thuế của Trường Đại học Kinh tế – ĐHQGHN; nội dung hàng hóa, dịch vụ khớp với hợp đồng, biên bản nghiệm thu và thanh lý.',
  'Mua sắm, thuê, bảo dưỡng, sửa chữa, cải tạo, nâng cấp tài sản công làm đầu mối qua Phòng Hành chính – Tổng hợp thì theo quy trình và biểu mẫu riêng của QĐ 4302/QĐ-ĐHKT (05/11/2026), không theo bảng này.',
];

export const CONTRACT_PDF = '/hanh-chinh/Huong_dan_ho_so_hop_dong_thanh_toan_KHTC.pdf';

export function tierFor(value: number, cash: boolean): ContractTier | undefined {
  if (!(value >= 0) || value >= 100_000_000) return undefined;
  if (value < 5_000_000) return CONTRACT_TIERS[cash ? 0 : 1];
  return CONTRACT_TIERS.find((t) => !t.cash && value >= t.min && value < t.max);
}
