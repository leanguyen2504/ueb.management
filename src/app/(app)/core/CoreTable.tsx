'use client';

// Bảng Đăng ký CORE kèm cột "Tài liệu học phần": đề cương, slide... gắn bằng link Drive hoặc tải tệp lên.
// Tài liệu gắn theo mã học phần, nên các đợt của cùng một học phần thấy chung.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { DataTable } from '@/components/table/DataTable';
import { cellText, type Column, type Row } from '@/components/table/types';
import { FileLink } from '@/components/FileLink';
import { attachCoreFiles, deleteCoreFile, prepareCoreUpload, updateCoreFile } from '@/lib/core-files';
import { CORE_FILE_KINDS, coreFileHref, coreFileTitle, type CoreFile, type CoreFileKind } from '@/lib/core-file-kinds';

const MAX = 50 * 1024 * 1024;
const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv,.jpg,.jpeg,.png,.webp,.gif,.zip,.rar';
const URL_RE = /^https:\/\/\S+$/i;
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(n < 1024 * 1024 ? 2 : 1)} MB`;
const KIND_TONE: Record<CoreFileKind, string> = {
  de_cuong: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  slide: 'bg-gold-100 text-gold-600 dark:bg-gold-600/20 dark:text-gold-500',
  giao_trinh: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  bai_tap: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  de_thi: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300',
  khac: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

export function CoreTable({ columns, rows, files, courseOf, enabled }: {
  columns: Column[];
  rows: Row[];
  files: CoreFile[];
  // id dòng → { key: mã học phần, name: tên hiển thị }
  courseOf: Record<string, { key: string; name: string }>;
  enabled: boolean;
}) {
  const [editing, setEditing] = useState<{ key: string; name: string } | null>(null);
  const byCourse = new Map<string, CoreFile[]>();
  for (const f of files) byCourse.set(f.course_key, [...(byCourse.get(f.course_key) ?? []), f]);

  const render = {
    wave: (r: Row) => {
      const w = cellText(r.cells.wave);
      const { main, sub } = splitWave(w);
      return <span title={w}>{main}{sub && <span className="block text-xs muted">{sub}</span>}</span>;
    },
    lich: (r: Row) => {
      const c = courseOf[r.id];
      const t = cellText(r.cells.lich);
      return (
        <div className="flex flex-col items-start gap-1">
          {t && <span>{t}</span>}
          {c && <Link href={`/lich/ca-nhan?them=1&mon=${encodeURIComponent(c.key)}`} className="text-xs link">＋ Lịch</Link>}
        </div>
      );
    },
    files: (r: Row) => {
      const c = courseOf[r.id];
      if (!c) return null;
      const list = byCourse.get(c.key) ?? [];
      return (
        <div className="flex flex-col items-start gap-1">
          {list.map((f) => (
            <span key={f.id} className="flex max-w-full items-center gap-1.5">
              <span className={`chip shrink-0 !px-1.5 !py-0 text-[11px] ${KIND_TONE[f.kind]}`}>{CORE_FILE_KINDS[f.kind]}</span>
              <FileLink href={coreFileHref(f)} label={f.file_name || f.label} title={coreFileTitle(f)} className="link min-w-0 truncate">
                {f.file_path ? '📎 ' : '🔗 '}{coreFileTitle(f)}
              </FileLink>
            </span>
          ))}
          {enabled && (
            <button type="button" onClick={() => setEditing(c)} className="text-xs link">
              {list.length ? 'Sửa / thêm' : '＋ Đính kèm'}
            </button>
          )}
        </div>
      );
    },
  };

  return (
    <>
      <DataTable id="core-v2" columns={columns} rows={rows} render={render} exportName="dang-ky-core"
        empty="Chưa có đăng ký CORE nào được đồng bộ." />
      {editing && <FilesDialog course={editing} files={byCourse.get(editing.key) ?? []} onClose={() => setEditing(null)} />}
    </>
  );
}

// "Đợt 1 - Học kỳ I năm học 2026-2027" → dòng chính "Đợt 1", dòng phụ "HK I · 2026–2027".
function splitWave(w: string): { main: string; sub?: string } {
  const m = w.match(/^\s*(Đợt\s*\S+)\s*[-–:]\s*(.+)$/i);
  if (!m) return { main: w || '—' };
  const sub = m[2].replace(/Học kỳ/i, 'HK').replace(/\s*năm học\s*/i, ' · ').replace(/(\d{4})\s*-\s*(\d{4})/, '$1–$2').trim();
  return { main: m[1], sub };
}

function FilesDialog({ course, files, onClose }: { course: { key: string; name: string }; files: CoreFile[]; onClose: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [kind, setKind] = useState<CoreFileKind>('de_cuong');
  const [link, setLink] = useState('');
  const [label, setLabel] = useState('');
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);

  useEffect(() => {
    const d = dlg.current;
    if (d && !d.open) d.showModal();
  }, []);

  async function send(picked: File[], raw: string) {
    if (busy) return;
    setMsg(null);
    const parts = raw.trim().split(/\s+/).filter(Boolean);
    const links = parts.filter((p) => URL_RE.test(p));
    if (parts.length && links.length !== parts.length) { setMsg({ error: 'Link phải bắt đầu bằng https://, ví dụ https://drive.google.com/…' }); return; }
    const tooBig = picked.find((f) => f.size > MAX);
    if (tooBig) { setMsg({ error: `"${tooBig.name}" nặng ${mb(tooBig.size)}, quá 50 MB. Tệp lớn hãy để trên Drive rồi dán link.` }); return; }
    if (!picked.length && !links.length) return;
    try {
      const uploaded: { path: string; name: string; size: number }[] = [];
      if (picked.length) {
        setBusy(`Đang chuẩn bị ${picked.length} tệp…`);
        const prep = await prepareCoreUpload({ files: picked.map((f) => ({ name: f.name, size: f.size })) });
        if ('error' in prep) { setMsg({ error: prep.error }); return; }
        const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
        for (let i = 0; i < picked.length; i++) {
          setBusy(`Đang tải lên ${i + 1}/${picked.length}: ${picked[i].name}`);
          const { error } = await sb.storage.from('core-files').uploadToSignedUrl(prep.uploads[i].path, prep.uploads[i].token, picked[i], { contentType: picked[i].type || undefined });
          if (error) {
            setMsg({ error: /mime|type/i.test(error.message) ? `"${picked[i].name}": loại tệp này chưa được nhận (chỉ PDF, Word, Excel, PowerPoint, ảnh, CSV, ZIP, RAR).` : `Không tải được "${picked[i].name}": ${error.message}` });
            return;
          }
          uploaded.push({ path: prep.uploads[i].path, name: picked[i].name, size: picked[i].size });
        }
      }
      setBusy('Đang lưu…');
      const res = await attachCoreFiles({ course: course.key, kind, label: picked.length > 1 ? '' : label, files: uploaded, links });
      setMsg(res);
      if (res?.ok) { setLink(''); setLabel(''); router.refresh(); }
    } catch (e) {
      setMsg({ error: `Có lỗi khi tải lên: ${(e as Error).message}` });
    } finally {
      setBusy('');
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function remove(f: CoreFile) {
    if (!window.confirm(`Gỡ "${coreFileTitle(f)}" khỏi học phần này?${f.file_path ? ' Tệp đã tải lên sẽ bị xoá.' : ''}`)) return;
    setBusy('Đang gỡ…');
    const res = await deleteCoreFile(f.id);
    setBusy('');
    setMsg(res);
    if (res?.ok) router.refresh();
  }

  return (
    <dialog ref={dlg} onClose={onClose} onClick={(e) => e.target === dlg.current && dlg.current?.close()}
      aria-label={`Tài liệu học phần ${course.name}`}
      className="fixed inset-0 m-auto w-[min(640px,96vw)] max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-black/50 dark:bg-slate-900 dark:text-slate-100">
      <div className="flex items-start gap-2 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
        <div className="min-w-0 flex-1">
          <p className="text-xs muted">Tài liệu học phần</p>
          <h2 className="truncate font-semibold">{course.name}</h2>
        </div>
        <button type="button" onClick={() => dlg.current?.close()} className="rounded-lg px-2 py-1 text-lg leading-none hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Đóng">✕</button>
      </div>

      <div className="space-y-4 px-5 py-4">
        {files.length > 0 && (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {files.map((f) => <FileRow key={f.id} f={f} busy={!!busy} onRemove={() => remove(f)} onSaved={(m) => { setMsg(m); router.refresh(); }} />)}
          </ul>
        )}

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">Thêm tài liệu loại</span>
            <select value={kind} onChange={(e) => setKind(e.target.value as CoreFileKind)} className="input !w-auto !py-1.5" aria-label="Loại tài liệu">
              {Object.entries(CORE_FILE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_12rem]">
            <input value={link} onChange={(e) => setLink(e.target.value)} disabled={!!busy}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); send([], link); } }}
              placeholder="Dán link Google Drive, Docs, Slides…" aria-label="Link tài liệu" className="input !py-1.5" />
            <input value={label} onChange={(e) => setLabel(e.target.value)} disabled={!!busy} maxLength={300}
              placeholder="Tên hiển thị (không bắt buộc)" aria-label="Tên hiển thị" className="input !py-1.5" />
          </div>
          {link.trim() && <button type="button" disabled={!!busy} onClick={() => send([], link)} className="btn !py-1.5">Thêm link</button>}

          <div
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              const dropped = [...e.dataTransfer.files];
              send(dropped, dropped.length ? '' : e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain'));
            }}
            className={`rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors ${over ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/30' : 'border-slate-300 dark:border-slate-700'} ${busy ? 'opacity-70' : ''}`}>
            <p className="text-sm font-medium">{busy || 'Kéo thả tệp vào đây, hoặc'}</p>
            {!busy && <button type="button" onClick={() => fileInput.current?.click()} className="btn-secondary mt-2 !px-3 !py-1.5 text-sm">📎 Chọn tệp từ máy</button>}
            <p className="mt-2 text-xs muted">PDF, Word, Excel, PowerPoint, ảnh, ZIP · tối đa 50 MB mỗi tệp</p>
            <input ref={fileInput} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => send([...(e.target.files ?? [])], '')} />
          </div>
        </div>

        {msg?.error && <p role="alert" className="text-sm text-orange-700 dark:text-orange-300">{msg.error}</p>}
        {msg?.ok && <p role="status" className="text-sm text-green-700 dark:text-green-300">{msg.ok}</p>}
        <p className="text-xs muted">Tài liệu gắn theo học phần, nên mọi đợt đăng ký của học phần này đều thấy. Chỉ bạn xem được.</p>
      </div>
    </dialog>
  );
}

function FileRow({ f, busy, onRemove, onSaved }: { f: CoreFile; busy: boolean; onRemove: () => void; onSaved: (m: { ok?: string; error?: string }) => void }) {
  const [edit, setEdit] = useState(false);
  const [kind, setKind] = useState<CoreFileKind>(f.kind);
  const [label, setLabel] = useState(f.label ?? '');
  async function save() {
    const res = await updateCoreFile({ id: f.id, kind, label });
    onSaved(res ?? {});
    if (res?.ok) setEdit(false);
  }
  return (
    <li className="px-3 py-2">
      <div className="flex items-center gap-2">
        <span className={`chip shrink-0 !px-1.5 !py-0 text-[11px] ${KIND_TONE[f.kind]}`}>{CORE_FILE_KINDS[f.kind]}</span>
        <FileLink href={coreFileHref(f)} label={f.file_name || f.label} className="link min-w-0 flex-1 truncate">{f.file_path ? '📎 ' : '🔗 '}{coreFileTitle(f)}</FileLink>
        {f.file_size ? <span className="shrink-0 text-xs muted">{mb(f.file_size)}</span> : null}
        <button type="button" disabled={busy} onClick={() => setEdit(!edit)} className="shrink-0 text-xs link">{edit ? 'Đóng' : 'Sửa'}</button>
        <button type="button" disabled={busy} onClick={onRemove} className="shrink-0 text-xs text-orange-700 hover:underline dark:text-orange-300">Gỡ</button>
      </div>
      {edit && (
        <div className="mt-2 flex flex-wrap gap-2">
          <select value={kind} onChange={(e) => setKind(e.target.value as CoreFileKind)} className="input !w-auto !py-1" aria-label="Loại tài liệu">
            {Object.entries(CORE_FILE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={300} placeholder="Tên hiển thị" className="input min-w-0 flex-1 !py-1" aria-label="Tên hiển thị" />
          <button type="button" onClick={save} className="btn !py-1">Lưu</button>
        </div>
      )}
    </li>
  );
}
