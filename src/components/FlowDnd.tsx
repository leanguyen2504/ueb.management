'use client';

// Kéo thả thẻ việc trong sơ đồ: sang nhánh khác, hoặc đổi thứ tự trong nhánh.
// Mỗi sơ đồ là một FlowBoard riêng, nên không thả được việc sang sơ đồ của nhóm khác.
import { createContext, useContext, useRef, useState, useTransition, type DragEvent, type ReactNode } from 'react';
import { moveTask } from '@/lib/flow-actions';

type Drag = { id: string; title: string; lane: string | null };
type Over = { lane: string | null; card?: string; after?: boolean };
type Board = {
  drag: Drag | null;
  over: Over | null;
  moving: string | null;
  setDrag: (d: Drag | null) => void;
  setOver: (o: Over | null) => void;
  drop: (lane: string | null, laneName: string, order: string[]) => void;
};
const Ctx = createContext<Board | null>(null);
const MIME = 'application/x-ueb-task';

export function FlowBoard({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<Over | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const drop: Board['drop'] = (lane, laneName, order) => {
    const d = drag;
    setDrag(null);
    setOver(null);
    if (!d || pending) return;
    setMoving(d.id);
    setMsg(null);
    start(async () => {
      try {
        const r = await moveTask(d.id, lane, order);
        setMsg(r?.error
          ? { ok: false, text: r.error }
          : { ok: true, text: d.lane === lane ? `Đã đổi thứ tự “${d.title}”.` : `Đã chuyển “${d.title}” sang “${laneName}”.` });
      } catch {
        setMsg({ ok: false, text: 'Chưa chuyển được việc. Kiểm tra mạng rồi thử lại.' });
      }
    });
  };

  if (!enabled) return <>{children}</>;
  return (
    <Ctx.Provider value={{ drag, over, moving: pending ? moving : null, setDrag, setOver, drop }}>
      {children}
      {(pending || msg) && (
        <div role="status" className={`fixed bottom-4 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 items-start gap-3 rounded-xl px-4 py-2.5 text-sm text-white shadow-lg ${!pending && msg && !msg.ok ? 'bg-red-700' : 'bg-slate-800'}`}>
          <span className="min-w-0 break-words">{pending ? 'Đang chuyển việc…' : msg?.text}</span>
          {!pending && <button type="button" onClick={() => setMsg(null)} aria-label="Đóng thông báo" className="font-bold">×</button>}
        </div>
      )}
    </Ctx.Provider>
  );
}

/** Vùng thả của một nhánh. `order` là mọi việc của nhánh theo thứ tự đang hiện. */
export function DropLane({ lane, name, order, onlyWhileDragging = false, className = '', children }: {
  lane: string | null; name: string; order: string[]; onlyWhileDragging?: boolean; className?: string; children: ReactNode;
}) {
  const board = useContext(Ctx);
  if (onlyWhileDragging && !board?.drag?.lane) return null;
  if (!board) return <div className={className}>{children}</div>;
  const { drag, over, setOver, drop } = board;
  const target = drag !== null && drag.lane !== lane;
  return (
    <div
      onDragOver={(e) => {
        if (!target) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (over?.lane !== lane || over.card) setOver({ lane });
      }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null); }}
      onDrop={(e) => {
        if (!target) return;
        e.preventDefault();
        drop(lane, name, [...order, drag.id]);
      }}
      className={`${className} rounded-xl ${target ? 'outline-2 outline-offset-4 outline-dashed ' + (over && over.lane === lane ? 'bg-brand-600/10 outline-brand-600 dark:outline-brand-300' : 'outline-slate-300 dark:outline-slate-700') : ''}`}
    >
      {children}
    </div>
  );
}

/** Thẻ việc kéo được. Thả việc khác lên nửa đầu thẻ là xếp trước, nửa sau là xếp sau. */
export function DragTask({ id, title, lane, laneName, order, children }: {
  id: string; title: string; lane: string | null; laneName: string; order: string[]; children: ReactNode;
}) {
  const board = useContext(Ctx);
  const ref = useRef<HTMLDivElement>(null);
  if (!board) return <>{children}</>;
  const { drag, over, moving, setDrag, setOver, drop } = board;
  // "Chưa xếp nhánh" không có thứ tự, nên thẻ ở đó không nhận thả trước/sau.
  const sortable = drag !== null && lane !== null;
  const isAfter = (e: DragEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return window.matchMedia('(min-width: 640px)').matches ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
  };
  const here = over?.card === id ? over : null;
  return (
    <div
      ref={ref}
      draggable={!moving}
      // Ô nhập và phần mô tả vẫn bôi đen, chọn chữ được như thường.
      onPointerDownCapture={(e) => { if (ref.current) ref.current.draggable = !moving && !(e.target as Element).closest('input, select, button, p'); }}
      onDragStart={(e) => {
        e.dataTransfer.setData(MIME, id);
        e.dataTransfer.effectAllowed = 'move';
        // Đợi trình duyệt chụp xong ảnh thẻ rồi mới đổi giao diện, nếu không Chrome hủy thao tác kéo.
        setTimeout(() => setDrag({ id, title, lane }), 0);
      }}
      onDragEnd={() => { setTimeout(() => { setDrag(null); setOver(null); }, 0); }}
      onDragOver={(e) => {
        if (!sortable) return;
        e.stopPropagation();
        if (drag.id === id) { if (over) setOver(null); return; }
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const after = isAfter(e);
        if (!here || here.after !== after) setOver({ lane, card: id, after });
      }}
      onDrop={(e) => {
        if (!sortable) return;
        e.stopPropagation();
        if (drag.id === id) return;
        e.preventDefault();
        const rest = order.filter((x) => x !== drag.id);
        rest.splice(rest.indexOf(id) + (isAfter(e) ? 1 : 0), 0, drag.id);
        drop(lane, laneName, rest);
      }}
      className={`relative w-full cursor-grab active:cursor-grabbing sm:w-auto ${drag?.id === id ? 'opacity-40' : ''} ${moving === id ? 'animate-pulse opacity-60' : ''}`}
    >
      {here && <span aria-hidden className={`pointer-events-none absolute z-10 rounded-full bg-brand-600 dark:bg-brand-300 max-sm:inset-x-0 max-sm:h-1 sm:inset-y-0 sm:w-1 ${here.after ? 'max-sm:-bottom-1.5 sm:-right-1.5' : 'max-sm:-top-1.5 sm:-left-1.5'}`} />}
      {children}
    </div>
  );
}
