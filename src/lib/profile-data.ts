import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProfileGroup } from '@/components/ProfileCard';
import { avatarUrls } from '@/lib/avatars';
import type { ProfileLink } from '@/lib/profile-links';
import type { Cv } from '@/lib/ho-so-cv';
import type { HoSoRieng } from '@/lib/ai-thay';

// Nhóm, dự án đang hoạt động của một người mà người đang xem cũng xem được (RLS tự lọc), kèm trang đặt lịch nếu đang mở.
// "Đang hoạt động": chưa lưu trữ, không phải mục cá nhân, và có việc chưa xong, có lịch chưa kết thúc hoặc có từ 2 thành viên.
// Nhóm mới lập chỉ có một người, chưa có việc hay lịch nào thì chưa hiện.
export async function loadProfileExtras(supabase: SupabaseClient, userId: string) {
  const [{ data: rows }, { data: page }, { data: settings }, { data: prof }, { data: links }, { data: dir }] = await Promise.all([
    supabase.from('group_members').select('group_id, is_manager, is_clerk, groups(name, archived_at)').eq('user_id', userId),
    supabase.from('booking_pages').select('slug, is_open').eq('user_id', userId).maybeSingle(),
    supabase.from('system_settings').select('current_admin_id').maybeSingle(),
    supabase.from('profiles').select('avatar_path').eq('id', userId).maybeSingle(),
    // Chưa chạy SQL "lien_ket_ho_so" thì bảng chưa có: coi như chưa có liên kết nào.
    supabase.from('profile_links').select('id, kind, label, url, file_path, file_name, file_size')
      .eq('user_id', userId).order('position').order('created_at'),
    supabase.rpc('group_directory'), // chỉ gồm nhóm chưa lưu trữ, không gồm mục cá nhân
  ]);
  const urls = await avatarUrls(supabase, [prof?.avatar_path]);
  type Row = { group_id: string; is_manager: boolean; is_clerk: boolean; groups: { name: string; archived_at: string | null } | null };
  const mine = ((rows ?? []) as unknown as Row[]).filter((r) => r.groups && !r.groups.archived_at);
  const { data: evs } = mine.length
    ? await supabase.from('events').select('group_id').in('group_id', mine.map((r) => r.group_id)).gte('ends_at', new Date().toISOString())
    : { data: [] };
  const upcoming = new Set((evs ?? []).map((e) => e.group_id as string));
  type Dir = { id: string; member_count: number; open_tasks: number | null };
  const info = new Map(((dir ?? []) as Dir[]).map((d) => [d.id, d]));
  const isActive = (id: string) => {
    const d = info.get(id);
    return Boolean(d && ((d.open_tasks ?? 0) > 0 || d.member_count > 1 || upcoming.has(id)));
  };
  const groups: ProfileGroup[] = mine
    .filter((r) => isActive(r.group_id))
    .map((r) => ({ id: r.group_id, name: r.groups!.name, role: r.is_manager ? 'Trưởng nhóm' : r.is_clerk ? 'Văn thư' : '' }))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  return {
    groups,
    bookingSlug: page?.is_open ? page.slug : null,
    isAdmin: settings?.current_admin_id === userId,
    avatarUrl: prof?.avatar_path ? urls.get(prof.avatar_path) ?? null : null,
    links: (links ?? []) as ProfileLink[],
  };
}

// Hồ sơ nghề nghiệp. Chưa chạy SQL "luu_theo_nguoi" thì chưa có hàm: ẩn phần này.
export async function loadCv(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.rpc('ho_so_cv', { p_user: userId });
  return (data as Cv | null) ?? null;
}

// Lựa chọn ai xem được và giá trị các ô đang để riêng. RLS chỉ trả dòng của chính người đăng nhập.
export async function loadRieng(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from('profile_rieng').select('hien, gia_tri').eq('user_id', userId).maybeSingle<HoSoRieng>();
  return data;
}
