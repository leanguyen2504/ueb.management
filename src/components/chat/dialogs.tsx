'use client';

// Các hộp thoại của Tin nhắn: chọn người, và chọn không gian lưu tài liệu.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Avatar } from '@/components/Avatar';
import { boDau as fold } from '@/lib/fold';
import { chatDb, chatError, rpc, type ChatPerson, type ChatSpace } from '@/lib/chat-client';

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current!.open) ref.current!.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()} aria-label={title}
      className="fixed inset-0 m-auto hidden max-h-[88dvh] w-[min(520px,94vw)] flex-col overflow-hidden rounded-2xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-black/50 open:flex dark:bg-slate-900 dark:text-slate-100">
      <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <h2 className="min-w-0 flex-1 font-semibold">{title}</h2>
        <button type="button" onClick={() => ref.current?.close()} className="rounded-lg px-2 py-1 leading-none hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Đóng">✕</button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">{children}</div>
    </dialog>
  );
}

const Err = ({ msg }: { msg: string }) => (msg ? <p role="alert" className="text-sm text-orange-700 dark:text-orange-300">{msg}</p> : null);
export const personName = (p: { full_name: string; email: string }) => p.full_name || p.email;

// Bấm một người là mở hội thoại; bật "Tạo nhóm chat" thì chọn nhiều người.
export function PeoplePicker({ me, avatar, onOpen, onClose }: { me: string; avatar: (path: string | null) => string | undefined; onOpen: (threadId: string) => void; onClose: () => void }) {
  const [people, setPeople] = useState<ChatPerson[] | null>(null);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState(false);
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    chatDb().from('profiles').select('id, full_name, email, unit, position, avatar_path').eq('is_active', true).neq('id', me).order('full_name').limit(1000).returns<ChatPerson[]>()
      .then(({ data, error }) => (error ? setErr(chatError(error)) : setPeople(data ?? [])));
  }, [me]);
  const shown = (people ?? []).filter((p) => fold(`${p.full_name} ${p.email} ${p.unit ?? ''}`).includes(fold(q.trim())));

  async function open(get: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    setErr('');
    try { onOpen(await get()); } catch (e) { setErr(chatError(e)); setBusy(false); }
  }
  return (
    <Dialog title={group ? 'Tạo nhóm chat' : 'Tin nhắn mới'} onClose={onClose}>
      {group && <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Tên nhóm chat" aria-label="Tên nhóm chat" />}
      <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên, email, đơn vị (không cần gõ dấu)" aria-label="Tìm người" autoFocus />
      <ul className="-mx-2 min-h-40 flex-1 overflow-y-auto">
        {shown.map((p) => {
          const on = picked.includes(p.id);
          return (
            <li key={p.id}>
              <button type="button" disabled={busy} aria-pressed={group ? on : undefined}
                onClick={() => (group ? setPicked(on ? picked.filter((x) => x !== p.id) : [...picked, p.id]) : open(() => rpc<string>('chat_open_direct', { p_user: p.id })))}
                className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 ${on ? 'bg-brand-50 dark:bg-brand-900' : ''}`}>
                <Avatar name={personName(p)} url={avatar(p.avatar_path)} size={36} />
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{personName(p)}</span><span className="block truncate text-xs muted">{[p.position, p.unit].filter(Boolean).join(' · ') || p.email}</span></span>
                {group && on && <span aria-hidden="true">✓</span>}
              </button>
            </li>
          );
        })}
        {people && !shown.length && <li className="px-2 py-3 text-sm muted">Không tìm thấy ai. Chỉ nhắn được cho người đã có tài khoản; <a href="/moi" className="link">mời đồng nghiệp</a>.</li>}
        {!people && !err && <li className="px-2 py-3 text-sm muted">Đang tải danh sách…</li>}
      </ul>
      <Err msg={err} />
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="link text-sm" onClick={() => { setGroup(!group); setPicked([]); setErr(''); }}>{group ? 'Nhắn cho một người' : 'Tạo nhóm chat'}</button>
        {group && <button type="button" className="btn" disabled={busy || picked.length < 2 || !title.trim()} onClick={() => open(() => rpc<string>('chat_create_group', { p_title: title, p_users: picked }))}>Tạo nhóm{picked.length ? ` (${picked.length + 1} người)` : ''}</button>}
      </div>
    </Dialog>
  );
}

const RECENT = 'ueb-chat-khong-gian';
const readRecent = (): string[] => { try { return JSON.parse(localStorage.getItem(RECENT) || '[]'); } catch { return []; } };

// Chọn không gian nhận tài liệu. Các nơi vừa dùng nằm trên cùng.
export function SpacePicker({ title, intro, field, submit, onSubmit, onClose }: {
  title: string;
  intro: string;
  field: { label: string; value: string; max: number };
  submit: string;
  onSubmit: (space: ChatSpace, text: string) => Promise<void>;
  onClose: () => void;
}) {
  const [spaces, setSpaces] = useState<ChatSpace[] | null>(null);
  const [q, setQ] = useState('');
  const [text, setText] = useState(field.value);
  const [pick, setPick] = useState<ChatSpace | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const recent = useMemo(readRecent, []);
  useEffect(() => {
    rpc<ChatSpace[]>('chat_spaces').then((list) => {
      setSpaces(list);
      setPick(list.find((s) => s.id === recent[0]) ?? null);
    }).catch((e) => setErr(chatError(e)));
  }, [recent]);
  const rank = (s: ChatSpace) => { const i = recent.indexOf(s.id); return i < 0 ? 99 : i; };
  const shown = (spaces ?? []).filter((s) => fold(s.path).includes(fold(q.trim()))).sort((a, b) => rank(a) - rank(b));

  async function go() {
    if (!pick || busy) return;
    setBusy(true);
    setErr('');
    try {
      await onSubmit(pick, text);
      try { localStorage.setItem(RECENT, JSON.stringify([pick.id, ...recent.filter((x) => x !== pick.id)].slice(0, 5))); } catch { /* trình duyệt chặn lưu: bỏ qua */ }
      onClose();
    } catch (e) { setErr(chatError(e)); setBusy(false); }
  }
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="text-sm muted">{intro}</p>
      <label className="block"><span className="label">{field.label}</span><input className="input" value={text} maxLength={field.max} onChange={(e) => setText(e.target.value)} /></label>
      <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm không gian (không cần gõ dấu)" aria-label="Tìm không gian" />
      <ul className="-mx-2 min-h-32 flex-1 overflow-y-auto" aria-label="Không gian nhận tài liệu">
        {shown.map((s) => (
          <li key={s.id}>
            <button type="button" aria-pressed={pick?.id === s.id} onClick={() => setPick(s)}
              className={`block w-full rounded-xl px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 ${pick?.id === s.id ? 'bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-100' : ''}`}>
              <span className="block text-sm font-medium">{pick?.id === s.id ? '✓ ' : ''}{s.name}</span>
              {s.path !== s.name && <span className="block text-xs muted">{s.path.slice(0, -(s.name.length + 3))}</span>}
            </button>
          </li>
        ))}
        {spaces && !shown.length && <li className="px-3 py-2 text-sm muted">{spaces.length ? 'Không có không gian nào khớp.' : 'Bạn chưa có quyền "Tải/gắn tài liệu" ở không gian nào.'}</li>}
        {!spaces && !err && <li className="px-3 py-2 text-sm muted">Đang tải…</li>}
      </ul>
      <Err msg={err} />
      <button type="button" className="btn" disabled={!pick || busy} onClick={go}>{busy ? 'Đang xử lý…' : pick ? `${submit}: ${pick.name}` : 'Chọn một không gian'}</button>
    </Dialog>
  );
}
