import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import data from './research-templates.json';

// Công cụ nghiên cứu bản gọn: đọc, ghi CHUNG dữ liệu với Common Workspace (schema cw, cùng cơ sở dữ liệu,
// cùng tài khoản). RLS của cw: chỉ chủ công trình và người được mời xem được.
// research-templates.json là bản sao khung soạn ở klea_workspace/common-workspace/app/research-templates.js.
export type Section = { key: string; title: string; guide: string | null; word_target: number | null; checklist: { text: string; done: boolean }[]; position: number };
export const FORMATS = data as Record<string, { label: string; short: string; sach: boolean; sections: Section[] }>;

export const STATUS: Record<string, string> = {
  idea: 'Ý tưởng', design: 'Chuẩn bị đề cương', data: 'Thu thập dữ liệu', analysis: 'Phân tích', writing: 'Đang viết',
  submitted: 'Đã nộp', revision: 'Sửa theo phản biện', accepted: 'Được chấp nhận', published: 'Đã xuất bản', paused: 'Tạm dừng',
};
export const SECTION_STATUS: Record<string, string> = { todo: 'Chưa viết', draft: 'Đang viết', done: 'Xong' };
export const VENUE_KIND: Record<string, string> = { journal_intl: 'Tạp chí quốc tế', journal_vn: 'Tạp chí trong nước', conference: 'Hội thảo' };

export type Work = {
  id: string; owner_id: string; code: string | null; title: string; format: string; status: string; deadline: string | null;
  target_venue: string | null; research_question: string | null; notes: string | null; updated_at: string;
};
export const WORK_COLUMNS = 'id, owner_id, code, title, format, status, deadline, target_venue, research_question, notes, updated_at';

export const cw = (supabase: SupabaseClient) => supabase.schema('cw');
export const formatOptions = () => Object.entries(FORMATS).map(([value, f]) => ({ value, label: f.label, sach: f.sach }));
export const isUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);

// Tài khoản của chính người này (một người có thể có nhiều email liên kết bên Common Workspace).
export async function myIds(supabase: SupabaseClient, userId: string) {
  const { data } = await cw(supabase).rpc('my_user_ids');
  return new Set<string>([userId, ...((data as string[] | null) ?? [])]);
}
