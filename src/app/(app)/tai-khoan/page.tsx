import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/lib/session';
import { PageHead } from '@/components/PageHead';
import { ProfileCard } from '@/components/ProfileCard';
import { ProfileForm } from './ProfileForm';
import { AvatarForm } from './AvatarForm';
import { ProfileLinksForm } from './ProfileLinksForm';
import { CommonWorkspaceCard } from './CommonWorkspaceCard';
import { CvEditor } from './CvEditor';
import { signOut } from '@/app/dang-nhap/actions';
import { loadCv, loadProfileExtras } from '@/lib/profile-data';

export const metadata: Metadata = { title: 'Hồ sơ cá nhân' };

export default async function AccountPage() {
  const { supabase, userId, profile, ctx } = await requireSession();
  const [extras, cv] = await Promise.all([loadProfileExtras(supabase, userId), loadCv(supabase, userId)]);
  return (
    <>
      <PageHead
        title="Hồ sơ cá nhân"
        sub="Đồng nghiệp đã đăng nhập xem được hồ sơ này. Vai trò và quyền do quản trị hệ thống, Trưởng nhóm và Văn thư cấp."
        actions={<Link href={`/nguoi/${userId}`} className="btn-secondary">Xem như người khác thấy</Link>}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-4">
          <ProfileCard profile={profile} isMe {...extras} />
          {cv && <CvEditor data={cv} />}
        </div>
        <div className="space-y-4">
          <AvatarForm hasAvatar={Boolean(extras.avatarUrl)} />
          <ProfileForm profile={profile} />
          {cv?.nguon === 'cw' && <CommonWorkspaceCard />}
          <ProfileLinksForm links={extras.links} />
          {ctx.is_admin && (
            <p className="text-sm"><Link href="/quan-tri/lich-google" className="text-brand-700 underline dark:text-brand-300">Cấu hình lịch Google dùng chung</Link></p>
          )}
          <form action={signOut}><button className="btn-danger">Đăng xuất</button></form>
        </div>
      </div>
    </>
  );
}
