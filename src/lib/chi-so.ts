// Bộ chỉ số giảng viên: tính điểm tuần (hàm thuần, không gọi mạng).
// Tên chỉ số, trọng số và ngưỡng đọc từ bảng gv_khung, không viết trong mã.
import { addDays, vnDay } from '@/lib/format';

export type ViTri = 'ttsgv' | 'tro_giang' | 'gvts';
export const VI_TRI: Record<ViTri, string> = { ttsgv: 'Thực tập sinh giảng viên', tro_giang: 'Trợ giảng', gvts: 'Giảng viên tập sự' };
export type AutoRule = 'bao_cao' | 'gio_log' | 'dung_han' | 'chat_luong' | 'khoi_luong' | 'cham_cong';

export type Khung = {
  key: string; kind: 'khung' | 'chi_so' | 'dieu_kien' | 'nang_luc'; nhom: string | null; code: string | null; title: string;
  weights: Partial<Record<ViTri, number>> | null; method: string | null; source: string | null; auto_rule: AutoRule | null;
  meta: Record<string, unknown>; sort: number;
};
export type Ngay = { ngay: string; yeu_cau: boolean; da_bao_cao: boolean; ghi_chu: string | null };
export type Diem = { tuan: string; chi_so: string; khong_ap_dung: boolean; diem: number | null; nguoi_xac_nhan: string | null; minh_chung: string | null; ghi_chu: string | null };
export type NhomMa = '1' | '2' | '3' | '6' | 'khong';
export type MaJira = { issue_key: string; nhom: NhomMa; chat_luong: number | null; nguoi_nghiem_thu: string | null; ghi_chu: string | null };
export type Viec = { issue_key: string; summary: string; status_category: string | null; due_date: string | null; resolved_at: string | null; original_estimate: number | null };
export type Cham = { day: string; in_am: string | null; out_am: string | null; in_pm: string | null; out_pm: string | null; excuse_am: string | null; excuse_pm: string | null };

export const NHOM_MA: Record<NhomMa, string> = {
  '1': '1. Nhiệm vụ', '2': '2. Dự giờ, trợ giảng, giảng dạy', '3': '3. NCKH theo kế hoạch', '6': '6. Mốc phát triển cá nhân', khong: 'Không tính',
};

// Tuần đánh giá: thứ 7 đến thứ 6.
export const weekOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 1) % 7));
export const isWeek = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && weekOf(v) === v;
export const weekDays = (week: string) => Array.from({ length: 7 }, (_, i) => addDays(week, i));

export type DongDiem = {
  key: string; code: string; title: string; nhom: string; weight: number; method: string | null; source: string | null;
  score: number | null; from: 'nhap' | 'tu_tinh' | null; na: boolean; confirmed: boolean; explain: string; entry: Diem | null;
};
export type KetQua = { rows: DongDiem[]; total: number | null; coverage: number; applicable: number; final: boolean };

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const cap = (n: number) => Math.min(100, Math.max(0, n));

export type DuLieu = {
  khung: Khung[]; viTri: { tu_ngay: string; vi_tri: ViTri }[]; ngay: Ngay[]; diem: Diem[]; ma: MaJira[]; viec: Viec[];
  gioLog: { started_at: string; seconds: number }[]; cham: Cham[]; chamDen: string | null; today: string;
};

export function viTriOf(list: DuLieu['viTri'], week: string): ViTri {
  const end = addDays(week, 6);
  return [...list].sort((a, b) => b.tu_ngay.localeCompare(a.tu_ngay)).find((v) => v.tu_ngay <= end)?.vi_tri ?? 'ttsgv';
}

// Thứ 2–6 là ngày phải cập nhật, trừ khi đã đổi trong gv_ngay.
export const ngayOf = (d: Pick<DuLieu, 'ngay'>, day: string) => {
  const row = d.ngay.find((n) => n.ngay === day);
  const wd = new Date(`${day}T00:00:00Z`).getUTCDay();
  return { yeuCau: row ? row.yeu_cau : wd >= 1 && wd <= 5, daBaoCao: row?.da_bao_cao ?? false, ghiChu: row?.ghi_chu ?? null };
};

type Auto = { score: number | null; explain: string };

function autoScore(rule: AutoRule, d: DuLieu, week: string): Auto {
  const end = addDays(week, 6);
  const days = weekDays(week).filter((x) => x <= d.today);
  const need = days.filter((x) => ngayOf(d, x).yeuCau);
  const inWeek = (x: string | null) => !!x && x >= week && x <= end;
  const mine = d.viec.filter((v) => d.ma.some((m) => m.issue_key === v.issue_key && m.nhom === '1'));
  const doneDay = (v: Viec) => (v.status_category === 'done' && v.resolved_at ? vnDay(v.resolved_at) : null);
  // Việc tới hạn trong tuần; tuần đang chạy thì việc chưa tới hạn mà chưa xong chưa bị tính là trễ.
  const due = mine.filter((v) => inWeek(v.due_date) && (v.due_date! < d.today || doneDay(v)));
  const onTime = (v: Viec) => { const x = doneDay(v); return !!x && x <= v.due_date!; };

  switch (rule) {
    case 'bao_cao': {
      if (!need.length) return { score: null, explain: 'Chưa có ngày phải cập nhật' };
      const r = need.filter((x) => ngayOf(d, x).daBaoCao).length;
      const w = days.some((x) => ngayOf(d, x).daBaoCao) ? 1 : 0;
      // Thiếu dữ liệu thì chờ, không tự cho 0. Đúng là không có báo cáo thì nhập 0 ở ô điểm.
      if (!w) return { score: null, explain: 'Chưa đánh dấu ngày nào đã báo cáo' };
      return { score: r2(50 * (w + r / need.length)), explain: `Có báo cáo ${r}/${need.length} ngày phải cập nhật` };
    }
    case 'gio_log': {
      if (!need.length) return { score: null, explain: 'Chưa có ngày phải cập nhật' };
      const logged = new Set(d.gioLog.filter((w) => w.seconds > 0).map((w) => vnDay(w.started_at)));
      const h = need.filter((x) => logged.has(x)).length;
      return { score: r2((100 * h) / need.length), explain: `Có ghi giờ ${h}/${need.length} ngày phải cập nhật` };
    }
    case 'dung_han': {
      if (!due.length) return { score: null, explain: 'Chưa có mã nhóm 1 nào đến hạn trong tuần' };
      const t = due.filter(onTime).length;
      return { score: r2((100 * t) / due.length), explain: `Đúng hạn ${t}/${due.length} mã đến hạn` };
    }
    case 'khoi_luong': {
      const est = due.filter((v) => (v.original_estimate ?? 0) > 0);
      const plan = est.reduce((s, v) => s + v.original_estimate!, 0);
      if (!plan) return { score: null, explain: 'Chưa có mã đến hạn có giờ định mức' };
      const got = est.filter((v) => doneDay(v)).reduce((s, v) => s + v.original_estimate!, 0);
      return { score: r2((100 * got) / plan), explain: `Đã xong ${r2(got / 3600)}/${r2(plan / 3600)} giờ định mức của các mã đến hạn` };
    }
    case 'chat_luong': {
      const done = mine.filter((v) => inWeek(doneDay(v)));
      if (!done.length) return { score: null, explain: 'Chưa có sản phẩm nhóm 1 được đóng trong tuần' };
      const q = done.map((v) => d.ma.find((m) => m.issue_key === v.issue_key)!.chat_luong);
      const wait = q.filter((x) => x == null).length;
      if (wait) return { score: null, explain: `Chờ điểm nghiệm thu ${wait}/${done.length} sản phẩm` };
      return { score: r2(q.reduce<number>((s, x) => s + x!, 0) / q.length), explain: `Bình quân ${q.length} sản phẩm` };
    }
    case 'cham_cong': {
      // Ngày đồng bộ cuối còn dở nên chỉ xét các ngày trước đó. Nghỉ cả ngày có đơn thì bỏ khỏi mẫu số.
      const rows = d.cham.filter((c) => inWeek(c.day) && (!d.chamDen || c.day < d.chamDen))
        .filter((c) => !(c.excuse_am && c.excuse_pm && !c.in_am && !c.out_am && !c.in_pm && !c.out_pm));
      if (!rows.length) return { score: null, explain: 'Chưa có dữ liệu máy chấm công của tuần này' };
      const full = rows.filter((c) => ((c.in_am && c.out_am) || c.excuse_am) && ((c.in_pm && c.out_pm) || c.excuse_pm));
      const miss = rows.filter((c) => !full.includes(c)).map((c) => `${c.day.slice(8)}/${c.day.slice(5, 7)}`);
      return { score: r2((100 * full.length) / rows.length), explain: `Đủ lượt ${full.length}/${rows.length} ngày${miss.length ? `, thiếu lượt ngày ${miss.join(', ')}` : ''}` };
    }
  }
}

export function tinhTuan(d: DuLieu, week: string): KetQua {
  const vt = viTriOf(d.viTri, week);
  const over = addDays(week, 6) < d.today;
  const rows = d.khung.filter((k) => k.kind === 'chi_so').sort((a, b) => a.sort - b.sort).map((k): DongDiem => {
    const weight = Number(k.weights?.[vt] ?? 0);
    const entry = d.diem.find((x) => x.tuan === week && x.chi_so === k.key) ?? null;
    const auto: Auto = k.auto_rule && weight > 0 ? autoScore(k.auto_rule, d, week) : { score: null, explain: '' };
    const base = { key: k.key, code: k.code ?? k.key, title: k.title, nhom: k.nhom ?? '', weight, method: k.method, source: k.source, entry };
    if (weight <= 0) return { ...base, score: null, from: null, na: true, confirmed: true, explain: 'Trọng số 0% ở vị trí này' };
    if (entry?.khong_ap_dung) return { ...base, score: null, from: null, na: true, confirmed: !!entry.nguoi_xac_nhan, explain: 'Không áp dụng tuần này' };
    if (entry?.diem != null) return { ...base, score: cap(Number(entry.diem)), from: 'nhap', na: false, confirmed: !!entry.nguoi_xac_nhan, explain: auto.score != null ? `Tự nhập (web tự tính ${auto.score})` : 'Tự nhập' };
    return {
      ...base, score: auto.score == null ? null : cap(auto.score), from: auto.score == null ? null : 'tu_tinh', na: false,
      // Báo cáo và giờ log đọc thẳng từ Jira; chỉ số khác phải có người xác nhận mới coi là chốt.
      confirmed: auto.score != null && (k.auto_rule === 'bao_cao' || k.auto_rule === 'gio_log' || !!entry?.nguoi_xac_nhan),
      explain: auto.explain || 'Chờ người xác nhận',
    };
  });
  const app = rows.filter((r) => !r.na);
  const scored = app.filter((r) => r.score != null);
  const applicable = app.reduce((s, r) => s + r.weight, 0);
  const coverage = scored.reduce((s, r) => s + r.weight, 0);
  const total = coverage ? r2(scored.reduce((s, r) => s + r.score! * r.weight, 0) / coverage) : null;
  return { rows, total, coverage, applicable, final: over && app.length > 0 && rows.every((r) => r.confirmed && (r.na || r.score != null)) };
}

export type Muc = { label: string; tone: 'ok' | 'warn' | 'danger' };
export function mucOf(score: number, meta: Record<string, unknown> | undefined): Muc | null {
  const dat = Number(meta?.dat), nguyCo = Number(meta?.nguy_co);
  if (!(dat > 0) || !(nguyCo > 0)) return null;
  return score >= dat ? { label: 'Đạt', tone: 'ok' } : score >= nguyCo ? { label: 'Có nguy cơ', tone: 'warn' } : { label: 'Không đạt', tone: 'danger' };
}

// "75", "87,5" hoặc "3/4" (đã làm / kế hoạch) → điểm 0–100. null: để trống; undefined: sai.
export function docDiem(v: string): number | null | undefined {
  const t = v.trim().replace(/\s+/g, '').replace(/,/g, '.');
  if (!t) return null;
  const f = t.match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
  if (f) return Number(f[2]) > 0 ? r2(cap((100 * Number(f[1])) / Number(f[2]))) : undefined;
  const n = /^\d+(?:\.\d+)?$/.test(t) ? Number(t) : NaN;
  return n >= 0 && n <= 100 ? r2(n) : undefined;
}
