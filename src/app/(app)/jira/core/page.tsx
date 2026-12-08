import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/lib/session';
import { fmtDateTime } from '@/lib/format';
import { PageHead } from '@/components/PageHead';
import { DataTable } from '@/components/table/DataTable';
import type { Column, Row, Tone } from '@/components/table/types';
import { coreStatus } from '@/lib/core';

export const metadata: Metadata = { title: 'Đăng ký CORE giảng dạy' };

const CORE_SITE = 'https://core.tradavn.com/';

type Reg = {
  reg_id: string;
  status: string | null;
  approve_status: string | null;
  course_code: string | null;
  course_name: string | null;
  core_type: string | null;
  wave_name: string | null;
  department_name: string | null;
  approve_opinion: string | null;
  training_opinion: string | null;
  delete_reason: string | null;
  created_at_source: string | null;
  updated_at_source: string | null;
  status_since: string;
};
type Sync = { core_email: string | null; core_name: string | null; row_count: number; synced_at: string };

const TONE: Record<string, Tone> = { muted: 'muted', warn: 'warn', ok: 'ok', bad: 'danger' };

const COLUMNS: Column[] = [
  { key: 'course', label: 'Học phần', wide: true },
  { key: 'type', label: 'Loại CORE', type: 'enum' },
  { key: 'wave', label: 'Đợt', type: 'enum' },
  { key: 'status', label: 'Trạng thái', type: 'enum' },
  { key: 'approve', label: 'Kết quả duyệt', type: 'enum', hidden: true },
  { key: 'opinion', label: 'Ý kiến duyệt', wide: true },
  { key: 'since', label: 'Đổi trạng thái lúc', type: 'date', nowrap: true },
  { key: 'dept', label: 'Bộ môn', type: 'enum', hidden: true },
];

// Đăng ký CORE giảng dạy của chính người xem, do nút "Đồng bộ Jira → UEB" đọc từ core.tradavn.com.
// Chỉ đọc: muốn đăng ký, sửa hay xin xoá thì làm trên trang CORE rồi bấm nút để cập nhật lại.
export default async function CorePage() {
  const { supabase } = await requireSession();
  const [{ data: regs }, { data: sync }] = await Promise.all([
    supabase.from('core_registrations')
      .select('reg_id, status, approve_status, course_code, course_name, core_type, wave_name, department_name, approve_opinion, training_opinion, delete_reason, created_at_source, updated_at_source, status_since')
      .order('status_since', { ascending: false }).limit(2000).returns<Reg[]>(),
    supabase.from('core_sync').select('core_email, core_name, row_count, synced_at').maybeSingle<Sync>(),
  ]);
  const list = regs ?? [];
  const count = (s: string) => list.filter((r) => (r.status || '').toUpperCase() === s).length;

  const rows: Row[] = list.map((r) => {
    const st = coreStatus(r.status);
    const opinion = [r.approve_opinion, r.training_opinion && `Phòng Đào tạo: ${r.training_opinion}`, r.delete_reason && `Lý do xoá: ${r.delete_reason}`]
      .filter(Boolean).join(' · ');
    return {
      id: r.reg_id,
      tone: (r.status || '').toUpperCase() === 'REJECTED' ? 'warn' : undefined,
      cells: {
        course: { v: r.course_name || r.course_code || r.reg_id, sub: r.course_name && r.course_code ? r.course_code : undefined },
        type: r.core_type,
        wave: r.wave_name,
        status: { v: st.label, tone: TONE[st.tone] },
        approve: r.approve_status ? coreStatus(r.approve_status).label : null,
        opinion: opinion || null,
        since: { v: r.status_since.slice(0, 10), t: fmtDateTime(r.status_since) },
        dept: r.department_name,
      },
      detail: [
        { label: 'Tạo trên CORE', value: fmtDateTime(r.created_at_source) },
        { label: 'Sửa lần cuối trên CORE', value: fmtDateTime(r.updated_at_source) },
      ],
    };
  });

  return (
    <div>
      <PageHead eyebrow={<Link href="/jira">Jira của tôi</Link>} title="Đăng ký CORE giảng dạy"
        sub={sync
          ? `Tài khoản CORE ${sync.core_name || sync.core_email || ''} · cập nhật lúc ${fmtDateTime(sync.synced_at)}. Chỉ bạn xem được.`
          : 'Chưa có dữ liệu. Mở trang CORE, đăng nhập, rồi bấm nút “Đồng bộ Jira → UEB” trên thanh dấu trang.'}
        actions={<a className="btn" href={CORE_SITE} target="_blank" rel="noopener noreferrer">Mở trang đăng ký CORE ↗</a>} />

      {sync && (
        <div className="mb-4 flex flex-wrap gap-2 text-sm">
          <span className="chip">Tổng {list.length}</span>
          <span className="chip">Chờ duyệt {count('PENDING')}</span>
          <span className="chip">Đã duyệt {count('APPROVED')}</span>
          <span className="chip">Bị trả lại {count('REJECTED')}</span>
          <span className="chip">Nháp {count('DRAFT')}</span>
        </div>
      )}

      <DataTable id="core" columns={COLUMNS} rows={rows} exportName="dang-ky-core"
        empty="Chưa có đăng ký CORE nào được đồng bộ." />

      <details className="mt-6 text-sm muted">
        <summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-300">Cách cập nhật</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Mở <a className="underline" href={CORE_SITE} target="_blank" rel="noopener noreferrer">core.tradavn.com</a>, đăng nhập bằng email trường, rồi bấm nút “Đồng bộ Jira → UEB” (cùng nút dùng cho Jira và chấm công).</li>
          <li>Nút đọc mục “Đăng ký của tôi” bằng phiên đăng nhập CORE của bạn trong trình duyệt; mật khẩu và mã đăng nhập CORE không gửi về web này. Để tab CORE mở thì tự cập nhật mỗi 10 phút.</li>
          <li>Web chỉ đọc từ CORE. Đăng ký mới, sửa hay xin xoá làm trên trang CORE, rồi bấm nút để cập nhật lại ở đây.</li>
          <li>Chỉ lưu khi email đăng nhập CORE trùng email tài khoản web.</li>
        </ul>
      </details>
    </div>
  );
}
