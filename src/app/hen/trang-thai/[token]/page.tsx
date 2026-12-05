import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { cancelByToken } from '@/lib/work';
import { fmtTime, vnDay, weekdayShort } from '@/lib/format';
import { BOOKING_STATUS_LABEL, type BookingStatus } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Trạng thái lịch hẹn', robots: { index: false } };

type Row = { host_name: string; topic: string; starts_at: string; ends_at: string; status: BookingStatus; response_note: string | null; location: string | null; meet_url: string | null };

export default async function BookingStatusPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc('booking_by_token', { p_token: token });
  const b = (data as Row[] | null)?.[0];
  if (!b) notFound();
  const day = vnDay(b.starts_at);
  const active = (b.status === 'pending' || b.status === 'accepted') && new Date(b.ends_at) > new Date();
  const isUrl = b.location && /^https?:\/\//.test(b.location);
  // Liên kết "Thêm vào Google Calendar" cho người đặt (khi chủ trang chưa gửi lời mời Google).
  const gcal = (() => {
    const f = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const q = new URLSearchParams({
      action: 'TEMPLATE',
      text: `${b.topic} (với ${b.host_name})`,
      dates: `${f(new Date(b.starts_at).toISOString())}/${f(new Date(b.ends_at).toISOString())}`,
      details: [b.meet_url && `Google Meet: ${b.meet_url}`, b.location && `Địa điểm / link họp: ${b.location}`].filter(Boolean).join('\n'),
      ctz: 'Asia/Ho_Chi_Minh',
    });
    return `https://calendar.google.com/calendar/render?${q}`;
  })();

  return (
    <main className="mx-auto max-w-xl p-4 md:p-8">
      <section className="card space-y-3">
        <div className="text-sm muted">Lịch hẹn với {b.host_name}</div>
        <h1 className="text-xl font-semibold">{b.topic}</h1>
        <div>{weekdayShort(day)}, {day.slice(8)}/{day.slice(5, 7)}/{day.slice(0, 4)} · {fmtTime(b.starts_at)} – {fmtTime(b.ends_at)} (giờ Việt Nam)</div>
        <div><span className="chip">{BOOKING_STATUS_LABEL[b.status]}</span></div>
        {b.status === 'pending' && <p className="text-sm muted">Yêu cầu đang chờ xác nhận. Hãy lưu lại trang này (đánh dấu hoặc chép địa chỉ) để xem kết quả.</p>}
        {b.response_note && <p className="text-sm">Lời nhắn: {b.response_note}</p>}
        {b.status === 'accepted' && b.location && (
          <p className="text-sm">Địa điểm / link họp: {isUrl ? <a href={b.location} className="text-brand-600 underline" rel="noopener noreferrer" target="_blank">{b.location}</a> : b.location}</p>
        )}
        {b.status === 'accepted' && b.meet_url && (
          <p className="text-sm">Google Meet: <a href={b.meet_url} className="text-brand-600 underline" rel="noopener noreferrer" target="_blank">{b.meet_url}</a></p>
        )}
        {b.status === 'accepted' && active && (
          <p className="text-sm">
            {b.meet_url ? 'Lời mời Google Calendar đã được gửi tới email của bạn, hãy bấm Có trong thư để nhận lời. ' : ''}
            <a href={gcal} className="text-brand-600 underline" rel="noopener noreferrer" target="_blank">Thêm vào Google Calendar</a>
          </p>
        )}
        {active && (
          <form action={cancelByToken}>
            <input type="hidden" name="token" value={token} />
            <button className="btn-secondary">Hủy lịch hẹn</button>
          </form>
        )}
      </section>
    </main>
  );
}
