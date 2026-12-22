'use client';

import { useActionState } from 'react';
import { FormMessage } from '@/components/FormMessage';
import { SubmitButton } from '@/components/SubmitButton';
import { answerReport, sendReport } from './actions';
import { STATUS } from './labels';

export function ReportForm({ page }: { page: string }) {
  const [state, action] = useActionState(sendReport, null);
  return (
    <form action={action} className="card space-y-3">
      <fieldset className="flex flex-wrap gap-4 text-sm">
        <legend className="label">Bạn muốn gửi</legend>
        <label className="flex items-center gap-2"><input type="radio" name="kind" value="loi" defaultChecked /> Báo cáo lỗi</label>
        <label className="flex items-center gap-2"><input type="radio" name="kind" value="de_xuat" /> Đề xuất</label>
      </fieldset>
      <div><label className="label" htmlFor="bl-t">Nội dung ngắn gọn</label><input id="bl-t" name="title" required minLength={3} maxLength={160} className="input" placeholder="Ví dụ: Không kéo được thanh Gantt trên điện thoại" /></div>
      <div><label className="label" htmlFor="bl-b">Chi tiết (nếu có)</label><textarea id="bl-b" name="body" rows={4} maxLength={4000} className="input" placeholder="Bạn đang làm gì, thấy gì, mong muốn thế nào" /></div>
      <div><label className="label" htmlFor="bl-p">Trang liên quan</label><input id="bl-p" name="page" maxLength={200} className="input" defaultValue={page} placeholder="/viec" /></div>
      <FormMessage state={state} />
      <SubmitButton pendingText="Đang gửi…">Gửi</SubmitButton>
    </form>
  );
}

export function AnswerForm({ id, status, reply }: { id: string; status: string; reply: string | null }) {
  const [state, action] = useActionState(answerReport, null);
  return (
    <form action={action} className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-start gap-2">
        <select name="status" aria-label="Trạng thái" className="input sm:w-44" defaultValue={status}>
          {Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <textarea name="reply" aria-label="Phản hồi" rows={1} maxLength={2000} className="input min-w-52 flex-1" defaultValue={reply ?? ''} placeholder="Phản hồi cho người gửi" />
        <SubmitButton className="btn-secondary">Lưu</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
