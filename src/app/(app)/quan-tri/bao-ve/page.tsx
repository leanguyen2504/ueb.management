import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAdmin } from '@/lib/session';
import { errText, fmtDateTime } from '@/lib/format';
import { PageHead } from '@/components/PageHead';
import { FormMessage } from '@/components/FormMessage';
import { RestoreButton } from './RestoreButton';

export const metadata: Metadata = { title: 'Bảo vệ dữ liệu' };

// Các loại khôi phục được, xếp theo mức chính: xóa nhóm thì dòng "Nhóm" đại diện cho cả lần xóa.
const KIND: Record<string, string> = {
  groups: 'Nhóm, dự án', tasks: 'Đầu việc', events: 'Lịch', meeting_records: 'Hồ sơ họp', meeting_items: 'Tài liệu họp', work_areas: 'Mảng công tác',
  group_files: 'Tài liệu nhóm', task_links: 'Link của việc', group_members: 'Thành viên nhóm', hc_library: 'Văn bản, liên hệ', hc_procedures: 'Quy trình', staff_directory: 'Danh bạ cán bộ',
};
const ORDER = Object.keys(KIND);
type Log = { id: number; at: string; actor_id: string | null; entity_type: string; old_data: Record<string, unknown> | null };
type Check = { ten: string; dat: boolean; chi_tiet: string | null };

export default async function ProtectPage() {
  const { supabase } = await requireAdmin();
  const [checks, logs, restored] = await Promise.all([
    supabase.rpc('admin_kiem_tra_bao_ve'),
    supabase.from('activity_log').select('id, at, actor_id, entity_type, old_data').eq('action', 'delete').in('entity_type', ORDER).order('at', { ascending: false }).limit(500).returns<Log[]>(),
    supabase.from('activity_log').select('new_data').eq('action', 'restore').order('at', { ascending: false }).limit(1000).returns<{ new_data: { log?: number } | null }[]>(),
  ]);
  // Gộp các dòng cùng một lần xóa (cùng thời điểm, cùng người).
  const batches = new Map<string, Log[]>();
  for (const l of logs.data ?? []) {
    const k = `${l.at}|${l.actor_id}`;
    batches.set(k, [...(batches.get(k) ?? []), l]);
  }
  const back = new Set((restored.data ?? []).map((r) => r.new_data?.log));
  const list = [...batches.values()].map((b) => {
    const main = b.reduce((a, x) => (ORDER.indexOf(x.entity_type) < ORDER.indexOf(a.entity_type) ? x : a));
    const d = main.old_data ?? {};
    return { main, count: b.length, name: String(d.title ?? d.name ?? d.tieu_de ?? d.full_name ?? d.file_name ?? d.label ?? ''), done: b.some((x) => back.has(x.id)) };
  }).slice(0, 100);
  const ids = [...new Set(list.map((x) => x.main.actor_id).filter(Boolean))] as string[];
  const { data: people } = ids.length ? await supabase.from('profiles').select('id, email, full_name').in('id', ids) : { data: [] };
  const who = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email]));

  return (
    <>
      <PageHead title="Bảo vệ dữ liệu" sub="Tự kiểm tra lớp phân quyền và lấy lại những gì đã bị xóa. Chỉ quản trị hệ thống mở được trang này."
        actions={<Link href="/quan-tri/nhat-ky" className="btn-secondary">Nhật ký hoạt động</Link>} />
      <section className="card mb-5">
        <h2 className="mb-3 font-semibold">Kiểm tra lúc này</h2>
        {checks.error ? <FormMessage state={{ error: `Chưa kiểm tra được: ${errText(checks.error)}` }} /> : (
          <ul className="space-y-1.5 text-sm">
            {(checks.data as Check[]).map((c) => (
              <li key={c.ten} className={c.dat ? '' : 'font-semibold text-orange-700 dark:text-orange-300'}>{c.dat ? '✓' : '✗ Cần sửa:'} {c.ten}{c.chi_tiet ? <span className="muted"> ({c.chi_tiet})</span> : ''}</li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs muted">Mỗi tài khoản xóa tối đa 30 mục một lần và 60 lần một giờ, kể cả quản trị.</p>
      </section>
      <section className="card">
        <h2 className="mb-3 font-semibold">Đã xóa gần đây</h2>
        {logs.error && <FormMessage state={{ error: errText(logs.error) }} />}
        {!list.length && !logs.error && <p className="text-sm muted">Chưa có mục nào bị xóa.</p>}
        <ul className="divide-y divide-slate-200 dark:divide-slate-700">
          {list.map(({ main, count, name, done }) => (
            <li key={main.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0 text-sm">
                <div className="font-medium">{KIND[main.entity_type]}{name ? `: ${name}` : ''}</div>
                <div className="text-xs muted">{fmtDateTime(main.at)} · {main.actor_id ? who.get(main.actor_id) ?? 'Người dùng' : 'Hệ thống'}{count > 1 ? ` · kèm ${count - 1} mục bên trong` : ''}</div>
              </div>
              {done ? <span className="chip">Đã khôi phục</span> : <RestoreButton id={main.id} />}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
