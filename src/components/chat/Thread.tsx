'use client';

// Một hội thoại: các tin, tệp, khung nhận tài liệu và ô soạn tin.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Icon } from '@/components/NavLinks';
import { FileLink } from '@/components/FileLink';
import { fmtDate, fmtTime, vnDay } from '@/lib/format';
import { CHAT_ACCEPT, chatDb, chatError, checkFiles, onChat, rpc, saveToSpace, uploadTo, type ChatMessage, type ChatRow } from '@/lib/chat-client';
import { personName, SpacePicker } from './dialogs';

const PAGE = 60;
const size = (n: number | null) => (n == null ? '' : n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes('Files');
const small = 'rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800 hover:border-brand-600 hover:text-brand-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-brand-300 dark:hover:text-brand-300';

function linkify(text: string): ReactNode {
  return text.split(/(https?:\/\/[^\s<>"]+)/g).map((p, i) => (i % 2 ? <FileLink key={i} href={p} className="break-all underline">{p}</FileLink> : <Fragment key={i}>{p}</Fragment>));
}

export function Thread({ me, row, onBack, onChanged, onGone }: { me: string; row: ChatRow; onBack: () => void; onChanged: () => void; onGone: () => void }) {
  const id = row.thread_id;
  const router = useRouter();
  const [msgs, setMsgs] = useState<ChatMessage[] | null>(null);
  const [older, setOlder] = useState(false);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [note, setNote] = useState<{ error?: string; ok?: ReactNode } | null>(null);
  const [saving, setSaving] = useState<ChatMessage | null>(null);
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState('');
  const [over, setOver] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true); // đang ở cuối thì tin mới tự cuộn xuống; đang đọc tin cũ thì giữ nguyên
  const fail = (e: unknown) => setNote({ error: chatError(e) });

  const fetchPage = useCallback(async (before?: string) => {
    let q = chatDb().from('chat_messages').select('*').eq('thread_id', id).order('created_at', { ascending: false }).limit(PAGE);
    if (before) q = q.lt('created_at', before);
    const { data, error } = await q.returns<ChatMessage[]>();
    if (error) throw error;
    return (data ?? []).reverse();
  }, [id]);

  const read = useCallback(() => {
    if (document.visibilityState === 'visible') rpc('chat_mark_read', { p_thread: id }).then(onChanged, () => {});
  }, [id, onChanged]);

  // Ghép tin vào danh sách theo mã, luôn giữ đúng thứ tự thời gian.
  const merge = useCallback((rows: ChatMessage[]) => setMsgs((old) => {
    const map = new Map((old ?? []).map((m) => [m.id, m]));
    rows.forEach((m) => map.set(m.id, m));
    return [...map.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
  }), []);

  useEffect(() => {
    let on = true;
    const load = (first: boolean) => fetchPage().then((rows) => {
      if (!on) return;
      merge(rows);
      if (first) setOlder(rows.length === PAGE);
      read();
    }).catch((e) => { if (on) { setMsgs((m) => m ?? []); fail(e); } });
    load(true);
    chatDb().from('chat_members').select('user_id').eq('thread_id', id).then(async ({ data }) => {
      const ids = (data ?? []).map((m) => m.user_id as string);
      const { data: ps } = await chatDb().from('profiles').select('id, full_name, email').in('id', ids);
      if (on) setNames(new Map((ps ?? []).map((p) => [p.id as string, personName(p as { full_name: string; email: string })])));
    });
    const off = onChat((m) => {
      if (!m) load(false);
      else if (m.thread_id === id) { merge([m]); if (m.sender_id !== me) read(); }
    });
    return () => { on = false; off(); };
  }, [id, me, fetchPage, merge, read]);

  useEffect(() => { if (stick.current && box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs]);

  async function loadOlder() {
    if (!msgs?.length) return;
    try {
      const h = box.current!.scrollHeight;
      const rows = await fetchPage(msgs[0].created_at);
      stick.current = false;
      merge(rows);
      setOlder(rows.length === PAGE);
      requestAnimationFrame(() => { if (box.current) box.current.scrollTop += box.current.scrollHeight - h; });
    } catch (e) { fail(e); }
  }

  function addFiles(list: File[]) {
    const next = [...files, ...list];
    const bad = checkFiles(next);
    if (bad) setNote({ error: bad });
    else { setNote(null); setFiles(next); }
    if (input.current) input.current.value = '';
  }

  async function post(values: Partial<ChatMessage>) {
    const { data, error } = await chatDb().from('chat_messages').insert({ thread_id: id, ...values }).select('*').single<ChatMessage>();
    if (error) throw error;
    stick.current = true;
    merge([data]);
  }

  async function send() {
    const body = text.trim();
    if (busy || (!body && !files.length)) return;
    setNote(null);
    setBusy('Đang gửi…');
    let left = files;
    try {
      if (body) { await post({ body }); setText(''); }
      for (const f of files) {
        setBusy(`Đang gửi tệp: ${f.name}`);
        const up = await uploadTo('chat-files', `${id}/${me}`, f);
        try { await post({ file_path: up.path, file_name: up.name, file_size: up.size }); } catch (e) {
          await chatDb().storage.from('chat-files').remove([up.path]);
          throw e;
        }
        left = left.slice(1);
        setFiles(left); // tệp nào gửi xong thì bỏ ra, lỗi giữa chừng bấm Gửi lại không bị gửi trùng
      }
      onChanged();
    } catch (e) { fail(e); } finally {
      setBusy('');
      area.current?.focus();
    }
  }

  async function recall(m: ChatMessage) {
    if (!confirm(m.req_status ? 'Đóng khung nhận tài liệu này? Người kia sẽ không thả tệp vào được nữa.' : 'Thu hồi tin này? Mọi người trong hội thoại sẽ thấy "Tin nhắn đã thu hồi".')) return;
    try {
      const path = await rpc<string | null>('chat_recall', { p_message: m.id });
      if (path) await chatDb().storage.from('chat-files').remove([path]);
      merge([{ ...m, recalled_at: new Date().toISOString(), body: null, file_path: null, file_name: null, req_status: null }]);
      onChanged();
    } catch (e) { fail(e); }
  }

  async function dropInto(m: ChatMessage, list: File[]) {
    const bad = checkFiles(list);
    if (bad) throw new Error(bad);
    const done = [];
    for (const f of list) done.push(await uploadTo('group-files', `${m.req_group}/${m.id}`, f));
    await rpc('chat_drop_files', { p_message: m.id, p_files: done });
    merge([{ ...m, req_status: 'xong', req_by: me, req_at: new Date().toISOString(), req_files: done.map((f) => f.name) }]);
    onChanged();
  }

  const act = async (ask: string, fn: string) => {
    if (!confirm(ask)) return;
    try { await rpc(fn, { p_thread: id }); onGone(); } catch (e) { fail(e); }
  };
  const title = row.kind === 'group' ? row.title : row.other_name;

  return (
    <div className="relative flex h-full min-h-0 flex-col"
      onDragOver={(e) => { if (hasFiles(e)) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={(e) => { if (hasFiles(e)) { e.preventDefault(); setOver(false); addFiles([...e.dataTransfer.files]); } }}>
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-800">
        <button type="button" onClick={onBack} className="rounded-lg px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Quay lại danh sách">←</button>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate font-semibold">{title}</p>
          {row.kind === 'group' && <p className="truncate text-xs muted">{[...names.values()].join(', ')}</p>}
        </div>
        <details className="relative">
          <summary className="cursor-pointer list-none rounded-lg px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Tùy chọn hội thoại">⋯</summary>
          <div className="menu">
            <button type="button" className="menu-item" onClick={() => act('Xóa hội thoại khỏi danh sách của bạn? Người kia vẫn thấy bình thường. Có tin mới thì hội thoại hiện lại.', 'chat_clear')}>Xóa hội thoại phía tôi</button>
            {row.kind === 'group' && <button type="button" className="menu-item" onClick={() => act('Rời nhóm chat này?', 'chat_leave')}>Rời nhóm chat</button>}
          </div>
        </details>
      </div>

      <div ref={box} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3" aria-live="polite"
        onScroll={(e) => { const b = e.currentTarget; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 60; }}>
        {older && <p className="text-center"><button type="button" onClick={loadOlder} className="link text-xs">Xem tin cũ hơn</button></p>}
        {!msgs && <p className="py-6 text-center text-sm muted">Đang tải…</p>}
        {msgs && !msgs.length && <p className="py-6 text-center text-sm muted">Chưa có tin nhắn. Gõ lời chào, hoặc kéo tệp thả vào đây.</p>}
        {msgs?.map((m, i) => {
          const mine = m.sender_id === me;
          const day = vnDay(m.created_at);
          return (
            <Fragment key={m.id}>
              {(i === 0 || vnDay(msgs[i - 1].created_at) !== day) && <p className="py-1 text-center text-[11px] muted">{day === vnDay() ? 'Hôm nay' : fmtDate(day)}</p>}
              <div className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`} data-tin={m.id}>
                {row.kind === 'group' && !mine && <span className="mb-0.5 px-1 text-[11px] muted">{names.get(m.sender_id) ?? 'Người dùng'}</span>}
                {m.recalled_at ? <p className="rounded-2xl border border-dashed border-slate-300 px-3 py-1.5 text-sm italic muted dark:border-slate-700">Tin nhắn đã thu hồi</p>
                  : m.req_status ? <RequestCard m={m} mine={mine} who={names.get(m.sender_id) ?? title ?? ''} by={names.get(m.req_by ?? '') ?? ''} onDrop={dropInto} />
                    : m.file_path ? (
                      <div className="max-w-[85%] rounded-2xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                        <FileLink href={`/tin-nhan/tep?p=${encodeURIComponent(m.file_path)}`} label={m.file_name} className="flex items-center gap-2 text-sm font-medium hover:underline">
                          <Icon name="clip" className="h-4 w-4" /><span className="min-w-0 break-words">{m.file_name}</span><span className="shrink-0 text-xs font-normal muted">{size(m.file_size)}</span>
                        </FileLink>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <button type="button" className={small} onClick={() => setSaving(m)}>Lưu vào không gian</button>
                          <a className={small} href={`/tin-nhan/tep?p=${encodeURIComponent(m.file_path)}&tai=1`}>Tải về</a>
                        </div>
                      </div>
                    ) : <p className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-1.5 text-sm ${mine ? 'bg-brand-600 text-white dark:bg-brand-300 dark:text-brand-900' : 'bg-slate-100 dark:bg-slate-800'}`}>{linkify(m.body ?? '')}</p>}
                <span className="mt-0.5 px-1 text-[11px] muted">
                  {fmtTime(m.created_at)}
                  {mine && !m.recalled_at && m.req_status !== 'xong' && <> · <button type="button" className="hover:underline" onClick={() => recall(m)}>{m.req_status ? 'Đóng khung' : 'Thu hồi'}</button></>}
                </span>
              </div>
            </Fragment>
          );
        })}
      </div>

      {note?.error && <p role="alert" className="px-3 py-1.5 text-sm text-orange-700 dark:text-orange-300">{note.error}</p>}
      {note?.ok && <p role="status" className="px-3 py-1.5 text-sm text-green-700 dark:text-green-300">{note.ok}</p>}
      <form className="border-t border-slate-200 p-3 dark:border-slate-800" onSubmit={(e) => { e.preventDefault(); send(); }}>
        {files.length > 0 && (
          <ul className="mb-2 flex flex-wrap gap-1.5">
            {files.map((f, i) => (
              <li key={i} className="chip max-w-full"><span className="truncate">{f.name}</span>
                {!busy && <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Bỏ ${f.name}`}>✕</button>}</li>
            ))}
          </ul>
        )}
        <textarea ref={area} value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={4000} className="input resize-none" aria-label="Tin nhắn"
          placeholder="Nhập tin nhắn… (Enter để gửi, Shift+Enter xuống dòng)"
          onPaste={(e) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); addFiles(f); } }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        <div className="mt-2 flex items-center gap-1.5">
          <button type="button" disabled={!!busy} className={small} onClick={() => input.current?.click()}><span className="flex items-center gap-1"><Icon name="clip" className="h-4 w-4" />Gửi tệp</span></button>
          <button type="button" disabled={!!busy} className={small} onClick={() => setAsking(true)} title="Người kia thả tệp vào khung là tệp tự vào đúng không gian bạn chọn">
            <span className="flex items-center gap-1"><Icon name="inbox" className="h-4 w-4" />Xin tài liệu</span>
          </button>
          <span className="min-w-0 flex-1 truncate text-right text-xs muted">{busy}</span>
          <button className="btn px-3 py-1.5" disabled={!!busy || (!text.trim() && !files.length)}>Gửi</button>
        </div>
        <input ref={input} type="file" multiple accept={CHAT_ACCEPT} className="hidden" aria-label="Chọn tệp để gửi" onChange={(e) => addFiles([...(e.target.files ?? [])])} />
      </form>
      {over && <div className="pointer-events-none absolute inset-2 grid place-items-center rounded-2xl border-2 border-dashed border-brand-600 bg-brand-50/90 text-sm font-semibold text-brand-700 dark:bg-brand-900/90 dark:text-brand-100">Thả tệp để gửi vào hội thoại</div>}

      {saving && (
        <SpacePicker title="Lưu vào không gian" intro={`"${saving.file_name}" sẽ nằm trong mục Tài liệu của không gian bạn chọn, không cần tải xuống.`}
          field={{ label: 'Tên tài liệu', value: (saving.file_name ?? '').replace(/\.[A-Za-z0-9]{1,6}$/, ''), max: 200 }} submit="Lưu vào" onClose={() => setSaving(null)}
          onSubmit={async (s, label) => {
            await saveToSpace(saving, s.id, label);
            setNote({ ok: <>Đã lưu vào <Link href={`/nhom/${s.id}?tab=tai-lieu`} className="link">{s.name}</Link>.</> });
            router.refresh();
          }} />
      )}
      {asking && (
        <SpacePicker title="Xin tài liệu" intro="Chọn sẵn nơi lưu. Người kia chỉ cần thả tệp vào khung, tệp tự vào mục Tài liệu của không gian đó rồi khung khóa lại. Người kia thấy tên không gian nhưng không xem được bên trong."
          field={{ label: 'Bạn cần tài liệu gì? (không bắt buộc)', value: '', max: 500 }} submit="Gửi khung nhận vào" onClose={() => setAsking(false)}
          onSubmit={async (s, body) => {
            await rpc('chat_request_files', { p_thread: id, p_group: s.id, p_note: body });
            stick.current = true;
            merge(await fetchPage());
            onChanged();
          }} />
      )}
    </div>
  );
}

function RequestCard({ m, mine, who, by, onDrop }: { m: ChatMessage; mine: boolean; who: string; by: string; onDrop: (m: ChatMessage, files: File[]) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [err, setErr] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const done = m.req_status === 'xong';
  async function take(files: File[]) {
    if (!files.length || busy) return;
    setBusy(true);
    setErr('');
    try { await onDrop(m, files); } catch (e) { setErr(chatError(e)); } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }
  return (
    <div className="w-[min(100%,340px)] rounded-2xl border border-gold-500 bg-gold-50 p-3 text-sm dark:bg-slate-900">
      <p className="flex items-center gap-1.5 font-semibold"><Icon name={done ? 'lock' : 'inbox'} className="h-4 w-4" />{done ? 'Đã nhận tài liệu, khung đã khóa' : mine ? 'Bạn đang xin tài liệu' : `${who} xin tài liệu`}</p>
      {m.body && <p className="mt-1 whitespace-pre-wrap break-words">{m.body}</p>}
      <p className="mt-1 text-xs muted">Lưu vào: {mine && m.req_group ? <Link href={`/nhom/${m.req_group}?tab=tai-lieu`} className="link">{m.req_dest}</Link> : <strong>{m.req_dest}</strong>}</p>
      {done && (
        <>
          <ul className="mt-2 list-inside list-disc break-words">{(m.req_files ?? []).map((n, i) => <li key={i}>{n}</li>)}</ul>
          <p className="mt-1 text-xs muted">{by || 'Người dùng'} gửi lúc {m.req_at ? `${fmtTime(m.req_at)} ${fmtDate(vnDay(m.req_at))}` : ''}</p>
        </>
      )}
      {!done && mine && <p className="mt-2 text-xs muted">Đang chờ người kia thả tệp.</p>}
      {!done && !mine && (
        <button type="button" disabled={busy} onClick={() => input.current?.click()}
          onDragOver={(e) => { if (hasFiles(e)) { e.preventDefault(); e.stopPropagation(); setOver(true); } }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { if (hasFiles(e)) { e.preventDefault(); e.stopPropagation(); setOver(false); take([...e.dataTransfer.files]); } }}
          className={`mt-2 w-full rounded-xl border-2 border-dashed px-3 py-5 text-center ${over ? 'border-brand-600 bg-brand-50 dark:bg-brand-900' : 'border-slate-300 bg-white hover:border-brand-600 dark:border-slate-600 dark:bg-slate-950'}`}>
          <span className="block font-medium">{busy ? 'Đang gửi…' : 'Thả tệp vào đây hoặc bấm để chọn'}</span>
          <span className="block text-xs muted">Gửi một lần, xong là khung khóa lại</span>
        </button>
      )}
      <input ref={input} type="file" multiple accept={CHAT_ACCEPT} className="hidden" aria-label="Chọn tài liệu để nộp vào khung" onChange={(e) => take([...(e.target.files ?? [])])} />
      {err && <p role="alert" className="mt-1.5 text-orange-700 dark:text-orange-300">{err}</p>}
    </div>
  );
}
