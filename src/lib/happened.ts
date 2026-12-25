import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { CalTable } from '@/components/calendar/types';

// Buổi tôi đã đánh dấu "đã diễn ra" (lưu cố định ở Common Workspace). Khoá trùng với external_id của lịch kéo sang đó.
const PREFIX: Record<CalTable, string> = { personal_items: 'ueb:personal:', events: 'ueb:event:', bookings: 'ueb:booking-ok:' };

export async function loadHappened(supabase: SupabaseClient, fromIso: string, toIso: string) {
  const { data, error } = await supabase.rpc('my_happened', { p_from: fromIso, p_to: toIso });
  // Chưa chạy SQL 20261225100002: ẩn nút đánh dấu, lịch vẫn hiện bình thường.
  const on = !error;
  const keys = new Set((data as string[] | null) ?? []);
  const now = Date.now();
  return {
    on,
    has: (table: CalTable, id: string) => keys.has(PREFIX[table] + id),
    // Thông tin cho nút trong ô chi tiết; chưa bắt đầu thì không có nút.
    of: (table: CalTable, id: string, startsAt: string) => (on && Date.parse(startsAt) <= now ? { table, id, done: keys.has(PREFIX[table] + id) } : undefined),
  };
}
