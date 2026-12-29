import Link from 'next/link';
import { addDays, fmtDate, vnDay, weekdayShort } from '@/lib/format';
import { VI_TRI, mucOf, ngayOf, tinhTuan, viTriOf, weekDays, type DuLieu, type Khung, type Muc } from '@/lib/chi-so';
import { DiemForm, MaForm, NgayChips, TienDoForm, ViTriForm, type Nhan, type TienDo } from './forms';

const TONE: Record<Muc['tone'], string> = {
  ok: 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300',
  warn: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  danger: 'bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
};
const LINE = 'border-t border-slate-200 dark:border-slate-700';
const Badge = ({ m }: { m: Muc | null }) => m && <span className={`chip ${TONE[m.tone]}`}>{m.label}</span>;
const STATE = { chua: 'Chưa có', dang_lam: 'Đang làm', da_co: 'Đã có' } as const;
const num = (n: number) => String(n).replace('.', ',');

export type Issue = DuLieu['viec'][number] & { url: string | null; ai: string | null };

export function WeekView({ d, week, weeks, issues }: { d: DuLieu; week: string; weeks: string[]; issues: Issue[] }) {
  const khung = d.khung.find((k) => k.kind === 'khung');
  const kq = tinhTuan(d, week);
  const vt = viTriOf(d.viTri, week);
  const logged = new Set(d.gioLog.filter((w) => w.seconds > 0).map((w) => vnDay(w.started_at)));
  const groups = [...new Set(kq.rows.map((r) => r.nhom))];
  const names = (khung?.meta.nhom ?? {}) as Record<string, string>;
  const label = (w: string) => `${fmtDate(w).slice(0, 5)}–${fmtDate(addDays(w, 6)).slice(0, 5)}`;
  const waiting = kq.rows.filter((r) => !r.na && !(r.score != null && r.confirmed));
  return (
    <>
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Chọn tuần">
        {weeks.map((w) => <Link key={w} href={`/chi-so?tuan=${w}`} aria-current={w === week ? 'page' : undefined} className={`chip px-3 py-1 ${w === week ? 'bg-brand-600 text-white dark:bg-brand-300 dark:text-brand-900' : ''}`}>{label(w)}</Link>)}
      </nav>

      <section className="card mb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">{kq.final ? 'Điểm tuần' : 'Điểm tạm tính'} {fmtDate(week)} – {fmtDate(addDays(week, 6))}</h2>
            <div className="mt-1 flex items-center gap-3"><span className="text-3xl font-semibold tabular-nums">{kq.total == null ? '–' : num(kq.total)}</span>{kq.final && kq.total != null ? <Badge m={mucOf(kq.total, khung?.meta)} /> : <span className="chip">Chưa xếp mức</span>}</div>
            <p className="mt-1 text-sm muted">Vị trí: {VI_TRI[vt]}. Đã có điểm cho {kq.coverage}/{kq.applicable}% trọng số áp dụng{waiting.length ? `; còn ${waiting.length} chỉ số chờ dữ liệu hoặc xác nhận (${waiting.map((r) => r.code).join(', ')})` : ''}.</p>
          </div>
          <details className="text-sm"><summary className="cursor-pointer muted">Đổi vị trí</summary><ViTriForm today={d.today} /></details>
        </div>
      </section>

      <section className="card mb-4">
        <h2 className="mb-2 text-sm font-semibold">Điểm theo chỉ số</h2>
        {groups.map((g) => {
          const rs = kq.rows.filter((r) => r.nhom === g);
          return (
            <div key={g} className="mb-3">
              <h3 className="flex justify-between gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-semibold dark:bg-slate-800"><span>{names[g] ?? `Nhóm ${g}`}</span><span className="tabular-nums">{rs.reduce((s, r) => s + r.weight, 0)}%</span></h3>
              {rs.map((r) => (
                <details key={r.key} className={`${LINE} px-3 py-2 first-of-type:border-t-0`}>
                  <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className="min-w-0 flex-1 basis-60"><span className="font-medium">{r.code !== g && `${r.code}. `}{r.title}</span><span className="block text-xs muted">{r.explain}{r.from === 'tu_tinh' && !r.confirmed ? ' · tạm tính, chờ xác nhận' : ''}{r.entry?.ghi_chu ? ` · ${r.entry.ghi_chu}` : ''}</span></span>
                    <span className="w-12 text-right text-xs muted tabular-nums">{r.weight}%</span>
                    <span className="w-14 text-right font-semibold tabular-nums">{r.na ? 'KAD' : r.score == null ? '–' : num(r.score)}</span>
                    <span className="w-24 text-right">{r.score != null ? <Badge m={mucOf(r.score, khung?.meta)} /> : !r.na && <span className="chip">Chờ</span>}</span>
                  </summary>
                  {r.method && <p className="mt-2 text-xs muted"><b>Cách tính:</b> {r.method}</p>}
                  {r.source && <p className="mt-1 text-xs muted"><b>Nguồn:</b> {r.source}</p>}
                  {r.entry?.minh_chung && <p className="mt-1 text-xs"><a className="underline" href={r.entry.minh_chung} target="_blank" rel="noopener noreferrer">Mở minh chứng ↗</a></p>}
                  {r.weight > 0 && <DiemForm tuan={week} chiSo={r.key} entry={r.entry} />}
                </details>
              ))}
            </div>
          );
        })}
      </section>

      <section className="card mb-4">
        <h2 className="mb-2 text-sm font-semibold">Ngày báo cáo kết quả và ghi giờ</h2>
        <NgayChips days={weekDays(week).map((x) => { const n = ngayOf(d, x); return { day: x, label: `${weekdayShort(x)} ${fmtDate(x).slice(0, 5)}`, yeuCau: n.yeuCau, daBaoCao: n.daBaoCao, log: logged.has(x), future: x > d.today }; })} />
        <p className="mt-2 text-xs muted">Bỏ tích “Phải cập nhật” cho ngày nghỉ phép, nghỉ lễ. Chỉ tích “Đã báo cáo” khi báo cáo có kết quả công việc.</p>
      </section>

      <section className="card mb-4">
        <h2 className="mb-1 text-sm font-semibold">Mã Jira trong tuần</h2>
        <p className="mb-2 text-xs muted">Mỗi mã chỉ thuộc một nhóm để không tính trùng. Mã nhóm 1 dùng để tính đúng hạn, chất lượng, khối lượng. Điểm chất lượng nhập theo ý kiến người nghiệm thu; kết luận của bot chỉ để tham khảo.</p>
        {!issues.length && <p className="text-sm muted">Không có mã nào đến hạn, hoàn thành hay ghi giờ trong tuần này.</p>}
        {issues.map((i) => {
          const done = i.status_category === 'done';
          const late = !done && i.due_date && i.due_date < d.today;
          return (
            <div key={i.issue_key} className={`${LINE} py-2 text-sm`}>
              <div>{i.url ? <a className="font-semibold underline" href={i.url} target="_blank" rel="noopener noreferrer">{i.issue_key}</a> : <b>{i.issue_key}</b>} {i.summary}</div>
              <div className="mb-1.5 text-xs muted">
                Hạn {fmtDate(i.due_date) || 'chưa có'} · {done ? `xong ${i.resolved_at ? fmtDate(vnDay(i.resolved_at)) : ''}` : late ? <b className="text-orange-700 dark:text-orange-300">quá hạn, chưa đóng</b> : 'chưa đóng'}{i.ai ? ` · Bot: ${i.ai}` : ''}
              </div>
              <MaForm issueKey={i.issue_key} ma={d.ma.find((m) => m.issue_key === i.issue_key) ?? null} nhan={(khung?.meta.chat_luong ?? {}) as Nhan} />
            </div>
          );
        })}
      </section>

      <section className="card mb-4 overflow-x-auto">
        <h2 className="mb-2 text-sm font-semibold">Tiến triển qua các tuần</h2>
        <table className="table">
          <thead><tr><th>Tuần</th><th>Vị trí</th><th>Điểm</th><th>Trọng số đã có điểm</th><th>Mức</th></tr></thead>
          <tbody>{weeks.map((w) => { const k = w === week ? kq : tinhTuan(d, w); return <tr key={w}><td className="whitespace-nowrap">{label(w)}</td><td>{VI_TRI[viTriOf(d.viTri, w)]}</td><td className="tabular-nums">{k.total == null ? '–' : num(k.total)}</td><td className="tabular-nums">{k.coverage}/{k.applicable}%</td><td>{k.final && k.total != null ? <Badge m={mucOf(k.total, khung?.meta)} /> : 'Chưa xếp mức'}</td></tr>; })}</tbody>
        </table>
      </section>
    </>
  );
}

export function RoadmapView({ khung, tienDo, viTri }: { khung: Khung[]; tienDo: TienDo[]; viTri: keyof typeof VI_TRI }) {
  const dk = khung.filter((k) => k.kind === 'dieu_kien').sort((a, b) => a.sort - b.sort);
  const nl = khung.filter((k) => k.kind === 'nang_luc').sort((a, b) => a.sort - b.sort);
  const mucDo = (khung.find((k) => k.kind === 'khung')?.meta.muc_do ?? {}) as Nhan;
  const of = (k: string) => tienDo.find((t) => t.muc === k) ?? null;
  const Info = ({ t }: { t: TienDo | null }) => <span className="block text-xs muted">{[t?.han && `Hạn ${fmtDate(t.han)}`, t?.ghi_chu].filter(Boolean).join(' · ')}{t?.minh_chung && <> <a className="underline" href={t.minh_chung} target="_blank" rel="noopener noreferrer">Minh chứng ↗</a></>}</span>;
  const State = ({ t }: { t: TienDo | null }) => <span className={`chip ${t?.trang_thai === 'da_co' ? TONE.ok : t?.trang_thai === 'dang_lam' ? TONE.warn : ''}`}>{STATE[t?.trang_thai ?? 'chua']}</span>;
  return (
    <>
      {[...new Set(dk.map((k) => k.nhom))].map((g) => {
        const list = dk.filter((k) => k.nhom === g);
        const now = list.some((k) => k.meta.tu === viTri);
        return (
          <details key={g} open={now} className="card mb-4">
            <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm font-semibold"><span>{g}</span>{now && <span className="chip bg-brand-100 text-brand-700 dark:bg-brand-300/15 dark:text-brand-100">Bước hiện tại</span>}<span className="ml-auto tabular-nums muted">{list.filter((k) => of(k.key)?.trang_thai === 'da_co').length}/{list.length} đã có</span></summary>
            <div className="mt-2">{list.map((k) => (
              <details key={k.key} className={`${LINE} py-2 text-sm`}><summary className="flex cursor-pointer items-center gap-2"><span className="min-w-0 flex-1">{k.title}<Info t={of(k.key)} /></span><State t={of(k.key)} /></summary><TienDoForm muc={k.key} row={of(k.key)} /></details>
            ))}</div>
          </details>
        );
      })}
      {nl.length > 0 && (
        <section className="card mb-4">
          <h2 className="text-sm font-semibold">Cụm năng lực</h2>
          <p className="mb-2 mt-1 text-xs muted">GĐ 1–4 là mức yêu cầu của từng giai đoạn. Mức tự đánh giá không thay kết luận của Khoa/Viện.</p>
          {nl.map((k) => {
            const t = of(k.key);
            return (
              <details key={k.key} className={`${LINE} py-2 text-sm`}>
                <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1"><span className="min-w-0 flex-1 basis-52"><b>{k.code}.</b> {k.title}<Info t={t} /></span>
                  <span className="text-xs muted tabular-nums">{((k.meta.gd as string[] | undefined) ?? []).map((v, i) => `GĐ${i + 1}: ${v}`).join(' · ')}</span>
                  <span className="chip">{t?.muc_do == null ? 'Chưa đánh giá' : `Mức ${t.muc_do}`}</span></summary>
                <TienDoForm muc={k.key} row={t} nhan={mucDo} />
              </details>
            );
          })}
        </section>
      )}
    </>
  );
}
