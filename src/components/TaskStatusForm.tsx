'use client';

import { useState } from 'react';
import { SubmitButton } from '@/components/SubmitButton';
import { setTaskStatus } from '@/lib/work';
import { TASK_STATUS_LABEL, type TaskStatus } from '@/lib/types';

/** Đổi trạng thái (và % tiến độ) ngay trên hàng việc; nút Lưu chỉ hiện khi có thay đổi chưa lưu. */
export function TaskStatusForm({ id, status, progress, showProgress }: { id: string; status: TaskStatus; progress: number | null; showProgress: boolean }) {
  const [dirty, setDirty] = useState(false);
  const check = (e: React.FormEvent<HTMLFormElement>) => {
    const f = new FormData(e.currentTarget);
    setDirty(f.get('status') !== status || (showProgress && f.get('progress') !== String(progress ?? '')));
  };
  return (
    <form action={setTaskStatus} onChange={check} onReset={() => setDirty(false)} className="flex items-center gap-1">
      <input type="hidden" name="id" value={id} />
      {showProgress && (
        <input name="progress" type="number" min={0} max={100} step={5} defaultValue={progress ?? ''} placeholder="%" className="input w-16 px-2 py-1 text-xs" aria-label="Tiến độ (%)" />
      )}
      <select name="status" defaultValue={status} className="input w-auto px-2 py-1 text-xs" aria-label="Trạng thái">
        {Object.entries(TASK_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      {dirty && <SubmitButton className="btn px-2.5 py-1 text-xs">Lưu</SubmitButton>}
    </form>
  );
}
