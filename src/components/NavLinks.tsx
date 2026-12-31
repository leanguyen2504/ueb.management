'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// match: các đường dẫn khác cũng tính là đang ở mục này (ví dụ Trang đặt lịch thuộc Lịch).
// sideOnly: chỉ hiện ở thanh bên (thanh dưới trên điện thoại chỉ đủ chỗ cho năm mục).
export type NavItem = { href: string; label: string; icon: string; badge?: number; match?: string[]; sideOnly?: boolean };

export const ICONS: Record<string, React.ReactNode> = {
  today: <path d="M3.5 10.5 12 4l8.5 6.5V20h-5.5v-5.5h-6V20H3.5z" />,
  explore: <><circle cx="12" cy="12" r="8.5" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>,
  tasks: <><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="m8 12 3 3 5-6" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  folder: <><path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" /><path d="M8 13h8" /></>,
  bell: <><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  // Quy trình: các bước nối nhau (thẻ Hành chính).
  steps: <><rect x="4" y="3.5" width="16" height="17" rx="2.5" /><path d="M9 3.5v2h6v-2" /><path d="m8 11 1.5 1.5L12 10M8 16l1.5 1.5L12 15M14 11.5h2.5M14 16.5h2.5" /></>,
  // Nghiên cứu: bình thí nghiệm.
  research: <><path d="M9.5 3.5h5M10.5 3.5v6L5 18.5a1.4 1.4 0 0 0 1.2 2h11.6a1.4 1.4 0 0 0 1.2-2L13.5 9.5v-6" /><path d="M7.7 15h8.6" /></>,
  chat: <><path d="M5.5 4.5h13a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2H11l-4.5 3.5V17h-1a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z" /><path d="M8 9h8M8 12.5h5" /></>,
  clip: <path d="m19.5 11.5-7.8 7.8a4.6 4.6 0 0 1-6.5-6.5l8-8a3 3 0 0 1 4.3 4.3l-8 8a1.5 1.5 0 0 1-2.1-2.1l7.2-7.2" />,
  // Khung nhận tài liệu: khay có mũi tên xuống.
  inbox: <><path d="M12 3.5v9M8.5 9.5 12 13l3.5-3.5" /><path d="M4 13.5V18a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4.5" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  flag: <path d="M5.5 21V4M5.5 4.5h11l-2 4 2 4h-11" />,
  // Hướng dẫn sử dụng: dấu hỏi trong vòng tròn.
  help: <><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.2c-.8.5-1.2 1-1.2 1.9" /><path d="M12 16.8v.2" /></>,
  pen: <><path d="M14.5 5.5 18.5 9.5" /><path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L8.5 19z" /></>,
};

export function Icon({ name, className = 'h-5 w-5' }: { name: string; className?: string }) {
  return (
    <svg className={`${className} shrink-0`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

// Bỏ phần ?... của href khi so đường dẫn (vd. Việc mở thẳng /viec?xem=gantt).
const under = (path: string, link: string) => {
  const href = link.split('?')[0];
  return href === '/' ? path === '/' : path === href || path.startsWith(href + '/');
};
const isActive = (path: string, it: NavItem) => under(path, it.href) || (it.match ?? []).some((m) => under(path, m));

export function NavLinks({ items, variant }: { items: NavItem[]; variant: 'side' | 'bottom' }) {
  const path = usePathname();
  return (
    <>
      {items.filter((it) => variant === 'side' || !it.sideOnly).map((it) => {
        const active = isActive(path, it);
        const badge = Boolean(it.badge) && (it.badge! > 99 ? '99+' : it.badge);
        return variant === 'side' ? (
          <Link key={it.href} href={it.href} aria-current={active ? 'page' : undefined}
            className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] ${active ? 'bg-brand-50 font-semibold text-brand-600 before:absolute before:-left-3 before:top-2.5 before:bottom-2.5 before:w-[3px] before:rounded-r before:bg-gold-500 dark:bg-brand-900 dark:text-brand-100' : 'font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'}`}>
            <Icon name={it.icon} /><span className="flex-1">{it.label}</span>
            {badge && <span className="rounded-full bg-orange-700 px-1.5 text-[11px] font-semibold text-white">{badge}</span>}
          </Link>
        ) : (
          <Link key={it.href} href={it.href} aria-current={active ? 'page' : undefined}
            className={`relative flex flex-1 flex-col items-center gap-0.5 px-1 py-2 text-[11px] ${active ? 'font-semibold text-brand-600 dark:text-brand-300' : 'text-slate-500 dark:text-slate-400'}`}>
            <Icon name={it.icon} /><span className="whitespace-nowrap">{it.label}</span>
            {badge && <span className="absolute right-[calc(50%-18px)] top-1 h-2 w-2 rounded-full bg-orange-700 dark:bg-orange-500" aria-label={`${it.badge} việc quá hạn`} />}
          </Link>
        );
      })}
    </>
  );
}
