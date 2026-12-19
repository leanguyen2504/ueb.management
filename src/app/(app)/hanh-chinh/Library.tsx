'use client';

// Thư viện hành chính: dữ liệu lấy từ bảng hc_library (chỉ người dùng đã đăng nhập đọc được).
import { useMemo, useState } from 'react';

export type LibRow = {
  id: string; kind: string; nhom: string | null; so: string | null; ngay: string | null; don_vi: string | null;
  tieu_de: string; ghi_chu: string | null; url: string | null; hieu_luc: string | null; che_do: boolean | null; nguon: string | null; sort: number;
};

const KINDS: { key: string; label: string; hint: string }[] = [
  { key: 'van_ban', label: 'Văn bản quy định', hint: 'Quyết định, hướng dẫn, quy chế của Trường, theo lĩnh vực.' },
  { key: 'bieu_mau', label: 'Biểu mẫu', hint: 'Mẫu kèm theo văn bản: mở file gốc, xem đúng trang ghi bên dưới.' },
  { key: 'ghi_nho', label: 'Cần nhớ', hint: 'Định mức, mốc thời gian, chính sách cán bộ cần biết.' },
  { key: 'he_thong', label: 'Phần mềm, tra cứu', hint: 'Các hệ thống dùng hằng ngày và trang tra cứu.' },
  { key: 'lien_he', label: 'Liên hệ', hint: 'Đầu mối và lãnh đạo các đơn vị.' },
];

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

export function Library({ rows }: { rows: LibRow[] }) {
  const [kind, setKind] = useState('van_ban');
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const k = norm(q.trim());
    return rows
      .filter((r) => (k ? true : r.kind === kind))
      .filter((r) => !k || norm([r.so, r.tieu_de, r.nhom, r.ghi_chu, r.don_vi].filter(Boolean).join(' ')).includes(k))
      .sort((a, b) => a.kind.localeCompare(b.kind) || (a.nhom ?? '').localeCompare(b.nhom ?? '', 'vi') || a.sort - b.sort);
  }, [rows, kind, q]);
  const groups = useMemo(() => {
    const m = new Map<string, LibRow[]>();
    for (const r of list) {
      const g = q.trim() ? `${KINDS.find((x) => x.key === r.kind)?.label} · ${r.nhom ?? 'Khác'}` : r.nhom ?? 'Khác';
      m.set(g, [...(m.get(g) ?? []), r]);
    }
    return [...m];
  }, [list, q]);
  const cur = KINDS.find((x) => x.key === kind)!;

  if (!rows.length) return <div className="card text-sm muted">Chưa có dữ liệu hoặc bạn chưa có quyền xem.</div>;

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <input className="input" placeholder="Tìm số văn bản, tên, đơn vị… (ví dụ: 2825, chấm công, nghỉ việc)" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {KINDS.map((k) => (
            <button key={k.key} type="button" role="tab" aria-selected={!q && kind === k.key} onClick={() => { setKind(k.key); setQ(''); }}
              className={`rounded-full border px-3 py-1 text-sm ${!q && kind === k.key ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 hover:border-brand-300 dark:border-slate-700'}`}>
              {k.label} <span className="opacity-70">({rows.filter((r) => r.kind === k.key).length})</span>
            </button>
          ))}
        </div>
        <p className="text-xs muted">{q ? `${list.length} kết quả trong mọi mục.` : cur.hint} Tài liệu lưu hành nội bộ (nguồn: Phòng TCNS), không chia sẻ ra ngoài.</p>
      </div>

      {groups.map(([g, items]) => (
        <section key={g} className="card">
          <h3 className="mb-2 text-sm font-semibold">{g}</h3>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((r) => (
              <li key={r.id} className="py-2 text-sm">
                {r.kind === 'lien_he' ? (
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span><b>{r.tieu_de}</b>{r.so && <span className="muted"> · {r.so}</span>}</span>
                    <span className="tabular-nums">
                      {r.ghi_chu && <span className="mr-3">{r.ghi_chu}</span>}
                      {r.url && <a className="link" href={r.url}>{r.url.replace(/^mailto:/, '')}</a>}
                    </span>
                  </div>
                ) : (
                  <>
                    <div>
                      {r.so && <span className="mr-1.5 font-semibold">{r.so}</span>}
                      {r.ngay && <span className="mr-1.5 muted">({r.ngay})</span>}
                      {r.url ? <a className="link" href={r.url} target="_blank" rel="noreferrer">{r.tieu_de} ↗</a> : <span>{r.tieu_de}</span>}
                      {r.kind === 'van_ban' && !r.url && <span className="ml-1.5 text-xs text-orange-700 dark:text-orange-400">(chưa có link)</span>}
                      {r.che_do && <span className="ml-1.5 rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-600 dark:bg-brand-600/20 dark:text-brand-300">Chế độ chính sách</span>}
                    </div>
                    {r.ghi_chu && <div className="mt-0.5 text-xs muted">{r.ghi_chu}</div>}
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!groups.length && <div className="card text-sm muted">Không tìm thấy.</div>}
    </div>
  );
}
