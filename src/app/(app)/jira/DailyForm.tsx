'use client';

// Nhập giờ làm thật cho phần còn thiếu trong ngày và soạn báo cáo ngày để dán vào Jira. Không ghi gì lên Jira.
import { useEffect, useState } from 'react';
import { fmtDate } from '@/lib/format';
import { fmtHours } from '@/lib/jira/report';
import { jiraTime, reportText, type DailyDraft, type Suggestion } from '@/lib/jira/daily';

const WHO_KEY = 'ueb-bao-cao-ngay-nguoi-nhan';
type Item = Suggestion & { href: string | null };

const parse = (v: string | undefined) => {
  const n = Number((v ?? '').trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 24) : 0;
};

export function DailyForm({ draft, items, logged, target, reportKey, reportHref }: {
  draft: DailyDraft; items: Item[]; logged: number; target: number; reportKey: string | null; reportHref: string | null;
}) {
  const [val, setVal] = useState<Record<string, string>>({});
  const [who, setWho] = useState('');
  const [edited, setEdited] = useState<string | null>(null);
  const [copied, setCopied] = useState<'ok' | 'loi' | null>(null);
  useEffect(() => {
    try { setWho(localStorage.getItem(WHO_KEY) ?? ''); } catch { /* trình duyệt chặn lưu */ }
  }, []);

  const extra = items.map((i) => ({ key: i.key, title: i.title, hours: parse(val[i.key]) }));
  const total = Math.round((logged + extra.reduce((s, e) => s + e.hours, 0)) * 100) / 100;
  const gap = Math.round((target - total) * 100) / 100;
  const text = edited ?? reportText(draft, extra, who);
  const suggested = items.filter((i) => i.hours > 0);
  const short = Math.round((target - logged - suggested.reduce((s, i) => s + i.hours, 0)) * 100) / 100;

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="card min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-semibold">Giờ chưa log</h2>
            <p className="mt-0.5 text-xs muted">Nhập giờ bạn làm thật cho từng mã rồi ghi lên Jira. {target > 0 && `Số mờ là gợi ý để đủ ${fmtHours(target)} giờ, không vượt giờ ước tính còn lại của mã.`}</p>
          </div>
          {suggested.length > 0 && (
            <button type="button" className="btn-secondary !px-3 !py-1.5 text-xs" onClick={() => setVal(Object.fromEntries(suggested.map((i) => [i.key, String(i.hours).replace('.', ',')])))}>Điền gợi ý</button>
          )}
        </div>
        {items.length === 0 ? <p className="mt-3 text-sm muted">Không có mã nào đang mở.</p> : (
          <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((i) => {
              const h = parse(val[i.key]);
              return (
                <li key={i.key} className="flex items-center gap-3 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2">
                      {i.href ? <a className="link whitespace-nowrap" href={i.href} target="_blank" rel="noreferrer">{i.key}</a> : <span className="font-medium">{i.key}</span>}
                      {i.commented && <span className="chip">Có bình luận trong ngày</span>}
                    </div>
                    <p className="truncate" title={i.title}>{i.title}</p>
                    <p className="text-xs muted">
                      {i.remaining == null ? 'Chưa có giờ ước tính' : `Còn ${fmtHours(i.remaining)} giờ ước tính`}{i.due && ` · hạn ${fmtDate(i.due)}`}
                    </p>
                  </div>
                  <div className="w-24 shrink-0 text-right">
                    <input className="input !px-2 !py-1.5 text-right tabular-nums" inputMode="decimal" aria-label={`Giờ làm thật cho ${i.key}`}
                      placeholder={i.hours ? fmtHours(i.hours) : '0'} value={val[i.key] ?? ''} onChange={(e) => setVal((v) => ({ ...v, [i.key]: e.target.value }))} />
                    {h > 0 && <span className="text-xs tabular-nums muted" title="Nhập vào ô Time Spent khi log work trên Jira">Jira: {jiraTime(h)}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p role="status" className={`mt-3 rounded-xl px-3 py-2 text-sm ${gap < 0 ? 'bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-300' : 'bg-slate-50 dark:bg-slate-800/40'}`}>
          Tổng <b className="tabular-nums">{fmtHours(total)}{target > 0 && `/${fmtHours(target)}`} giờ</b>
          {target === 0 ? '. Ngày này không tính chỉ tiêu.' : gap > 0 ? `, còn thiếu ${fmtHours(gap)} giờ.` : gap < 0 ? `, vượt ${fmtHours(-gap)} giờ.` : ', đủ.'}
          {short > 0 && ` Các mã đang mở không gợi ý hết được ${fmtHours(short)} giờ; nếu bạn đã làm việc khác thì tạo mã cho việc đó.`}
        </p>
      </section>

      <section className="card flex min-w-0 flex-col">
        <h2 className="font-semibold">Bản nháp báo cáo</h2>
        <p className="mt-0.5 text-xs muted">
          Kiểm tra, bổ sung kết quả rồi chép vào bình luận của {reportKey ? (reportHref ? <a className="link" href={reportHref} target="_blank" rel="noreferrer">{reportKey}</a> : <b>{reportKey}</b>) : 'mã báo cáo hằng ngày'} trên Jira.
        </p>
        <label className="mt-3 block">
          <span className="label">Gửi đến (tên đăng nhập Jira)</span>
          <input className="input" value={who} autoCapitalize="none" spellCheck={false}
            onChange={(e) => { setWho(e.target.value); try { localStorage.setItem(WHO_KEY, e.target.value); } catch { /* bỏ qua */ } }} />
        </label>
        <label className="mt-3 flex flex-1 flex-col">
          <span className="label">Nội dung</span>
          <textarea className="input min-h-80 flex-1 leading-relaxed" value={text} onChange={(e) => { setEdited(e.target.value); setCopied(null); }} />
        </label>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied('ok'), () => setCopied('loi'))}>Chép báo cáo</button>
          {edited !== null && <button type="button" className="btn-secondary" onClick={() => setEdited(null)}>Soạn lại từ số liệu</button>}
          <span role="status" className="text-sm muted">{copied === 'ok' ? 'Đã chép.' : copied === 'loi' ? 'Không chép được, hãy bôi đen nội dung rồi chép.' : edited !== null ? 'Đã sửa tay, không tự cập nhật theo giờ nhập.' : ''}</span>
        </div>
      </section>
    </div>
  );
}
