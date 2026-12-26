/** Bỏ dấu tiếng Việt và viết thường, giống hàm public.bo_dau trong CSDL: "Tuyển sinh" → "tuyen sinh". */
export const boDau = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
