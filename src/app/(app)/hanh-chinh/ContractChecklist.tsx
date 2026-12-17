'use client';

import { useState } from 'react';
import { CONTRACT_DOCS, CONTRACT_NOTES, CONTRACT_PDF, CONTRACT_TIERS, tierFor } from './ho-so-hop-dong';

const fmt = (n: number) => n.toLocaleString('vi-VN');

function Cell({ v }: { v: boolean | string }) {
  if (v === true) return <span className="font-semibold text-emerald-600 dark:text-emerald-400" aria-label="Bắt buộc">✓</span>;
  if (v === false) return <span className="muted" aria-label="Không cần">–</span>;
  return <span className="text-xs font-medium text-gold-600 dark:text-gold-500">{v}</span>;
}

export function ContractChecklist() {
  const [raw, setRaw] = useState('');
  const [cash, setCash] = useState(false);
  const value = Number(raw.replace(/\D/g, '')) || 0;
  const tier = raw ? tierFor(value, cash) : undefined;
  const col = tier ? CONTRACT_TIERS.indexOf(tier) : -1;
  const needed = col >= 0 ? CONTRACT_DOCS.filter((d) => d.cells[col] !== false) : [];

  return (
    <div className="space-y-5">
      <section className="card">
        <h3 className="font-semibold">Tra nhanh: hợp đồng của tôi cần những giấy tờ gì?</h3>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block muted">Giá trị hợp đồng (đồng)</span>
            <input
              inputMode="numeric"
              className="input !w-56"
              placeholder="Ví dụ 15.000.000"
              value={raw ? fmt(value) : ''}
              onChange={(e) => setRaw(e.target.value)}
            />
          </label>
          <div className="flex gap-1.5 text-sm" role="radiogroup" aria-label="Hình thức thanh toán">
            {[false, true].map((c) => (
              <button
                key={String(c)}
                type="button"
                role="radio"
                aria-checked={cash === c}
                onClick={() => setCash(c)}
                className={`rounded-full border px-3 py-1 ${cash === c ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 dark:border-slate-700'}`}
              >
                {c ? 'Tiền mặt' : 'Chuyển khoản'}
              </button>
            ))}
          </div>
        </div>
        {raw && !tier && (
          <p className="mt-3 text-sm text-orange-700 dark:text-orange-400">
            Từ 100 triệu đồng trở lên không thuộc hướng dẫn này: hỏi Phòng KH-TC hoặc làm theo quy định đấu thầu.
          </p>
        )}
        {tier && (
          <div className="mt-4">
            <div className="text-sm">
              <b>{tier.label}</b> · {tier.range} · {tier.pay}: cần <b>{needed.length}</b> loại giấy tờ
            </div>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
              {needed.map((d) => (
                <li key={d.name}>
                  {d.name}
                  {typeof d.cells[col] === 'string' && <span className="text-gold-600 dark:text-gold-500"> ({d.cells[col] as string})</span>}
                  {d.name.startsWith('Hóa đơn') && (
                    <div className="text-xs muted">
                      {tier.cash ? 'Xuất trước khi mua hoặc đúng ngày sử dụng dịch vụ, mua bán.' : 'Có thể xuất sau ngày mua bán, theo ngày bàn giao hoặc nghiệm thu.'}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <section className="card overflow-x-auto">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Bảng thành phần hồ sơ theo mốc giá trị</h3>
          <a href={CONTRACT_PDF} target="_blank" rel="noreferrer" className="link text-sm">Xem hướng dẫn gốc của Phòng KH-TC (PDF) ↗</a>
        </div>
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-700">
              <th className="py-2 pr-3 text-left font-medium muted">Giấy tờ</th>
              {CONTRACT_TIERS.map((t, i) => (
                <th key={t.key} className={`px-2 py-2 text-center font-medium ${i === col ? 'bg-brand-50 dark:bg-brand-600/20' : ''}`}>
                  <div>{t.range}</div>
                  <div className="text-xs font-normal muted">{t.pay}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CONTRACT_DOCS.map((d) => (
              <tr key={d.name} className="border-b border-slate-100 align-top dark:border-slate-800">
                <td className="py-2 pr-3">
                  {d.name}
                  {d.note && <div className="text-xs muted">{d.note}</div>}
                </td>
                {d.cells.map((v, i) => (
                  <td key={i} className={`px-2 py-2 text-center ${i === col ? 'bg-brand-50 dark:bg-brand-600/20' : ''}`}><Cell v={v} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs muted">✓ bắt buộc · – không cần · chữ vàng: số lượng hoặc điều kiện.</p>
      </section>

      <section className="card">
        <h3 className="mb-2 font-semibold">Lưu ý chung</h3>
        <ul className="list-disc space-y-1.5 pl-5 text-sm">
          {CONTRACT_NOTES.map((n) => <li key={n}>{n}</li>)}
        </ul>
      </section>
    </div>
  );
}
