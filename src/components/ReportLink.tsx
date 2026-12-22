'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Nút Báo cáo lỗi / Đề xuất: mang theo đường dẫn trang đang xem (không kèm tham số).
export function ReportLink({ className, role, children }: { className: string; role?: string; children: React.ReactNode }) {
  const path = usePathname();
  return <Link href={path === '/bao-loi' ? path : `/bao-loi?tu=${encodeURIComponent(path)}`} role={role} className={className}>{children}</Link>;
}
