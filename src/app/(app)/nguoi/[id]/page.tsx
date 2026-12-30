import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/session';
import { PageHead } from '@/components/PageHead';
import { ProfileCard } from '@/components/ProfileCard';
import { CvCard } from '@/components/CvCard';
import { loadCv, loadProfileExtras } from '@/lib/profile-data';
import type { Profile } from '@/lib/types';

export const metadata: Metadata = { title: 'Hồ sơ' };

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, userId } = await requireSession();
  const { data: person } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle<Profile>();
  if (!person) notFound();
  const [extras, cv] = await Promise.all([loadProfileExtras(supabase, id), loadCv(supabase, id)]);
  const isMe = id === userId;
  return (
    <>
      <PageHead title="Hồ sơ" actions={isMe ? <Link href="/tai-khoan" className="btn-secondary">Sửa hồ sơ của tôi</Link> : <Link href={`/tin-nhan?nguoi=${id}`} className="btn">Nhắn tin</Link>} />
      <div className="max-w-3xl space-y-4">
        <ProfileCard profile={person} isMe={isMe} {...extras} />
        {cv?.nguon === 'ueb' && <CvCard data={cv} />}
      </div>
    </>
  );
}
