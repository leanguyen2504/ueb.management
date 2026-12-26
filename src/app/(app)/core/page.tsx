import type { Metadata } from 'next';
import { requireSession } from '@/lib/session';
import { fmtDateTime } from '@/lib/format';
import { PageHead } from '@/components/PageHead';
import type { Column, Row, Tone } from '@/components/table/types';
import { CORE_CRITERIA, CORE_DOC_LABEL, coreDocsOf, coreRegUrl, coreStatus, criterionState } from '@/lib/core';
import { CORE_FILE_KINDS, coreFileHref, coreFileTitle, type CoreFile } from '@/lib/core-file-kinds';
import { loadHappened } from '@/lib/happened';
import type { TeachKind } from '@/lib/attendance';
import { CoreTable } from './CoreTable';
import { CoreTabs } from './tabs';
import { CoreReportButton } from './CoreReportButton';
import { EvidenceGuide, type EvidenceItem } from './EvidenceGuide';
import type { ReportReg } from '@/lib/core-report';

export const metadata: Metadata = { title: 'Thông tin CORE' };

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
  tc1: string | null;
  tc2: string | null;
  tc3: string | null;
  tc4: string | null;
  tc3_1: string | null;
  tc3_2: string | null;
  tc3_3: string | null;
  tc3_4: string | null;
  proof: boolean | null;
  dept_new: string | null;
  dept_old: string | null;
  faculty: string | null;
  approver_name: string | null;
  approver_email: string | null;
  docs: unknown;
};
type Sync = { core_email: string | null; core_name: string | null; row_count: number; synced_at: string };

const CORE_TEACH: Partial<Record<TeachKind, string>> = { dai_hoc: 'Giảng dạy', tro_giang: 'Trợ giảng (TC1)', sinh_hoat_cm: 'Sinh hoạt CM (TC2)', boi_duong: 'Bồi dưỡng (TC3)', giang_thu: 'Giảng thử (TC4)' };

const TONE: Record<string, Tone> = { muted: 'muted', warn: 'warn', ok: 'ok', bad: 'danger' };

// Độ rộng (px) chọn sao cho bảng vừa màn hình laptop: tên học phần và tài liệu rộng hơn,
// các cột ngắn (loại, trạng thái) không xuống dòng.
const COLUMNS: Column[] = [
  { key: 'course', label: 'Học phần', width: 220, maxWidth: 320 },
  { key: 'type', label: 'Loại CORE', type: 'enum', nowrap: true },
  { key: 'wave', label: 'Đợt', type: 'enum', width: 150, nowrap: true },
  { key: 'status', label: 'Trạng thái', type: 'enum', nowrap: true },
  { key: 'files', label: 'Tài liệu học phần', type: 'tags', width: 230, maxWidth: 320, help: 'Đề cương, slide, giáo trình… gắn bằng link Drive hoặc tải tệp lên' },
  { key: 'lich', label: 'Lịch', width: 170, maxWidth: 240, help: 'Buổi trên Lịch cá nhân gắn với học phần này: đã diễn ra và đã đánh dấu / chưa đánh dấu hoặc sắp tới' },
  { key: 'head', label: 'Trưởng bộ môn', width: 170, maxWidth: 240, help: 'Người phê duyệt CORE của học phần (Trưởng bộ môn / Giám đốc lĩnh vực). Bấm để gửi email.' },
  { key: 'evidence', label: 'Minh chứng trên CORE', type: 'tags', width: 200, maxWidth: 300, help: 'Tệp đã đính kèm trên core.tradavn.com (do nút đồng bộ đọc về). Bấm để mở đăng ký trên CORE.' },
  { key: 'proof', label: 'Minh chứng GD độc lập', type: 'enum', nowrap: true, help: 'Đã tích ô “Minh chứng giảng dạy độc lập học phần đăng ký” trên CORE (cần đính kèm ít nhất 1 tệp)' },
  ...CORE_CRITERIA.map((c): Column => ({ key: c.key, label: c.short, type: 'enum', nowrap: true, help: `Tiêu chuẩn ${c.short.slice(2)}: ${c.label}` })),
  { key: 'opinion', label: 'Ý kiến duyệt', width: 160, maxWidth: 280 },
  { key: 'approve', label: 'Kết quả duyệt', type: 'enum', hidden: true, nowrap: true },
  { key: 'since', label: 'Đổi trạng thái', type: 'date', nowrap: true, hidden: true },
  { key: 'dept', label: 'Bộ môn', type: 'enum', hidden: true },
];

// Đăng ký CORE giảng dạy của chính người xem, do nút "Đồng bộ Jira → UEB" đọc từ core.tradavn.com.
// Chỉ đọc: muốn đăng ký, sửa hay xin xoá thì làm trên trang CORE rồi bấm nút để cập nhật lại.
export default async function CorePage() {
  const { supabase, userId } = await requireSession();
  const [{ data: regs }, { data: sync }, { data: contacts }, filesRes, { data: guide }, lichRes, happened] = await Promise.all([
    supabase.from('core_registrations')
      .select('reg_id, status, approve_status, course_code, course_name, core_type, wave_name, department_name, approve_opinion, training_opinion, delete_reason, created_at_source, updated_at_source, status_since, tc1:raw->>tc1New, tc2:raw->>tc2New, tc3:raw->>tc3New, tc4:raw->>tc4New, tc3_1:raw->>tc3_1, tc3_2:raw->>tc3_2, tc3_3:raw->>tc3_3, tc3_4:raw->>tc3_4, proof:raw->independentTeachingProof, dept_new:raw->course->newDepartment->>name, dept_old:raw->course->>departmentName, faculty:raw->course->>facultyName, approver_name:raw->_approver->>name, approver_email:raw->_approver->>email, docs:raw->_documents')
      .order('status_since', { ascending: false }).limit(2000).returns<Reg[]>(),
    supabase.from('core_sync').select('core_email, core_name, row_count, synced_at').maybeSingle<Sync>(),
    supabase.from('hc_library').select('tieu_de, ghi_chu, url, nguon').eq('kind', 'lien_he').like('url', 'mailto:%').returns<{ tieu_de: string; ghi_chu: string | null; url: string; nguon: string | null }[]>(),
    supabase.from('core_course_files').select('id, course_key, kind, label, url, file_path, file_name, file_size')
      .order('kind').order('created_at').returns<CoreFile[]>(),
    // Chưa chạy SQL 20261225000001 thì không có bảng: phần danh mục tự ẩn.
    supabase.from('core_evidence_guide').select('id, part, title, description, examples, requirement, note, source')
      .order('sort').returns<EvidenceItem[]>(),
    // Chưa chạy SQL 20261225100002 thì cột Lịch tự ẩn.
    supabase.from('personal_items').select('id, core_course, teach_kind').eq('owner_id', userId).neq('status', 'declined').not('core_course', 'is', null).limit(5000)
      .returns<{ id: string; core_course: string; teach_kind: TeachKind | null }[]>(),
    loadHappened(supabase, '2000-01-01T00:00:00Z', new Date().toISOString()),
  ]);
  const lichOn = !lichRes.error && happened.on;
  // Mỗi học phần: số buổi đã đánh dấu diễn ra theo loại (trợ giảng = TC1…), và số buổi còn lại.
  const lichText = (code: string | null) => {
    const mine = (lichRes.data ?? []).filter((i) => i.core_course === code);
    if (!mine.length) return null;
    const done = mine.filter((i) => happened.has('personal_items', i.id));
    const byKind = new Map<string, number>();
    for (const i of done) { const k = (i.teach_kind && CORE_TEACH[i.teach_kind]) || 'Khác'; byKind.set(k, (byKind.get(k) ?? 0) + 1); }
    return [...[...byKind].map(([k, n]) => `${k}: ${n} buổi`), mine.length > done.length && `${mine.length - done.length} chưa đánh dấu`].filter(Boolean).join(' · ');
  };
  // Chưa chạy SQL 20261223000001 thì ẩn nút đính kèm, bảng vẫn hiện bình thường.
  const filesOn = !filesRes.error;
  const files = filesRes.data ?? [];
  const courseOf: Record<string, { key: string; name: string }> = {};
  const list = regs ?? [];
  const count = (s: string) => list.filter((r) => (r.status || '').toUpperCase() === s).length;
  const today = new Date();
  // Danh bạ (thẻ Hành chính → liên hệ) theo email: lấy học hàm, học vị và trang hồ sơ của Trưởng bộ môn.
  const contactOf = new Map((contacts ?? []).map((c) => [c.url.slice(7).toLowerCase(), c]));
  const deptOf = (r: Reg) => r.department_name || r.dept_new || r.dept_old || null;
  const report: ReportReg[] = list.map((r) => ({
    code: r.course_code, name: r.course_name, dept: deptOf(r), faculty: r.faculty, coreType: r.core_type, status: r.status,
    wave: r.wave_name, createdAt: r.created_at_source, proof: r.proof,
    head: r.approver_email ? (contactOf.get(r.approver_email.toLowerCase())?.tieu_de || r.approver_name || '') : '', headEmail: r.approver_email,
    docs: coreDocsOf(r.docs).map((d) => `${CORE_DOC_LABEL[d.category] ?? d.category}: ${d.name}`), tc1: r.tc1, tc2: r.tc2, tc3: r.tc3, tc4: r.tc4,
  }));
  // Đếm số đăng ký đã hoàn thành từng tiêu chuẩn (bỏ đăng ký đã xoá, bị từ chối).
  const live = list.filter((r) => !['DELETED', 'REJECTED'].includes((r.status || '').toUpperCase()));
  const done = (k: 'tc1' | 'tc2' | 'tc3' | 'tc4') => live.filter((r) => criterionState(r[k], today).tone === 'ok').length;
  const dated = (k: 'tc1' | 'tc2' | 'tc3' | 'tc4') => live.filter((r) => criterionState(r[k], today).date).length;

  const rows: Row[] = list.map((r) => {
    const st = coreStatus(r.status);
    const key = r.course_code || r.course_name;
    if (key) courseOf[r.reg_id] = { key, name: [r.course_name, r.course_code].filter(Boolean).join(' · ') };
    const mine = key ? files.filter((f) => f.course_key === key) : [];
    const opinion = [r.approve_opinion, r.training_opinion && `Phòng Đào tạo: ${r.training_opinion}`, r.delete_reason && `Lý do xoá: ${r.delete_reason}`]
      .filter(Boolean).join(' · ');
    return {
      id: r.reg_id,
      tone: (r.status || '').toUpperCase() === 'REJECTED' ? 'warn' : undefined,
      cells: {
        course: { v: r.course_name || r.course_code || r.reg_id, sub: r.course_name && r.course_code ? r.course_code : undefined },
        type: r.core_type,
        lich: lichText(r.course_code),
        wave: r.wave_name,
        files: { items: mine.map((f) => ({ t: `${CORE_FILE_KINDS[f.kind]}: ${coreFileTitle(f)}`, href: coreFileHref(f) })) },
        status: { v: st.label, tone: TONE[st.tone] },
        approve: r.approve_status ? coreStatus(r.approve_status).label : null,
        opinion: opinion || null,
        since: { v: r.status_since.slice(0, 10), title: fmtDateTime(r.status_since) },
        dept: deptOf(r),
        head: r.approver_email
          ? { v: contactOf.get(r.approver_email.toLowerCase())?.tieu_de || r.approver_name || r.approver_email, href: `mailto:${r.approver_email}`, sub: r.approver_email, title: contactOf.get(r.approver_email.toLowerCase())?.ghi_chu || undefined }
          : null,
        evidence: { items: coreDocsOf(r.docs).map((d) => ({ t: `${CORE_DOC_LABEL[d.category] ?? d.category}: ${d.name}`, href: coreRegUrl(r.reg_id), ext: true })) },
        proof: r.proof ? { v: 'Đã có', tone: 'ok' } : { v: 'Chưa', tone: 'muted' },
        ...Object.fromEntries(CORE_CRITERIA.map((c) => {
          const s = criterionState(r[c.key], today);
          return [c.key, { v: s.label, tone: s.tone, title: `${c.short}: ${c.label}` }];
        })),
      },
      detail: [
        { label: 'Đổi trạng thái lúc', value: fmtDateTime(r.status_since), cols: ['since'] },
        { label: 'Tạo trên CORE', value: fmtDateTime(r.created_at_source) },
        { label: 'Sửa lần cuối trên CORE', value: fmtDateTime(r.updated_at_source) },
        ...[r.tc3_1, r.tc3_2, r.tc3_3, r.tc3_4].map((v, i) => ({ label: `TC3 – nội dung ${i + 1}`, value: v || null })).filter((d) => d.value),
      ],
    };
  });

  return (
    <div>
      <CoreTabs current="dang-ky" />
      <PageHead title="Thông tin CORE"
        sub={sync
          ? `Tài khoản CORE ${sync.core_name || sync.core_email || ''} · cập nhật lúc ${fmtDateTime(sync.synced_at)}. Chỉ bạn xem được.`
          : 'Chưa có dữ liệu. Mở trang CORE, đăng nhập, rồi bấm nút “Đồng bộ Jira → UEB” trên thanh dấu trang.'}
        actions={<div className="flex flex-wrap gap-2"><CoreReportButton regs={report} teacher={sync?.core_name || sync?.core_email || 'Giảng viên'} /><a className="btn" href={CORE_SITE} target="_blank" rel="noopener noreferrer">Mở trang đăng ký CORE ↗</a></div>} />

      {sync && (
        <div className="mb-4 flex flex-wrap gap-2 text-sm">
          <span className="chip">Tổng {list.length}</span>
          <span className="chip">Chờ duyệt {count('PENDING')}</span>
          <span className="chip">Đã duyệt {count('APPROVED')}</span>
          <span className="chip">Bị trả lại {count('REJECTED')}</span>
          <span className="chip">Nháp {count('DRAFT')}</span>
        </div>
      )}

      <section className="card mb-4 p-4">
        <h2 className="mb-2 text-sm font-semibold">Tiêu chuẩn để được dạy độc lập học phần CORE</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left muted">
                <th className="py-1 pr-3 font-medium">Mã</th>
                <th className="py-1 pr-3 font-medium min-w-32">Tiêu chuẩn</th>
                <th className="py-1 pr-3 font-medium min-w-56">Minh chứng cần có trên CORE</th>
                {sync && <th className="py-1 pr-3 font-medium whitespace-nowrap">Đã hoàn thành</th>}
                {sync && <th className="py-1 font-medium whitespace-nowrap">Đã đặt hạn</th>}
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-200 dark:border-slate-700">
                <td className="py-1 pr-3 font-semibold whitespace-nowrap">Minh chứng</td>
                <td className="py-1 pr-3">Minh chứng giảng dạy độc lập học phần đăng ký</td>
                <td className="py-1 pr-3">Ít nhất 1 tệp đính kèm, rồi tích ô xác nhận</td>
                {sync && <td className="py-1 pr-3">{live.filter((r) => r.proof).length}/{live.length}</td>}
                {sync && <td className="py-1">–</td>}
              </tr>
              {CORE_CRITERIA.map((c) => (
                <tr key={c.key} className="border-t border-slate-200 dark:border-slate-700">
                  <td className="py-1 pr-3 font-semibold whitespace-nowrap">{c.short}</td>
                  <td className="py-1 pr-3">{c.label}</td>
                  <td className="py-1 pr-3">Ngày hoàn thành dự kiến (Due Date) và tài liệu minh chứng; tích hoàn thành khi xong{c.key === 'tc3' ? '. Ghi tối đa 4 nội dung bồi dưỡng' : ''}</td>
                  {sync && <td className="py-1 pr-3">{done(c.key)}/{live.length}</td>}
                  {sync && <td className="py-1">{dated(c.key)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs muted">Cột TC1–TC4 trong bảng dưới: “Đã hoàn thành”, “Hạn dd/mm/yyyy”, “Quá hạn” hoặc “Chưa có”. Số liệu tính trên các đăng ký chưa bị xoá hay từ chối.</p>
        <EvidenceGuide items={guide ?? []} />
      </section>

      <CoreTable columns={lichOn ? COLUMNS : COLUMNS.filter((c) => c.key !== 'lich')} rows={rows} files={files} courseOf={courseOf} enabled={filesOn} />

      <details className="mt-6 text-sm muted">
        <summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-300">Cách cập nhật</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Mở <a className="underline" href={CORE_SITE} target="_blank" rel="noopener noreferrer">core.tradavn.com</a>, đăng nhập bằng email trường, rồi bấm nút “Đồng bộ Jira → UEB” (cùng nút dùng cho Jira và chấm công).</li>
          <li>Nút đọc mục “Đăng ký của tôi” bằng phiên đăng nhập CORE của bạn trong trình duyệt; mật khẩu và mã đăng nhập CORE không gửi về web này. Để tab CORE mở thì tự cập nhật mỗi 10 phút.</li>
          <li>Web chỉ đọc từ CORE. Đăng ký mới, sửa hay xin xoá làm trên trang CORE, rồi bấm nút để cập nhật lại ở đây.</li>
          <li>Chỉ lưu khi email đăng nhập CORE trùng email tài khoản web.</li>
          <li>“Tải báo cáo Excel”: trang Tổng quan và danh sách CORE 1 (bộ môn mình), CORE 2 (bộ môn khác cùng khoa), CORE 3 (ngoài khoa), kèm tiêu chuẩn TC1–TC4. Bộ môn của bạn được suy ra từ các đăng ký đã khai CORE 1. Nút “Excel” trong bảng chỉ tải phần đang lọc.</li>
          <li>Cột “Lịch”: bấm “＋ Lịch” để thêm buổi trợ giảng, sinh hoạt chuyên môn, bồi dưỡng, giảng thử của học phần vào Lịch cá nhân. Khi buổi đó diễn ra, mở trên lịch và bấm “Đã diễn ra” để đếm vào đây và lưu cố định sang Common Workspace.</li>
          <li>Cột “Trưởng bộ môn” và “Minh chứng trên CORE”: nút đồng bộ đọc thêm người phê duyệt của từng học phần và tên các tệp đã đính kèm trên CORE (không tải nội dung tệp). Học hàm, học vị lấy từ danh bạ ở thẻ Hành chính.</li>
          <li>Cột “Tài liệu học phần”: bấm “＋ Đính kèm” để dán link Google Drive hoặc tải tệp (đề cương, slide…). Tài liệu gắn theo mã học phần, dùng chung cho mọi đợt, và không bị mất khi đồng bộ lại từ CORE.</li>
        </ul>
      </details>
    </div>
  );
}
