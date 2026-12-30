import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Trang vừa mở trong 30 giây được giữ lại ở trình duyệt: bấm qua lại giữa các trang hiện ngay,
    // không phải chờ máy chủ. Lưu, sửa, xóa (server action có revalidatePath) vẫn làm mới ngay.
    staleTimes: { dynamic: 30 },
  },
  async redirects() {
    // Thông tin CORE đã tách khỏi Jira của tôi; giữ link cũ (dấu trang, tab đang mở).
    return [{ source: '/jira/core/:path*', destination: '/core/:path*', permanent: false }];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Chỉ chạy qua HTTPS; web khác không nhúng được trang, không đổi được địa chỉ gốc, không chèn được plugin.
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
          { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), payment=(), usb=()' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
