'use server';

// Tài liệu học phần ở trang Đăng ký CORE giảng dạy: link (Google Drive...) hoặc tệp tải lên,
// gắn theo mã học phần. Quyền do RLS của bảng core_course_files và của Storage (bucket core-files)
// kiểm tra: chỉ chủ tài khoản (SQL 20261223000001_tai_lieu_hoc_phan_core.sql).
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { errText } from '@/lib/format';
import type { FormState } from '@/components/FormMessage';
import { CORE_FILE_KINDS, type CoreFileKind } from '@/lib/core-file-kinds';

const BUCKET = 'core-files';
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const SQL_HINT = 'Chưa bật mục Tài liệu học phần: quản trị cần chạy SQL 20261223000001_tai_lieu_hoc_phan_core.sql.';
const URL_RE = /^https:\/\/\S+$/i;
const uuidOrNull = (v: unknown) => (typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v) ? v : null);
const missingSql = (m?: string) => /core_course_files|bucket not found|schema cache/i.test(m ?? '');
const kindOf = (v: unknown): CoreFileKind => (typeof v === 'string' && v in CORE_FILE_KINDS ? (v as CoreFileKind) : 'khac');
const courseOf = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 200) : '');

function safeFileName(name: string) {
  const base = name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9._-]+/g, '_').replace(/_+/g, '_').replace(/^[._]+/, '');
  return (base || 'tep').slice(-120);
}

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, uid: data.user?.id ?? null };
}

// Trình duyệt xin link tải lên, tự tải thẳng lên Storage, rồi gọi attachCoreFiles để ghi lại.
export async function prepareCoreUpload(input: { files: { name: string; size: number }[] }):
  Promise<{ error: string } | { uploads: { path: string; token: string }[] }> {
  if (!input.files.length || input.files.length > 20) return { error: 'Mỗi lần tải tối đa 20 tệp.' };
  const big = input.files.find((f) => f.size > MAX_FILE_BYTES);
  if (big) return { error: `Tệp "${big.name}" quá lớn (tối đa 50 MB). Tệp lớn hơn hãy để trên Drive rồi dán link.` };
  const { supabase, uid } = await me();
  if (!uid) return { error: 'Phiên đăng nhập đã hết, hãy đăng nhập lại.' };
  const uploads: { path: string; token: string }[] = [];
  for (const f of input.files) {
    const path = `${uid}/${crypto.randomUUID()}/${safeFileName(f.name)}`;
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !data) return { error: /bucket not found/i.test(error?.message ?? '') ? SQL_HINT : `Không chuẩn bị được chỗ lưu tệp: ${error?.message ?? ''}` };
    uploads.push({ path, token: data.token });
  }
  return { uploads };
}

export async function attachCoreFiles(input: {
  course: string; kind: string; label?: string;
  files: { path: string; name: string; size: number }[]; links: string[];
}): Promise<FormState> {
  const course_key = courseOf(input.course);
  if (!course_key) return { error: 'Thiếu mã học phần.' };
  const kind = kindOf(input.kind);
  const { supabase, uid } = await me();
  if (!uid) return { error: 'Phiên đăng nhập đã hết, hãy đăng nhập lại.' };
  const files = input.files.filter((f) => f.path.startsWith(`${uid}/`) && !f.path.includes('..') && f.path.length <= 400);
  const links = [...new Set(input.links.map((l) => l.trim()).filter((l) => URL_RE.test(l) && l.length <= 1000))].slice(0, 20);
  if (!files.length && !links.length) return { error: 'Không có tệp hay link nào để thêm.' };
  const label = (input.label ?? '').trim().slice(0, 300) || null;
  const stem = (n: string) => n.replace(/\.[A-Za-z0-9]{1,6}$/, '').slice(0, 300);
  const rows = [
    ...files.map((f) => ({ user_id: uid, course_key, kind, label: label ?? (stem(f.name) || null), file_path: f.path, file_name: f.name.slice(0, 255), file_size: Math.max(0, Math.round(f.size)) })),
    ...links.map((url) => ({ user_id: uid, course_key, kind, label, url })),
  ];
  const { error } = await supabase.from('core_course_files').insert(rows);
  if (error) {
    if (files.length) await supabase.storage.from(BUCKET).remove(files.map((f) => f.path));
    return { error: missingSql(error.message) ? SQL_HINT : errText(error) };
  }
  revalidatePath('/jira/core');
  return { ok: `Đã đính kèm ${rows.length} tài liệu.` };
}

export async function deleteCoreFile(id: string): Promise<FormState> {
  const fid = uuidOrNull(id);
  if (!fid) return { error: 'Thiếu tài liệu cần gỡ.' };
  const { supabase } = await me();
  const { data: old } = await supabase.from('core_course_files').select('file_path').eq('id', fid).maybeSingle<{ file_path: string | null }>();
  const { count, error } = await supabase.from('core_course_files').delete({ count: 'exact' }).eq('id', fid);
  if (error) return { error: errText(error) };
  if (count && old?.file_path) await supabase.storage.from(BUCKET).remove([old.file_path]);
  revalidatePath('/jira/core');
  return { ok: 'Đã gỡ tài liệu.' };
}

export async function updateCoreFile(input: { id: string; kind: string; label: string }): Promise<FormState> {
  const fid = uuidOrNull(input.id);
  if (!fid) return { error: 'Thiếu tài liệu cần sửa.' };
  const { supabase } = await me();
  const { data, error } = await supabase.from('core_course_files')
    .update({ kind: kindOf(input.kind), label: input.label.trim().slice(0, 300) || null }).eq('id', fid).select('id');
  if (error) return { error: errText(error) };
  if (!data?.length) return { error: 'Không tìm thấy tài liệu này.' };
  revalidatePath('/jira/core');
  return { ok: 'Đã lưu.' };
}
