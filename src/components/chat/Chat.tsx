'use client';

// Danh sách hội thoại và hội thoại đang mở. wide: trang /tin-nhan (hai cột trên màn rộng); không wide: khung góc phải.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Avatar } from '@/components/Avatar';
import { boDau as fold } from '@/lib/fold';
import { fmtDate, fmtTime, vnDay } from '@/lib/format';
import { chatDb, chatError, onChat, rpc, type ChatRow } from '@/lib/chat-client';
import { PeoplePicker } from './dialogs';
import { Thread } from './Thread';

export function Chat({ me, wide = false, initial = null, withPerson = null, onThread, onRead }: { me: string; wide?: boolean; initial?: string | null; withPerson?: string | null; onThread?: (id: string | null) => void; onRead?: () => void }) {
  const [rows, setRows] = useState<ChatRow[] | null>(null);
  const [active, setActive] = useState<string | null>(initial);
  const [extra, setExtra] = useState<ChatRow | null>(null); // hội thoại vừa mở, chưa có tin nên chưa nằm trong danh sách
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  const asked = useRef(new Set<string>());

  const signAvatars = useCallback(async (paths: (string | null)[]) => {
    const need = [...new Set(paths)].filter((p): p is string => !!p && !asked.current.has(p));
    if (!need.length) return;
    need.forEach((p) => asked.current.add(p));
    const { data } = await chatDb().storage.from('avatars').createSignedUrls(need, 7200);
    setUrls((old) => { const m = new Map(old); data?.forEach((d) => { if (d.path && d.signedUrl) m.set(d.path, d.signedUrl); }); return m; });
  }, []);
  const avatar = (p: string | null) => (p ? urls.get(p) : undefined);

  const load = useCallback(async () => {
    try {
      const list = await rpc<ChatRow[]>('chat_inbox');
      setRows(list);
      setErr('');
      onRead?.();
      signAvatars(list.map((r) => r.other_avatar));
    } catch (e) { setRows((r) => r ?? []); setErr(chatError(e)); }
  }, [signAvatars, onRead]);

  useEffect(() => {
    load();
    let t: ReturnType<typeof setTimeout>;
    const off = onChat(() => { clearTimeout(t); t = setTimeout(load, 250); });
    return () => { clearTimeout(t); off(); };
  }, [load]);

  const open = useCallback((id: string | null) => { setActive(id); setPicking(false); onThread?.(id); }, [onThread]);
  useEffect(() => { if (withPerson) rpc<string>('chat_open_direct', { p_user: withPerson }).then(open, (e) => setErr(chatError(e))); }, [withPerson, open]);

  const listed = rows?.find((r) => r.thread_id === active);
  const current = listed ?? (extra?.thread_id === active ? extra : null);
  useEffect(() => {
    if (!active || !rows || current) return;
    let on = true;
    (async () => {
      const sb = chatDb();
      const [{ data: t }, { data: ms }] = await Promise.all([
        sb.from('chat_threads').select('id, kind, title').eq('id', active).maybeSingle<{ id: string; kind: 'direct' | 'group'; title: string | null }>(),
        sb.from('chat_members').select('user_id').eq('thread_id', active),
      ]);
      const other = ms?.find((m) => m.user_id !== me)?.user_id as string | undefined;
      const { data: p } = other ? await sb.from('profiles').select('full_name, email, avatar_path').eq('id', other).maybeSingle() : { data: null };
      if (!on) return;
      if (!t) { setErr('Không tìm thấy hội thoại này.'); open(null); return; }
      setExtra({ thread_id: t.id, kind: t.kind, title: t.title, other_id: other ?? null, other_name: p?.full_name || p?.email || 'Người dùng', other_avatar: p?.avatar_path ?? null, members: ms?.length ?? 0, last_text: null, last_sender: null, last_at: new Date().toISOString(), unread: 0 });
    })();
    return () => { on = false; };
  }, [active, rows, current, me, open]);

  const shown = (rows ?? []).filter((r) => fold(`${r.title ?? ''} ${r.other_name ?? ''} ${r.last_text ?? ''}`).includes(fold(q.trim())));
  const when = (iso: string) => (vnDay(iso) === vnDay() ? fmtTime(iso) : fmtDate(vnDay(iso)).slice(0, 5));

  return (
    <div className="flex h-full min-h-0">
      <div className={`min-h-0 flex-col ${wide ? 'w-full md:flex md:w-80 md:shrink-0 md:border-r md:border-slate-200 md:dark:border-slate-800' : 'w-full'} ${active ? 'hidden' : 'flex'}`}>
        <div className="flex gap-2 p-3">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} className="input" placeholder="Tìm hội thoại" aria-label="Tìm hội thoại" />
          <button type="button" className="btn shrink-0 px-3" onClick={() => setPicking(true)}>Tin mới</button>
        </div>
        {err && <p role="alert" className="px-3 pb-2 text-sm text-orange-700 dark:text-orange-300">{err}</p>}
        <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          {shown.map((r) => {
            const name = (r.kind === 'group' ? r.title : r.other_name) ?? '';
            return (
              <li key={r.thread_id}>
                <button type="button" onClick={() => open(r.thread_id)} aria-current={r.thread_id === active || undefined}
                  className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 ${r.thread_id === active ? 'bg-brand-50 dark:bg-brand-900' : ''}`}>
                  <Avatar name={name} url={avatar(r.other_avatar)} size={40} className={r.kind === 'group' ? 'bg-gold-600' : 'bg-brand-600'} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2"><span className={`min-w-0 flex-1 truncate ${r.unread ? 'font-semibold' : 'font-medium'}`}>{name}</span><span className="text-[11px] muted">{when(r.last_at)}</span></span>
                    <span className="flex items-center gap-2"><span className={`min-w-0 flex-1 truncate text-xs ${r.unread ? 'font-semibold' : 'muted'}`}>{r.last_text ? `${r.last_sender === me ? 'Bạn: ' : ''}${r.last_text}` : `${r.members} người`}</span>
                      {r.unread > 0 && <span className="rounded-full bg-orange-700 px-1.5 text-[11px] font-semibold text-white">{r.unread > 99 ? '99+' : r.unread}</span>}</span>
                  </span>
                </button>
              </li>
            );
          })}
          {!rows && <li className="p-3 text-sm muted">Đang tải…</li>}
          {rows && !shown.length && !err && <li className="p-3 text-sm muted">{q ? 'Không có hội thoại nào khớp.' : 'Chưa có hội thoại. Bấm Tin mới để nhắn cho đồng nghiệp.'}</li>}
        </ul>
      </div>
      {active && current && <div className="min-w-0 flex-1"><Thread key={active} me={me} row={current} onBack={() => open(null)} onChanged={load} onGone={() => { open(null); load(); }} /></div>}
      {wide && !active && <div className="hidden flex-1 place-items-center p-6 text-center text-sm muted md:grid"><p>Chọn một hội thoại, hoặc bấm Tin mới.<br />Chỉ người trong hội thoại đọc được tin và tệp.</p></div>}
      {picking && <PeoplePicker me={me} avatar={avatar} onOpen={open} onClose={() => setPicking(false)} />}
    </div>
  );
}
