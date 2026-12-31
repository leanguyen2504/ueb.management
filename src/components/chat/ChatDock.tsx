'use client';

// Nút Tin nhắn ở góc phải dưới, có ở mọi trang (trừ trang /tin-nhan). Đang mở mà chuyển trang thì khung vẫn giữ nguyên.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/components/NavLinks';
import { onChat, rpc } from '@/lib/chat-client';
import { Chat } from './Chat';

export function ChatDock({ me }: { me: string }) {
  const path = usePathname();
  return path === '/tin-nhan' ? null : <Dock me={me} />;
}

function Dock({ me }: { me: string }) {
  const [open, setOpen] = useState(false);
  const [thread, setThread] = useState<string | null>(null);
  const [unread, setUnread] = useState<number | null>(null); // null: chưa bật trên máy chủ thì không hiện nút
  const load = useCallback(() => { rpc<number>('chat_unread_total').then(setUnread, () => {}); }, []);
  useEffect(() => {
    load();
    let t: ReturnType<typeof setTimeout>;
    const off = onChat(() => { clearTimeout(t); t = setTimeout(load, 600); });
    return () => { clearTimeout(t); off(); };
  }, [load]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setOpen(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open]);
  if (unread === null) return null;
  return (
    <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 flex flex-col items-end gap-3 md:bottom-5 md:right-5">
      {open && (
        <section role="dialog" aria-label="Tin nhắn" className="flex h-[min(620px,calc(100dvh-10.5rem))] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-2 bg-brand-600 px-3 py-2 text-white dark:bg-brand-800">
            <h2 className="flex-1 text-sm font-semibold">Tin nhắn</h2>
            <Link href={thread ? `/tin-nhan?hoi=${thread}` : '/tin-nhan'} className="rounded-lg px-2 py-1 text-xs hover:bg-white/15">Mở rộng</Link>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-2 py-1 leading-none hover:bg-white/15" aria-label="Thu nhỏ khung tin nhắn">✕</button>
          </div>
          <div className="min-h-0 flex-1"><Chat me={me} initial={thread} onThread={setThread} onRead={load} /></div>
        </section>
      )}
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} title="Tin nhắn" aria-label={`Tin nhắn${unread ? `, ${unread} chưa đọc` : ''}`}
        className="relative grid h-13 w-13 place-items-center rounded-full bg-brand-600 text-white shadow-lg hover:bg-brand-700 dark:bg-brand-300 dark:text-brand-900">
        <Icon name="chat" className="h-6 w-6" />
        {unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-orange-700 px-1 text-[10px] font-semibold text-white dark:border-slate-950">{unread > 99 ? '99+' : unread}</span>}
      </button>
    </div>
  );
}
