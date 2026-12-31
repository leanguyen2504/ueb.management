'use client';

import { useState, useTransition } from 'react';
import type { MucAiThay } from '@/lib/ai-thay';
import { setAiThay } from './actions';

// Ô chọn ai xem được một phần hồ sơ. Chọn là lưu ngay, không cần bấm Lưu.
export function ChonAiThay({ muc, ten, hien }: { muc: MucAiThay; ten: string; hien: boolean }) {
  const [pending, start] = useTransition();
  const [value, setValue] = useState(hien);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end">
      <select
        aria-label={`Ai xem được: ${ten}`} disabled={pending} value={value ? '1' : '0'}
        onChange={(e) => {
          const next = e.target.value === '1';
          setValue(next); setError(null);
          start(async () => { const r = await setAiThay(muc, next); if (r?.error) { setValue(!next); setError(r.error); } });
        }}
        className={`cursor-pointer rounded-full border border-current px-2 py-1 text-xs font-medium disabled:opacity-60 ${value
          ? 'bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300' : 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300'}`}
      >
        <option value="1">Đồng nghiệp xem được</option>
        <option value="0">Chỉ mình tôi thấy</option>
      </select>
      {error && <span role="alert" className="mt-1 text-xs text-orange-700 dark:text-orange-300">{error}</span>}
    </span>
  );
}
