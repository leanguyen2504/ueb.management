'use client';

// Danh bạ cán bộ: dữ liệu từ bảng staff_directory (chỉ người dùng đã đăng nhập đọc được).
// Đánh giá Công đoàn (staff_union_ratings) chỉ quản trị viên nhận được; người khác không thấy cột này.
import { useMemo, useState } from 'react';

export type StaffRow = {
  id: string; full_name: string; unit: string; work_status: string | null; staff_type: string | null;
  position: string | null; phone: string | null; email: string | null; source: string | null;
};
export type UnionRating = { staff_id: string; year: number; rating: string };

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const telHref = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`;

export function DanhBa({ rows, ratings }: { rows: StaffRow[]; ratings: UnionRating[] }) {
  const [q, setQ] = useState('');
  const [unit, setUnit] = useState('');
  const [type, setType] = useState('');
  const [onlyAway, setOnlyAway] = useState(false);

  const units = useMemo(() => [...new Set(rows.map((r) => r.unit))].sort((a, b) => a.localeCompare(b, 'vi')), [rows]);
  const types = useMemo(() => [...new Set(rows.map((r) => r.staff_type).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'vi')), [rows]);
  const ratingOf = useMemo(() => {
    const m = new Map<string, UnionRating>();
    for (const r of ratings) { const cur = m.get(r.staff_id); if (!cur || r.year > cur.year) m.set(r.staff_id, r); }
    return m;
  }, [ratings]);
  const ratingYear = ratings.length ? Math.max(...ratings.map((r) => r.year)) : null;

  const list = useMemo(() => {
    const k = norm(q.trim());
    return rows
      .filter((r) => !unit || r.unit === unit)
      .filter((r) => !type || r.staff_type === type)
      .filter((r) => !onlyAway || (r.work_status ?? '') !== 'Đang làm việc')
      .filter((r) => !k || norm([r.full_name, r.unit, r.email, r.phone, r.position, r.staff_type].filter(Boolean).join(' ')).includes(k)
        || (r.phone ?? '').replace(/\D/g, '').includes(q.replace(/\D/g, '') || '\u0000'));
  }, [rows, q, unit, type, onlyAway]);

  const groups = useMemo(() => {
    const m = new Map<string, StaffRow[]>();
    for (const r of list) m.set(r.unit, [...(m.get(r.unit) ?? []), r]);
    return [...m].sort((a, b) => a[0].localeCompare(b[0], 'vi'));
  }, [list]);

  if (!rows.length) return <div className="card text-sm muted">Chưa có dữ liệu hoặc bạn chưa có quyền xem.</div>;
  const source = rows.find((r) => r.source)?.source;

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <input className="input" placeholder="Tìm tên, email, số điện thoại, chức vụ…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex flex-wrap items-center gap-2">
          <select className="input !w-auto" value={unit} onChange={(e) => setUnit(e.target.value)} aria-label="Đơn vị">
            <option value="">Mọi đơn vị ({units.length})</option>
            {units.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
          <select className="input !w-auto" value={type} onChange={(e) => setType(e.target.value)} aria-label="Đối tượng">
            <option value="">Mọi đối tượng</option>
            {types.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <label className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={onlyAway} onChange={(e) => setOnlyAway(e.target.checked)} />Chỉ người không đang làm việc tại Trường
          </label>
        </div>
        <p className="text-xs muted">
          {list.length} / {rows.length} cán bộ.{source ? ` Nguồn: ${source}.` : ''} Thông tin liên hệ lưu hành nội bộ, không chia sẻ ra ngoài.
          {ratingYear && ' Cột Công đoàn chỉ quản trị viên nhìn thấy.'}
        </p>
      </div>

      {groups.map(([g, items]) => (
        <section key={g} className="card overflow-x-auto">
          <h3 className="mb-2 text-sm font-semibold">{g} <span className="font-normal muted">({items.length})</span></h3>
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs muted dark:border-slate-700">
                <th className="py-1.5 pr-3 font-medium">Họ và tên</th>
                <th className="py-1.5 pr-3 font-medium">Đối tượng, chức vụ</th>
                <th className="py-1.5 pr-3 font-medium">Điện thoại</th>
                <th className="py-1.5 pr-3 font-medium">Email</th>
                {ratingYear && <th className="py-1.5 font-medium">Công đoàn {ratingYear}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="py-1.5 pr-3">
                    <b>{r.full_name}</b>
                    {r.work_status && r.work_status !== 'Đang làm việc' && (
                      <span className="ml-1.5 rounded-full bg-orange-50 px-2 py-0.5 text-xs text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">{r.work_status}</span>
                    )}
                  </td>
                  <td className="py-1.5 pr-3">
                    {r.position && <div>{r.position}</div>}
                    <div className="text-xs muted">{r.staff_type}</div>
                  </td>
                  <td className="py-1.5 pr-3 tabular-nums whitespace-nowrap">{r.phone ? <a className="link" href={telHref(r.phone)}>{r.phone}</a> : <span className="muted">—</span>}</td>
                  <td className="py-1.5 pr-3">{r.email ? <a className="link break-all" href={`mailto:${r.email}`}>{r.email}</a> : <span className="muted">—</span>}</td>
                  {ratingYear && <td className="py-1.5 whitespace-nowrap">{ratingOf.get(r.id)?.rating ?? <span className="muted">—</span>}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      {!groups.length && <div className="card text-sm muted">Không tìm thấy.</div>}
    </div>
  );
}
