import type { Metadata } from 'next';
import { PageHead } from '@/components/PageHead';
import { fmtDateTime } from '@/lib/format';
import { requireSession } from '@/lib/session';
import { AnswerForm, ReportForm } from './forms';
import { KIND, STATUS } from './labels';

export const metadata: Metadata = { title: 'Báo cáo lỗi / Đề xuất' };

type Row = { id: string; kind: string; title: string; body: string | null; page: string | null; status: string; reply: string | null; created_by: string; created_at: string };

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ tu?: string | string[] }> }) {
  const { supabase, ctx } = await requireSession();
  const { tu } = await searchParams;
  const page = typeof tu === 'string' && tu.startsWith('/') ? tu.split(/[?#]/)[0].slice(0, 200) : '';
  const { data, error } = await supabase.from('feedback_reports')
    .select('id, kind, title, body, page, status, reply, created_by, created_at')
    .order('created_at', { ascending: false }).limit(200);
  const rows = (data as Row[] | null) ?? [];
  // Quản trị thấy mục của mọi người nên cần tên người gửi.
  const { data: people } = ctx.is_admin && rows.length
    ? await supabase.from('profiles').select('id, full_name, email').in('id', [...new Set(rows.map((r) => r.created_by))])
    : { data: null };
  const names = new Map(((people as { id: string; full_name: string | null; email: string }[] | null) ?? []).map((p) => [p.id, p.full_name || p.email]));

  return (
    <>
      <PageHead title="Báo cáo lỗi / Đề xuất" sub="Gặp lỗi hoặc muốn hệ thống tốt hơn, bạn ghi ở đây. Quản trị hệ thống nhận thông báo và phản hồi lại cho bạn." />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <ReportForm key={page} page={page} />
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{ctx.is_admin ? 'Tất cả báo lỗi, đề xuất' : 'Bạn đã gửi'}</h2>
          {error && <p role="alert" className="text-sm text-orange-700 dark:text-orange-300">Chưa tải được danh sách. Bạn thử tải lại trang.</p>}
          {!error && !rows.length && <p className="text-sm muted">Chưa có mục nào.</p>}
          {rows.map((r) => (
            <article key={r.id} className="card">
              <div className="flex flex-wrap items-center gap-2"><span className="chip">{KIND[r.kind]}</span><span className="chip">{STATUS[r.status]}</span><span className="text-xs muted">{fmtDateTime(r.created_at)}{names.has(r.created_by) ? ` · ${names.get(r.created_by)}` : ''}{r.page ? ` · ${r.page}` : ''}</span></div>
              <h3 className="mt-2 break-words font-semibold">{r.title}</h3>
              {r.body && <p className="mt-1 whitespace-pre-wrap break-words text-sm">{r.body}</p>}
              {ctx.is_admin ? <AnswerForm id={r.id} status={r.status} reply={r.reply} /> : r.reply && <p className="mt-2 whitespace-pre-wrap break-words text-sm"><span className="font-semibold">Phản hồi: </span>{r.reply}</p>}
            </article>
          ))}
        </section>
      </div>
    </>
  );
}
