'use server';

// Bộ chỉ số giảng viên (SQL 20261229000001). RLS: chỉ chủ xem và sửa dữ liệu của mình.
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { errText } from '@/lib/format';
import { NHOM_MA, VI_TRI, docDiem, isWeek } from '@/lib/chi-so';
import type { FormState } from '@/components/FormMessage';

const EXPIRED = { error: 'Phiên đăng nhập đã hết, hãy đăng nhập lại.' };
const text = (fd: FormData, k: string, n = 1000) => String(fd.get(k) ?? '').trim().slice(0, n) || null;
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const badUrl = (u: string | null) => u != null && !/^https?:\/\/\S+$/i.test(u);

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, uid: data.user?.id ?? null };
}
const done = (error: { message?: string; code?: string } | null, ok = 'Đã lưu.'): FormState => {
  if (error) return { error: errText(error) };
  revalidatePath('/chi-so');
  return { ok };
};

export async function luuDiem(_: FormState, fd: FormData): Promise<FormState> {
  const tuan = fd.get('tuan'), chi_so = text(fd, 'chi_so', 40);
  if (!isWeek(tuan) || !chi_so) return { error: 'Tuần hoặc chỉ số không hợp lệ.' };
  const khong_ap_dung = fd.get('kad') === 'on';
  const diem = khong_ap_dung ? null : docDiem(String(fd.get('diem') ?? ''));
  if (diem === undefined) return { error: 'Điểm phải từ 0 đến 100, hoặc dạng đã làm/kế hoạch, ví dụ 3/4.' };
  const row = { nguoi_xac_nhan: text(fd, 'nguoi_xac_nhan', 200), minh_chung: text(fd, 'minh_chung'), ghi_chu: text(fd, 'ghi_chu') };
  if (badUrl(row.minh_chung)) return { error: 'Link minh chứng phải bắt đầu bằng https://' };
  if (khong_ap_dung && !row.ghi_chu) return { error: 'Không áp dụng thì cần ghi lý do ở ô Ghi chú.' };
  const { supabase, uid } = await me();
  if (!uid) return EXPIRED;
  if (!khong_ap_dung && diem == null && !row.nguoi_xac_nhan && !row.minh_chung && !row.ghi_chu) {
    const { error } = await supabase.from('gv_diem').delete().eq('user_id', uid).eq('tuan', tuan).eq('chi_so', chi_so);
    return done(error, 'Đã xoá phần tự nhập, dùng lại điểm web tự tính.');
  }
  const { error } = await supabase.from('gv_diem').upsert({ user_id: uid, tuan, chi_so, khong_ap_dung, diem, ...row, updated_at: new Date().toISOString() });
  return done(error);
}

export async function luuNgay(ngay: string, yeu_cau: boolean, da_bao_cao: boolean): Promise<FormState> {
  if (!isDay(ngay)) return { error: 'Ngày không hợp lệ.' };
  const { supabase, uid } = await me();
  if (!uid) return EXPIRED;
  const { error } = await supabase.from('gv_ngay').upsert({ user_id: uid, ngay, yeu_cau: !!yeu_cau, da_bao_cao: !!da_bao_cao });
  return done(error);
}

export async function luuMa(_: FormState, fd: FormData): Promise<FormState> {
  const issue_key = text(fd, 'issue_key', 60), nhom = String(fd.get('nhom') ?? ''), cl = String(fd.get('chat_luong') ?? '');
  if (!issue_key || !/^[A-Z][A-Z0-9_]*-\d+$/.test(issue_key)) return { error: 'Mã Jira không hợp lệ.' };
  if (cl && !['0', '50', '75', '100'].includes(cl)) return { error: 'Điểm chất lượng không hợp lệ.' };
  const { supabase, uid } = await me();
  if (!uid) return EXPIRED;
  if (!nhom) {
    const { error } = await supabase.from('gv_ma_jira').delete().eq('user_id', uid).eq('issue_key', issue_key);
    return done(error, 'Đã bỏ phân nhóm.');
  }
  if (!Object.hasOwn(NHOM_MA, nhom)) return { error: 'Nhóm không hợp lệ.' };
  const { error } = await supabase.from('gv_ma_jira').upsert({
    user_id: uid, issue_key, nhom, chat_luong: cl ? Number(cl) : null, nguoi_nghiem_thu: text(fd, 'nguoi_nghiem_thu', 200), updated_at: new Date().toISOString(),
  });
  return done(error);
}

export async function luuTienDo(_: FormState, fd: FormData): Promise<FormState> {
  const muc = text(fd, 'muc', 40), trang_thai = String(fd.get('trang_thai') ?? 'chua'), md = String(fd.get('muc_do') ?? ''), han = text(fd, 'han', 10);
  if (!muc || !['chua', 'dang_lam', 'da_co'].includes(trang_thai) || (md && !/^[0-4]$/.test(md)) || (han && !isDay(han))) return { error: 'Dữ liệu không hợp lệ.' };
  const minh_chung = text(fd, 'minh_chung');
  if (badUrl(minh_chung)) return { error: 'Link minh chứng phải bắt đầu bằng https://' };
  const { supabase, uid } = await me();
  if (!uid) return EXPIRED;
  const { error } = await supabase.from('gv_tien_do').upsert({
    user_id: uid, muc, trang_thai, muc_do: md ? Number(md) : null, han, minh_chung, ghi_chu: text(fd, 'ghi_chu'), updated_at: new Date().toISOString(),
  });
  return done(error);
}

export async function luuViTri(_: FormState, fd: FormData): Promise<FormState> {
  const vi_tri = String(fd.get('vi_tri') ?? ''), tu_ngay = fd.get('tu_ngay');
  if (!Object.hasOwn(VI_TRI, vi_tri) || !isDay(tu_ngay)) return { error: 'Chọn vị trí và ngày bắt đầu.' };
  const { supabase, uid } = await me();
  if (!uid) return EXPIRED;
  const { error } = await supabase.from('gv_vi_tri').upsert({ user_id: uid, tu_ngay, vi_tri });
  return done(error);
}
