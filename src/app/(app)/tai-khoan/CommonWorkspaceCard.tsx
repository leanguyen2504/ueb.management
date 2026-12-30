import Link from 'next/link';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CW_URL, cwLink } from '@/lib/common-workspace';
import { cw } from '@/lib/research';

// Nối Hồ sơ cá nhân với Common Workspace. Chỉ chủ hồ sơ thấy thẻ này, dữ liệu đọc bằng quyền của chính người đó.
export async function CommonWorkspaceCard({ supabase, userId }: { supabase: SupabaseClient; userId: string }) {
  const [{ data: p, error }, { count }] = await Promise.all([
    cw(supabase).from('member_profiles').select('display_name, headline, job_title, organization').eq('user_id', userId)
      .maybeSingle<{ display_name: string; headline: string | null; job_title: string | null; organization: string | null }>(),
    cw(supabase).from('research_items').select('id', { count: 'exact', head: true }),
  ]);
  const sub = p && (p.headline || [p.job_title, p.organization].filter(Boolean).join(' · '));
  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">Common Workspace</h2>{!error && <span className="chip">{p ? 'Đã liên kết' : 'Chưa mở lần nào'}</span>}</div>
      {p ? (
        <div className="text-sm"><div className="font-medium">{p.display_name}</div>{sub && <div className="muted">{sub}</div>}</div>
      ) : !error && (
        <p className="text-sm muted">Dùng chung tài khoản với web này. Lần đầu: mở <a href={CW_URL} target="_blank" rel="noopener noreferrer" className="link">Common Workspace</a>, bấm Quên mật khẩu, nhập đúng email trường của bạn để đặt mật khẩu.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <a href={p ? cwLink('profile') : CW_URL} target="_blank" rel="noopener noreferrer" className="btn-secondary">{p ? 'Mở hồ sơ trên Common Workspace ↗' : 'Mở Common Workspace ↗'}</a>
        <Link href="/nghien-cuu" className="btn-secondary">Công trình nghiên cứu{count ? ` (${count})` : ''}</Link>
      </div>
    </section>
  );
}
