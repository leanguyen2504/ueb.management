'use client';

// Lưu đồ quy trình: mỗi bước là một ô nối bằng mũi tên, bấm vào ô để xem chi tiết và biểu mẫu.
//
// Cách vẽ suy ra từ dữ liệu bước (xem kiểu Step trong quy-trinh.ts):
// - `only` (chỉ áp dụng khi…) vẽ thành ô rẽ nhánh Có / Không; các bước liền nhau cùng điều kiện dùng chung một ô.
// - `phase` có số đầu dòng ("1. …") là các giai đoạn nối tiếp nhau; không có số là các luồng riêng
//   (ví dụ "Báo cáo viên" và "Thỉnh giảng học phần"), mỗi luồng có điểm bắt đầu và kết thúc riêng.
// - Giai đoạn chỉ để tra cứu (bảng tra, xử lý sai sót…) không nối mũi tên, xếp thành danh sách ở cuối.
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import type { FormRef, Step } from './quy-trinh';

type Item = { step: Step; no: number };
type Segment = { only?: string; items: Item[] };
type Phase = { name?: string; items: Item[] };

const REFERENCE = /bảng tra|chi tiết từng|xử lý thế nào/i;

// Trong CSDL có bước ghi only = true: điều kiện nằm ở ô thời hạn (ví dụ "Khi cần ký số").
const condition = (s: Step) => (s.only ? (String(s.only) === 'true' ? s.when ?? 'Khi cần' : s.only) : undefined);

function toPhases(steps: Step[]): Phase[] {
  const out: Phase[] = [];
  steps.forEach((step, i) => {
    const last = out[out.length - 1];
    if (last && (!step.phase || last.name === step.phase)) last.items.push({ step, no: i + 1 });
    else out.push({ name: step.phase, items: [{ step, no: i + 1 }] });
  });
  return out;
}

function toSegments(items: Item[]): Segment[] {
  const out: Segment[] = [];
  for (const it of items) {
    const only = condition(it.step);
    const last = out[out.length - 1];
    if (last && last.only === only) last.items.push(it);
    else out.push({ only, items: [it] });
  }
  return out;
}

export function Flowchart({ steps }: { steps: Step[] }) {
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const toggle = (no: number) => setOpen((cur) => {
    const next = new Set(cur);
    if (!next.delete(no)) next.add(no);
    return next;
  });
  if (!steps.length) return <p className="text-sm muted">Chưa có bước nào.</p>;

  const phases = toPhases(steps);
  const refs = phases.filter((p) => p.name && REFERENCE.test(p.name));
  const main = phases.filter((p) => !refs.includes(p));
  const separate = main.length > 1 && main.every((p) => p.name && !/^\d/.test(p.name));
  const flows = separate ? main.map((p) => [p]) : main.length ? [main] : [];
  const allOpen = open.size === steps.length;
  const node = (it: Item, lookup = false) => <StepNode key={it.no} lookup={lookup} item={it} open={open.has(it.no)} onToggle={() => toggle(it.no)} />;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm muted">Bấm vào từng ô để xem cách làm, hồ sơ và biểu mẫu.</p>
        <button type="button" className="btn-secondary !px-3 !py-1.5" onClick={() => setOpen(allOpen ? new Set() : new Set(steps.map((_, i) => i + 1)))}>
          {allOpen ? 'Thu gọn tất cả' : 'Mở tất cả các bước'}
        </button>
      </div>

      <div className="space-y-8">
        {flows.map((flow, i) => (
          <div key={i} className="mx-auto max-w-2xl">
            {separate && <h3 className="mb-3 font-semibold">{flow[0].name}</h3>}
            <Row><Terminal>Bắt đầu</Terminal></Row>
            {flow.map((p, j) => (
              <div key={j}>
                {p.name && !separate && (
                  <>
                    <Row><Arrow /></Row>
                    <Row><h3 className="rounded-lg bg-brand-100 px-3 py-1.5 text-center text-sm font-semibold text-brand-700 dark:bg-brand-300/15 dark:text-brand-100">{p.name}</h3></Row>
                  </>
                )}
                {toSegments(p.items).map((seg) => (seg.only
                  ? <Branch key={seg.items[0].no} only={seg.only}>{seg.items.map((it) => <div key={it.no}><Arrow />{node(it)}</div>)}</Branch>
                  : seg.items.map((it) => <Row key={it.no}><Arrow />{node(it)}</Row>)
                ))}
              </div>
            ))}
            <Row><Arrow /><Terminal>Hoàn thành</Terminal></Row>
          </div>
        ))}

        {refs.map((p) => (
          <section key={p.name} className="mx-auto max-w-2xl border-t border-slate-200 pt-5 dark:border-slate-700">
            <h3 className="font-semibold">{p.name}</h3>
            <p className="mb-3 text-xs muted">Phần tra cứu, không phải bước làm theo thứ tự.</p>
            <div className="space-y-2">{p.items.map((it) => node(it, true))}</div>
          </section>
        ))}
      </div>
    </div>
  );
}

const LINE = 'border-slate-400 dark:border-slate-500';

// Mọi ô nằm ở cột trái; lề phải 3rem để dành cho đường "Không" đi vòng.
function Row({ children }: { children: ReactNode }) {
  return <div className="pr-12">{children}</div>;
}

function Arrow() {
  return (
    <div className="relative mx-auto h-8 w-px bg-slate-400 dark:bg-slate-500">
      <span aria-hidden="true" className={`absolute bottom-0.5 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b-2 border-r-2 ${LINE}`} />
    </div>
  );
}

function Terminal({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-fit rounded-full bg-slate-700 px-5 py-1.5 text-sm font-semibold text-white dark:bg-slate-200 dark:text-slate-900">{children}</div>;
}

function Branch({ only, children }: { only: string; children: ReactNode }) {
  const hex = '[clip-path:polygon(1.75rem_0,calc(100%-1.75rem)_0,100%_50%,calc(100%-1.75rem)_100%,1.75rem_100%,0_50%)]';
  return (
    <div>
      <Row><Arrow /></Row>
      <div className="relative pr-12">
        {/* Hai lớp cùng hình để có viền, vì clip-path cắt mất border. */}
        <div className={`bg-gold-500 p-[1.5px] ${hex}`}>
          <div className={`bg-gold-50 px-9 py-3 text-center text-sm dark:bg-[#2f2614] ${hex}`}>
            <div className="text-xs font-semibold text-gold-600 dark:text-gold-500">Có thuộc trường hợp này không?</div>
            <div className="mt-0.5 font-medium">{only}</div>
          </div>
        </div>
        <span aria-hidden="true" className={`absolute bottom-0 right-3 top-1/2 w-9 rounded-tr-lg border-r border-t ${LINE}`} />
        <span className="absolute bottom-[calc(50%+2px)] right-0 text-xs font-semibold text-slate-600 dark:text-slate-300">Không</span>
      </div>
      <div className="relative pr-12">
        <span aria-hidden="true" className={`absolute inset-y-0 right-3 border-r ${LINE}`} />
        <div className="relative">
          <span className="absolute left-[calc(50%+0.5rem)] top-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">Có</span>
          {children}
        </div>
      </div>
      {/* Đường "Không" nhập lại vào luồng chính. */}
      <div className="relative h-5 pr-12" aria-hidden="true">
        <div className="mx-auto h-full w-px bg-slate-400 dark:bg-slate-500" />
        <span className={`absolute left-[calc(50%-1.5rem)] right-3 top-0 h-full rounded-br-lg border-b border-r ${LINE}`} />
        <span className={`absolute -bottom-1 left-[calc(50%-1.1rem)] h-2 w-2 rotate-45 border-b-2 border-l-2 ${LINE}`} />
      </div>
    </div>
  );
}

function StepNode({ item: { step: s, no }, open, onToggle, lookup }: { item: Item; open: boolean; onToggle: () => void; lookup?: boolean }) {
  const only = condition(s);
  const id = `buoc-${no}`;
  const has = s.detail?.length || s.docs?.length || s.forms?.length || s.next;
  const head = (
    <>
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${only ? 'bg-gold-600' : 'bg-brand-600'}`}>{no}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{s.title}</span>
        {/* Phần tra cứu không có ô rẽ nhánh nên ghi điều kiện ngay trong ô. */}
        {lookup && only && <span className="mt-1 block text-xs muted">Áp dụng: {only}</span>}
        {(s.who || s.when) && (
          <span className="mt-1 block space-y-0.5 text-xs muted">
            {s.who && <span className="block">Người làm: <b className="font-medium text-slate-700 dark:text-slate-300">{s.who}</b></span>}
            {s.when && <span className="block">Thời hạn: <b className="font-medium text-orange-700 dark:text-orange-400">{s.when}</b></span>}
          </span>
        )}
        {(only || !!s.docs?.length || !!s.forms?.length) && (
          <span className="mt-2 flex flex-wrap gap-1.5">
            {only && <span className="chip !bg-gold-100 !text-gold-600 dark:!bg-gold-600/20 dark:!text-gold-500">Khi phát sinh</span>}
            {!!s.docs?.length && <span className="chip">{s.docs.length} hồ sơ</span>}
            {!!s.forms?.length && <span className="chip !bg-brand-50 !text-brand-600 dark:!bg-brand-600/20 dark:!text-brand-300">{s.forms.length} biểu mẫu, liên kết</span>}
          </span>
        )}
      </span>
    </>
  );
  return (
    <div className={`rounded-xl border bg-white dark:bg-slate-900 ${open ? 'border-brand-600 shadow-md dark:border-brand-300' : only ? 'border-dashed border-gold-500' : 'border-slate-300 dark:border-slate-700'}`}>
      {has ? (
        <button type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={onToggle} className="flex w-full items-start gap-3 rounded-xl p-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800">
          {head}
          <svg aria-hidden="true" viewBox="0 0 20 20" className={`mt-1 h-4 w-4 shrink-0 fill-none stroke-current stroke-2 text-slate-500 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}><path d="m5 7.5 5 5 5-5" /></svg>
        </button>
      ) : <div className="flex items-start gap-3 p-3">{head}</div>}
      {has && open && (
        <div id={id} className="space-y-4 border-t border-slate-200 p-4 text-sm dark:border-slate-700">
          {!!s.detail?.length && (
            <Part title="Cách làm"><ul className="list-disc space-y-1 pl-5">{s.detail.map((d, i) => <li key={i}>{d}</li>)}</ul></Part>
          )}
          {!!s.docs?.length && (
            <Part title="Hồ sơ cần có">
              <ul className="list-disc space-y-1 pl-5">{s.docs.map((d, i) => <li key={i}>{d}</li>)}</ul>
            </Part>
          )}
          {!!s.forms?.length && <Part title="Biểu mẫu, tệp tham khảo"><FormLinks forms={s.forms} /></Part>}
          {s.next && <Part title="Chuyển bước khi"><p className="text-emerald-700 dark:text-emerald-400">{s.next}</p></Part>}
        </div>
      )}
    </div>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <div><h4 className="mb-1.5 text-xs font-semibold muted">{title}</h4>{children}</div>;
}

// Nhãn cho biết bấm vào sẽ nhận được gì.
function formKind(href: string): string {
  if (/\.docx?$/i.test(href)) return 'Tải Word';
  if (/\.xlsx?$/i.test(href)) return 'Tải Excel';
  if (/\.pdf$/i.test(href)) return 'PDF';
  if (href.startsWith('/soan-thao')) return 'Điền trên web';
  if (href.startsWith('/hanh-chinh')) return 'Xem quy trình';
  if (href.startsWith('/')) return 'Mở trang';
  if (/^https?:\/\/(drive|docs)\.google\.com\//.test(href)) return 'Google Drive';
  return 'Trang ngoài';
}

export function FormLinks({ forms }: { forms: FormRef[] }) {
  return (
    <ul className="space-y-1.5">
      {forms.map((f) => {
        // Tệp trong public/ (có đuôi) mở thẻ mới, trang trong web chuyển ngay tại chỗ.
        const inside = f.href.startsWith('/') && !/\.\w{2,5}$/.test(f.href);
        const cls = 'flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-brand-300 hover:text-brand-600 dark:border-slate-700 dark:hover:text-brand-300';
        const body = (
          <>
            <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0 fill-none stroke-current text-brand-600 [stroke-width:1.5] dark:text-brand-300"><path d="M5 2.5h6.5L15.5 6.5v11H5zM11.5 2.5v4h4M7.5 10.5h5M7.5 13.5h5" /></svg>
            <span className="flex min-w-0 flex-1 flex-col gap-x-3 sm:flex-row sm:items-center sm:justify-between">
              <span>{f.label}{f.note && <span className="muted"> ({f.note})</span>}</span>
              <span className="shrink-0 text-xs muted">{formKind(f.href)}{!inside && <span aria-hidden="true"> ↗</span>}</span>
            </span>
          </>
        );
        return (
          <li key={f.href + f.label}>
            {inside ? <Link href={f.href} className={cls}>{body}</Link> : <a href={f.href} target="_blank" rel="noreferrer" className={cls}>{body}</a>}
          </li>
        );
      })}
    </ul>
  );
}
