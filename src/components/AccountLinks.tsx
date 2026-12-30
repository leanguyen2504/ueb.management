'use client';

// Các mục ẩn/hiện được trong menu ảnh đại diện. Bấm "Ẩn / hiện mục" để tích chọn ngay trong menu.
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { ACCOUNT_LINKS } from '@/lib/account-menu';
import { saveHiddenMenu } from '@/lib/account-menu-actions';

// hidden = null: chưa có bảng menu_an, hiện tất cả và không cho chỉnh.
export function AccountLinks({ hidden: saved }: { hidden: string[] | null }) {
  const [hidden, setHidden] = useState(saved ?? []);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();

  const toggle = (href: string) => {
    const before = hidden;
    const next = before.includes(href) ? before.filter((h) => h !== href) : [...before, href];
    setHidden(next);
    setError('');
    start(async () => {
      const r = await saveHiddenMenu(next).catch(() => ({ error: 'Không lưu được, hãy thử lại.' }));
      if (r.error) { setHidden(before); setError(r.error); }
    });
  };

  if (editing) {
    return (
      <div role="group" aria-label="Chọn mục hiện trong menu" className="my-1 rounded-lg border border-slate-200 p-1 dark:border-slate-700">
        <p className="px-2 py-1 text-xs muted">Tích để hiện, bỏ tích để ẩn. Dữ liệu trong mục vẫn giữ nguyên.</p>
        {ACCOUNT_LINKS.map((l) => (
          <label key={l.href} className={`menu-item cursor-pointer ${l.phoneOnly ? 'md:hidden' : ''}`}>
            <input type="checkbox" checked={!hidden.includes(l.href)} disabled={pending} onChange={() => toggle(l.href)} /> {l.label}
          </label>
        ))}
        {error && <p role="alert" className="px-2 py-1 text-xs text-orange-700 dark:text-orange-300">{error}</p>}
        <button type="button" className="btn-secondary mt-1 w-full py-1.5" onClick={() => setEditing(false)}>Xong</button>
      </div>
    );
  }
  return (
    <>
      {ACCOUNT_LINKS.filter((l) => !hidden.includes(l.href)).map((l) => (
        <Link key={l.href} role="menuitem" href={l.href} className={`menu-item ${l.phoneOnly ? 'md:hidden' : ''}`}>{l.label}</Link>
      ))}
      {saved && <button type="button" role="menuitem" className="menu-item muted" onClick={() => setEditing(true)}>Ẩn / hiện mục…</button>}
    </>
  );
}
