'use client';

import { useState } from 'react';
import { KIND_LABEL, PLACE_LABEL, ROLE_LABEL, type PersonalKind } from '@/lib/attendance';
import { EVENT_KIND_LABEL } from '@/lib/types';
import { FormMessage } from '@/components/FormMessage';
import { TABLE_LABEL, type CalItem, type CalTable, type ConvertAction } from './types';

export type GroupOption = { id: string; label: string };

// Vai trò hợp với từng nhóm con của lịch cá nhân (giống biểu mẫu thêm lịch cá nhân).
const ROLES_OF: Record<PersonalKind, string[]> = {
  giang_day: ['giang_vien_chinh', 'tro_giang', 'bao_cao_vien'],
  su_kien: ['to_chuc', 'bao_cao_vien', 'tham_du'],
  cong_viec: ['thuc_hien', 'to_chuc', 'tham_du'],
  khac: ['thuc_hien', 'to_chuc', 'tham_du'],
};

// Đổi loại lịch: chọn loại đích (Lịch cá nhân với nhóm con, vai trò, nơi làm việc; Lịch nhóm với
// nhóm và loại). Lịch gặp chỉ nhận mục có thông tin khách, nên chỉ hiện khi mục nguồn có tên/email
// khách và chưa phải Lịch gặp. Hỏi xác nhận trước khi chuyển vì lịch cũ bị xóa.
export function ConvertForm({ item, groups, action, onDone }: {
  item: CalItem; groups: GroupOption[]; action: ConvertAction; onDone: (message: string) => void;
}) {
  const src = item.convert!;
  const targets: CalTable[] = (['personal_items', 'events', 'bookings'] as CalTable[]).filter((t) =>
    t === 'personal_items' ? true : t === 'events' ? src.table !== 'events' : src.table !== 'bookings' && Boolean(src.guest),
  );
  const [dst, setDst] = useState<CalTable>(targets.find((t) => t !== src.table) ?? targets[0]);
  const kinds = (Object.keys(KIND_LABEL) as PersonalKind[]).filter((k) => !(src.table === 'personal_items' && k === src.kind));
  const [kind, setKind] = useState<PersonalKind>(kinds[0]);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const sameTable = dst === src.table;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const opts: Record<string, string> = {};
    for (const k of ['kind', 'role', 'place', 'group_id']) {
      const v = f.get(k);
      if (typeof v === 'string' && v) opts[k] = v;
    }
    const where = dst === 'personal_items' ? `${TABLE_LABEL[dst]} · ${KIND_LABEL[kind]}` : TABLE_LABEL[dst];
    const msg = sameTable
      ? `Đổi "${item.title}" sang nhóm ${KIND_LABEL[kind]}?`
      : `Chuyển "${item.title}" sang ${where}?\nLịch cũ trong ${TABLE_LABEL[src.table]} sẽ bị xóa.`;
    if (!confirm(msg)) return;
    setPending(true);
    setError('');
    const res = await action(src.table, src.id, dst, opts).catch(() => ({ error: 'Không chuyển được, hãy thử lại.' }) as { error?: string; ok?: string });
    setPending(false);
    if (res.error) setError(res.error);
    else onDone(res.ok ?? `Đã chuyển sang ${TABLE_LABEL[dst]}`);
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm muted">
        Đang ở <b className="font-medium text-slate-900 dark:text-slate-100">{TABLE_LABEL[src.table]}</b>
        {src.table === 'personal_items' && src.kind ? ` · ${KIND_LABEL[src.kind as PersonalKind] ?? src.kind}` : ''}. Tiêu đề, giờ, địa điểm và ghi chú được giữ nguyên.
      </p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Chuyển sang">
        {targets.map((t) => (
          <label key={t} className="cursor-pointer">
            <input type="radio" name="dst" value={t} checked={dst === t} onChange={() => setDst(t)} className="peer sr-only" />
            <span className="chip !px-3 !py-1.5 !text-sm peer-checked:!border-brand-600 peer-checked:!bg-brand-50 peer-checked:!text-brand-600 peer-focus-visible:ring-2 dark:peer-checked:!bg-brand-900 dark:peer-checked:!text-brand-100">
              {t === src.table ? 'Đổi nhóm lịch cá nhân' : TABLE_LABEL[t]}
            </span>
          </label>
        ))}
      </div>

      {dst === 'personal_items' && (
        <>
          <div>
            <label className="label" htmlFor="cv-kind">Nhóm lịch cá nhân</label>
            <select id="cv-kind" name="kind" className="input" value={kind} onChange={(e) => setKind(e.target.value as PersonalKind)}>
              {kinds.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
            </select>
          </div>
          {!sameTable && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="cv-role">Vai trò (không bắt buộc)</label>
                <select id="cv-role" name="role" className="input" defaultValue="" key={kind}>
                  <option value="">Không ghi</option>
                  {ROLES_OF[kind].map((r) => <option key={r} value={r}>{ROLE_LABEL[r as keyof typeof ROLE_LABEL]}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="cv-place">Làm việc ở đâu (không bắt buộc)</label>
                <select id="cv-place" name="place" className="input" defaultValue="">
                  <option value="">Không ghi</option>
                  {Object.entries(PLACE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>
          )}
        </>
      )}

      {dst === 'events' && (
        groups.length === 0 ? (
          <p className="text-sm text-orange-700 dark:text-orange-300">Bạn chưa là thành viên có quyền tạo lịch ở nhóm nào.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="cv-group">Nhóm</label>
              <select id="cv-group" name="group_id" className="input" required defaultValue="">
                <option value="" disabled>Chọn nhóm</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="cv-ekind">Loại</label>
              <select id="cv-ekind" name="kind" className="input" defaultValue="meeting">
                {Object.entries(EVENT_KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          </div>
        )
      )}

      <FormMessage state={error ? { error } : null} />
      <button className="btn" disabled={pending || (dst === 'events' && groups.length === 0)}>
        {pending ? 'Đang chuyển…' : sameTable ? 'Đổi nhóm' : `Chuyển sang ${TABLE_LABEL[dst]}`}
      </button>
      {!sameTable && (
        <p className="text-xs muted">
          Lịch cũ sẽ bị xóa sau khi chuyển.{src.table === 'bookings' ? ' Khách không nhận thêm thông báo hủy nào.' : ''}
        </p>
      )}
    </form>
  );
}
