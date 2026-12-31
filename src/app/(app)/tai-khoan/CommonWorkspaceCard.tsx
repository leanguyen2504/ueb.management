import { cwLink } from '@/lib/common-workspace';

// Chỉ hiện với chủ Common Workspace: dữ liệu chính của người này nằm bên đó.
export function CommonWorkspaceCard() {
  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Common Workspace</h2><span className="chip">Nơi lưu chính</span></div>
      <p className="text-sm muted">Họ tên, chức vụ, điện thoại, giới thiệu: sửa ở web nào thì web kia đổi theo. Công trình nghiên cứu và hồ sơ nghề nghiệp chỉ lưu ở Common Workspace.</p>
      <div className="flex flex-wrap gap-2">
        <a href={cwLink('profile')} target="_blank" rel="noopener noreferrer" className="btn-secondary">Mở hồ sơ ↗</a>
        <a href={cwLink('research')} target="_blank" rel="noopener noreferrer" className="btn-secondary">Mở nghiên cứu ↗</a>
      </div>
    </section>
  );
}
