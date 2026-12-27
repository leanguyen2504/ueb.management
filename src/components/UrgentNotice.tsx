'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export type UrgentAlert = { ref_key: string; title: string; body: string | null; link: string | null };

const safeLink = (l: string | null) => (l && l.startsWith('/') && !l.startsWith('//') ? l : '/thong-bao');

// Khung báo việc khẩn ở góc màn hình. Mỗi việc chỉ báo đến khi người dùng đóng hoặc mở xem (nhớ trên trình duyệt này);
// việc vẫn nằm ở quả chuông cho tới khi xử lý xong hoặc gỡ.
export function UrgentNotice({ userId, alerts }: { userId: string; alerts: UrgentAlert[] }) {
  const storeKey = `ueb-da-bao-khan:${userId}`;
  // null: chưa đọc bộ nhớ trình duyệt, chưa hiện gì.
  const [seen, setSeen] = useState<string[] | null>(null);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(storeKey) || '[]');
      setSeen(Array.isArray(v) ? v : []);
    } catch { setSeen([]); }
  }, [storeKey]);

  if (!seen) return null;
  const fresh = alerts.filter((a) => !seen.includes(a.ref_key));
  if (!fresh.length) return null;
  const close = () => {
    // Chỉ giữ khóa còn đang nhắc, để bộ nhớ không phình ra.
    const next = alerts.map((a) => a.ref_key);
    setSeen(next);
    try { localStorage.setItem(storeKey, JSON.stringify(next)); } catch { /* trình duyệt chặn lưu */ }
  };

  return (
    <section role="alert" aria-label="Việc khẩn"
      className="fixed inset-x-3 bottom-20 z-30 rounded-2xl border border-red-300 bg-white p-4 shadow-lg md:inset-x-auto md:bottom-5 md:right-5 md:w-96 dark:border-red-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-red-800 dark:text-red-200">{fresh.length} việc khẩn cần xử lý</h2>
        <button type="button" onClick={close} className="rounded-lg px-2 py-1 text-sm muted hover:bg-slate-100 dark:hover:bg-slate-800">Đóng</button>
      </div>
      <ul className="mt-2 space-y-2">
        {fresh.slice(0, 3).map((a) => (
          <li key={a.ref_key} className="text-sm">
            <Link href={safeLink(a.link)} onClick={close} className="block hover:underline">
              <span className="line-clamp-2 font-medium">{a.title}</span>
              {a.body && <span className="line-clamp-2 text-xs muted">{a.body}</span>}
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/thong-bao" onClick={close} className="link mt-3 inline-block text-sm">{fresh.length > 3 ? `Xem cả ${fresh.length} việc` : 'Mở Thông báo'}</Link>
    </section>
  );
}
