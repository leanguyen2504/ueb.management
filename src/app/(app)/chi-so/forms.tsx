'use client';
import { useActionState, useState, useTransition } from 'react';
import { FormMessage, keepOnError, type FormState } from '@/components/FormMessage';
import { SubmitButton } from '@/components/SubmitButton';
import { NHOM_MA, VI_TRI, type Diem, type MaJira } from '@/lib/chi-so';
import { luuDiem, luuMa, luuNgay, luuTienDo, luuViTri } from './actions';

const F = 'block text-xs muted';
const I = 'input mt-0.5 py-1.5';

export function DiemForm({ tuan, chiSo, entry }: { tuan: string; chiSo: string; entry: Diem | null }) {
  const [state, action] = useActionState(luuDiem, null);
  return (
    <form action={action} onReset={keepOnError} key={JSON.stringify(entry)} className="mt-2 grid gap-2 sm:grid-cols-2">
      <input type="hidden" name="tuan" value={tuan} /><input type="hidden" name="chi_so" value={chiSo} />
      <label className={F}>Điểm (0–100) hoặc đã làm/kế hoạch<input name="diem" className={I} defaultValue={entry?.diem ?? ''} placeholder="75 hoặc 3/4" maxLength={20} /></label>
      <label className={F}>Người xác nhận<input name="nguoi_xac_nhan" className={I} defaultValue={entry?.nguoi_xac_nhan ?? ''} maxLength={200} placeholder="Để trống nếu chưa ai xác nhận" /></label>
      <label className={F}>Link minh chứng<input name="minh_chung" type="url" className={I} defaultValue={entry?.minh_chung ?? ''} maxLength={1000} /></label>
      <label className={F}>Ghi chú<input name="ghi_chu" className={I} defaultValue={entry?.ghi_chu ?? ''} maxLength={1000} /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="kad" defaultChecked={entry?.khong_ap_dung} /> Không áp dụng tuần này</label>
      <div className="flex justify-end"><SubmitButton className="btn-secondary py-1.5">Lưu</SubmitButton></div>
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
    </form>
  );
}

export function NgayChips({ days }: { days: { day: string; label: string; yeuCau: boolean; daBaoCao: boolean; log: boolean; future: boolean }[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<FormState>(null);
  const save = (d: string, a: boolean, b: boolean) => start(async () => { const r = await luuNgay(d, a, b); setMsg(r?.error ? r : null); });
  return (
    <div className={pending ? 'opacity-60' : ''}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {days.map((d) => (
          <fieldset key={d.day} disabled={pending} className={`rounded-xl border border-slate-200 p-2 text-xs dark:border-slate-700 ${d.yeuCau ? '' : 'bg-slate-50 dark:bg-slate-800/50'}`}>
            <legend className="px-1 font-semibold">{d.label}</legend>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={d.yeuCau} onChange={(e) => save(d.day, e.target.checked, d.daBaoCao)} /> Phải cập nhật</label>
            <label className="mt-1 flex items-center gap-1.5"><input type="checkbox" checked={d.daBaoCao} disabled={d.future} onChange={(e) => save(d.day, d.yeuCau, e.target.checked)} /> Đã báo cáo</label>
            <div className="mt-1 muted">{d.log ? '✓ Có giờ log' : d.future ? 'Chưa đến' : 'Chưa có giờ log'}</div>
          </fieldset>
        ))}
      </div>
      <FormMessage state={msg} />
    </div>
  );
}

// Nhãn thang điểm đọc từ gv_khung (nội dung nội bộ), dạng {"100": "…"}.
export type Nhan = Record<string, string>;
const opt = (n: Nhan, v: string) => (n[v] ? `${v} · ${n[v]}` : v);

export function MaForm({ issueKey, ma, nhan }: { issueKey: string; ma: MaJira | null; nhan: Nhan }) {
  const [state, action] = useActionState(luuMa, null);
  return (
    <form action={action} onReset={keepOnError} key={JSON.stringify(ma)} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="issue_key" value={issueKey} />
      <select name="nhom" aria-label={`Nhóm chỉ số của ${issueKey}`} className="input w-auto py-1" defaultValue={ma?.nhom ?? ''}>
        <option value="">Chưa phân nhóm</option>
        {Object.entries(NHOM_MA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <select name="chat_luong" aria-label={`Điểm chất lượng của ${issueKey}`} className="input w-auto py-1" defaultValue={ma?.chat_luong ?? ''}>
        <option value="">Chờ nghiệm thu</option>
        {['100', '75', '50', '0'].map((v) => <option key={v} value={v}>{opt(nhan, v)}</option>)}
      </select>
      <input name="nguoi_nghiem_thu" aria-label={`Người nghiệm thu ${issueKey}`} className="input w-40 py-1" defaultValue={ma?.nguoi_nghiem_thu ?? ''} placeholder="Người nghiệm thu" maxLength={200} />
      <SubmitButton className="btn-secondary px-3 py-1">Lưu</SubmitButton>
      {state?.error ? <FormMessage state={state} /> : state?.ok && <span role="status" className="text-xs text-green-700 dark:text-green-300">{state.ok}</span>}
    </form>
  );
}

export type TienDo = { muc: string; trang_thai: 'chua' | 'dang_lam' | 'da_co'; muc_do: number | null; han: string | null; minh_chung: string | null; ghi_chu: string | null };

export function TienDoForm({ muc, row, nhan }: { muc: string; row: TienDo | null; nhan?: Nhan }) {
  const [state, action] = useActionState(luuTienDo, null);
  return (
    <form action={action} onReset={keepOnError} key={JSON.stringify(row)} className="mt-2 grid gap-2 sm:grid-cols-2">
      <input type="hidden" name="muc" value={muc} />
      <label className={F}>Tình trạng<select name="trang_thai" className={I} defaultValue={row?.trang_thai ?? 'chua'}><option value="chua">Chưa có</option><option value="dang_lam">Đang làm</option><option value="da_co">Đã có</option></select></label>
      {nhan && <label className={F}>Mức tự đánh giá<select name="muc_do" className={I} defaultValue={row?.muc_do ?? ''}><option value="">Chưa đánh giá</option>{['0', '1', '2', '3', '4'].map((v) => <option key={v} value={v}>{opt(nhan, v)}</option>)}</select></label>}
      <label className={F}>Hạn hoàn thành<input name="han" type="date" className={I} defaultValue={row?.han ?? ''} /></label>
      <label className={F}>Link minh chứng<input name="minh_chung" type="url" className={I} defaultValue={row?.minh_chung ?? ''} maxLength={1000} /></label>
      <label className={F}>Ghi chú<input name="ghi_chu" className={I} defaultValue={row?.ghi_chu ?? ''} maxLength={1000} /></label>
      <div className="flex items-end justify-end"><SubmitButton className="btn-secondary py-1.5">Lưu</SubmitButton></div>
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
    </form>
  );
}

export function ViTriForm({ today }: { today: string }) {
  const [state, action] = useActionState(luuViTri, null);
  return (
    <form action={action} onReset={keepOnError} className="mt-2 flex flex-wrap items-end gap-2">
      <label className={F}>Vị trí<select name="vi_tri" className={I} defaultValue="tro_giang">{Object.entries(VI_TRI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className={F}>Có hiệu lực từ<input name="tu_ngay" type="date" className={I} defaultValue={today} required /></label>
      <SubmitButton className="btn-secondary py-1.5">Lưu vị trí</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
