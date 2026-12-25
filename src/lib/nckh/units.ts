import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { progressOf } from '@/lib/nckh/parse';

export const NCKH_PEOPLE_PAGE = '/#tien-do-cua-tung-giang-vien';
export type NckhPerson = { key: string; name: string; khoa: string; link: string | null; raw: string; progress: { done: number; total: number } | null; unitId: string | null };
export type NckhGroupData = { khoa: string; isKhoa: boolean; people: NckhPerson[]; units: { id: string; name: string }[]; syncedAt: string; canAssign: boolean };

type G = { id: string; name: string; kind?: string; parent_id: string | null };
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// Tên khoa trên web khác tên trên Cổng.
const ALIAS: Record<string, string> = { 'khoa kinh te quoc te': 'khoa kinh te kinh doanh quoc te' };
const khoaKey = (s: string) => ALIAS[fold(s)] ?? fold(s);
const isKhoaName = (g: { name: string; kind?: string; parent_id?: string | null }) => g.kind === 'unit' && /^(khoa|vien) /.test(fold(g.name));

// Dữ liệu Cổng NCKH cho trang nhóm: khoa/viện thấy cả khoa, bộ môn (nhóm con loại "khác") chỉ thấy người đã gán.
// Trả về null khi nhóm không phải khoa, bộ môn, hoặc Cổng không có khoa đó.
export async function nckhForGroup(supabase: SupabaseClient, group: G, all: G[], userId: string, seesAll: boolean): Promise<NckhGroupData | null> {
  const parent = all.find((g) => g.id === group.parent_id);
  const isKhoa = isKhoaName(group);
  const owner = isKhoa ? group : group.kind === 'other' && parent && isKhoaName(parent) ? parent : null;
  if (!owner) return null;
  const [rows, page, assigned, lead] = await Promise.all([
    supabase.from('nckh_rows').select('row_key, khoa, link, cells').eq('page', NCKH_PEOPLE_PAGE).order('row_key').limit(1000)
      .returns<{ row_key: string; khoa: string | null; link: string | null; cells: Record<string, string> }[]>(),
    supabase.from('nckh_pages').select('synced_at').eq('page', NCKH_PEOPLE_PAGE).maybeSingle<{ synced_at: string }>(),
    supabase.from('nckh_units').select('person_key, group_id').limit(1000).returns<{ person_key: string; group_id: string }[]>(),
    seesAll ? Promise.resolve({ data: [{ group_id: owner.id }] })
      : supabase.from('group_members').select('group_id').eq('user_id', userId).eq('is_manager', true).in('group_id', [group.id, owner.id]),
  ]);
  const mine = (rows.data ?? []).filter((r) => r.khoa && khoaKey(r.khoa) === khoaKey(owner.name));
  if (!mine.length || !page.data) return null;
  const unitOf = new Map((assigned.data ?? []).map((a) => [a.person_key, a.group_id]));
  const people = mine.map((r) => ({
    key: r.row_key, name: r.cells['Giảng viên'] || '—', khoa: r.khoa!, link: r.link, raw: r.cells['Tiến độ'] || '—',
    progress: progressOf(r.cells['Tiến độ']), unitId: unitOf.get(r.row_key) ?? null,
  })).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  return {
    khoa: mine[0].khoa!, isKhoa, people, syncedAt: page.data.synced_at, canAssign: !assigned.error && Boolean(lead.data?.length),
    units: all.filter((g) => g.parent_id === owner.id && g.kind === 'other').map((g) => ({ id: g.id, name: g.name })),
  };
}
