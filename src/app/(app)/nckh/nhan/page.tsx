import type { Metadata } from 'next';
import { PageHead } from '@/components/PageHead';
import { requireSession } from '@/lib/session';
import { NCKH_ORIGIN } from '@/lib/nckh/parse';
import { Receiver } from './Receiver';

export const metadata: Metadata = { title: 'Nhận dữ liệu Cổng NCKH' };

// Cửa sổ do nút "Đồng bộ Jira → UEB" mở từ trang Cổng NCKH (Cổng không cho gửi thẳng dữ liệu sang web khác).
export default async function Page() {
  await requireSession();
  return (
    <div>
      <PageHead title="Nhận dữ liệu Cổng NCKH" sub="Dữ liệu lưu ở đây dùng chung cho mọi tài khoản của web." />
      <Receiver from={NCKH_ORIGIN} />
    </div>
  );
}
