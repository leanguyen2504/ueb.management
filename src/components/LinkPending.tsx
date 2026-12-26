'use client';
import { useLinkStatus } from 'next/link';

/**
 * Đặt bên trong <Link>: hiện vòng xoay trên chính link vừa bấm trong lúc máy chủ trả trang mới
 * (đổi tuần, thẻ, bộ lọc trên cùng một trang không có khung chờ loading.tsx). Link phải có `relative`.
 */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <span className="link-pending"><span className="sr-only">Đang tải…</span></span> : null;
}
