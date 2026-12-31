// Các phần hồ sơ người dùng tự chọn ai xem được (bảng profile_rieng, hàm dat_ai_thay).
export const MUC_AI_THAY = ['phone', 'office', 'bio', 'links', 'docs', 'cv'] as const;
export type MucAiThay = (typeof MUC_AI_THAY)[number];
export type AiThayMap = Record<MucAiThay, boolean>;
export type HoSoRieng = { hien: Partial<AiThayMap>; gia_tri: { phone?: string | null; office?: string | null; bio?: string | null } };

// Mặc định đồng nghiệp xem được, trừ hồ sơ nghề nghiệp lấy từ Common Workspace. Khớp với private.ho_so_hien.
export const aiThayMap = (r: HoSoRieng | null, cvOCw: boolean) =>
  Object.fromEntries(MUC_AI_THAY.map((m) => [m, r?.hien[m] ?? !(m === 'cv' && cvOCw)])) as AiThayMap;
