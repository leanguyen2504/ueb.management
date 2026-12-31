import type { Metadata } from 'next';
import { requireSession } from '@/lib/session';
import { Chat } from '@/components/chat/Chat';

export const metadata: Metadata = { title: 'Tin nhắn' };
const uuid = (v: unknown) => (typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

// ?hoi=<hội thoại> mở sẵn một hội thoại; ?nguoi=<người dùng> nhắn cho một người (nút ở trang cá nhân).
export default async function ChatPage({ searchParams }: { searchParams: Promise<{ hoi?: string; nguoi?: string }> }) {
  const { profile } = await requireSession();
  const sp = await searchParams;
  return (
    <>
      <h1 className="mb-3 text-2xl font-semibold">Tin nhắn</h1>
      <div className="card h-[calc(100dvh-13.5rem)] min-h-[420px] overflow-hidden p-0 md:h-[calc(100dvh-11rem)] md:p-0">
        <Chat me={profile.id} wide initial={uuid(sp.hoi)} withPerson={uuid(sp.nguoi)} />
      </div>
    </>
  );
}
