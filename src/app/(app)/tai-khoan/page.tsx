import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/lib/session';
import { PageHead } from '@/components/PageHead';
import { ProfileCard } from '@/components/ProfileCard';
import { AiThay } from '@/components/AiThay';
import { ProfileForm } from './ProfileForm';
import { AvatarForm } from './AvatarForm';
import { ProfileLinksForm } from './ProfileLinksForm';
import { CommonWorkspaceCard } from './CommonWorkspaceCard';
import { CvEditor } from './CvEditor';
import { signOut } from '@/app/dang-nhap/actions';
import { aiThayMap } from '@/lib/ai-thay';
import { loadCv, loadProfileExtras, loadRieng } from '@/lib/profile-data';

export const metadata: Metadata = { title: 'Hồ sơ cá nhân' };

export default async function AccountPage() {
  const { supabase, userId, profile, ctx } = await requireSession();
  const [extras, cv, rieng] = await Promise.all([loadProfileExtras(supabase, userId), loadCv(supabase, userId), loadRieng(supabase, userId)]);
  const mine = { ...profile, ...rieng?.gia_tri };
  const hien = aiThayMap(rieng, cv?.nguon === 'cw');
  return (
    <>
      <PageHead
        title="Hồ sơ cá nhân"
        sub="Vai trò và quyền do quản trị hệ thống, Trưởng nhóm và Văn thư cấp."
        actions={<Link href={`/nguoi/${userId}`} className="btn-secondary">Xem như người khác thấy</Link>}
      />
      <div className="card mb-4 space-y-2 text-sm">
        <p className="font-semibold">Ai xem được thông tin của bạn?</p>
        <p className="flex flex-wrap items-center gap-2"><AiThay /> Mọi người đã đăng nhập web này đều thấy.</p>
        <p className="flex flex-wrap items-center gap-2"><AiThay rieng /> Người khác không thấy, kể cả quản trị viên của web.</p>
        <p className="muted">Phần nào có ô chọn thì bạn tự đổi được, chọn xong là lưu ngay. Họ tên, ảnh, email, chức vụ và đơn vị luôn hiện để đồng nghiệp nhận ra bạn.</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-4">
          <ProfileCard profile={mine} isMe {...extras} />
          {cv && <CvEditor data={cv} hien={hien.cv} />}
        </div>
        <div className="space-y-4">
          <AvatarForm hasAvatar={Boolean(extras.avatarUrl)} />
          <ProfileForm profile={mine} hien={hien} />
          {cv?.nguon === 'cw' && <CommonWorkspaceCard />}
          <ProfileLinksForm links={extras.links} hien={hien} />
          {ctx.is_admin && (
            <p className="text-sm"><Link href="/quan-tri/lich-google" className="text-brand-700 underline dark:text-brand-300">Cấu hình lịch Google dùng chung</Link></p>
          )}
          <form action={signOut}><button className="btn-danger">Đăng xuất</button></form>
        </div>
      </div>
    </>
  );
}
