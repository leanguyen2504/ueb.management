'use client';

import { useActionState, useState } from 'react';
import { FormMessage, keepOnError } from '@/components/FormMessage';
import { SubmitButton } from '@/components/SubmitButton';
import { createWork, saveSection, updateWork } from './actions';

type Options = Record<string, string>;
const Select = ({ options, ...p }: { options: Options } & React.SelectHTMLAttributes<HTMLSelectElement>) => (
  <select className="input" {...p}>{Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
);

export function NewWorkForm({ formats, statuses, venues }: { formats: { value: string; label: string; sach: boolean }[]; statuses: Options; venues: string[] }) {
  const [state, action] = useActionState(createWork, null);
  return (
    <form action={action} onReset={keepOnError} className="grid gap-3 md:grid-cols-2">
      <label className="md:col-span-2"><span className="label">Tên công trình *</span><input name="title" required minLength={2} maxLength={300} className="input" /></label>
      <label><span className="label">Dạng</span>
        <select name="format" className="input" defaultValue="article_vn">
          <optgroup label="Bài báo, luận án, đề tài">{formats.filter((f) => !f.sach).map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</optgroup>
          <optgroup label="Sách">{formats.filter((f) => f.sach).map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</optgroup>
        </select>
      </label>
      <label><span className="label">Trạng thái</span><Select name="status" options={statuses} defaultValue="idea" /></label>
      <label><span className="label">Nơi định nộp</span><input name="target_venue" list="ds-noi-nhan" maxLength={300} className="input" placeholder="Tạp chí, hội thảo, nhà xuất bản" /></label>
      <datalist id="ds-noi-nhan">{venues.map((v) => <option key={v} value={v} />)}</datalist>
      <label><span className="label">Hạn</span><input name="deadline" type="date" className="input" /></label>
      <label className="md:col-span-2"><span className="label">Câu hỏi nghiên cứu, mục đích</span><textarea name="research_question" rows={2} maxLength={4000} className="input" /></label>
      <div className="flex flex-wrap items-center gap-3 md:col-span-2"><SubmitButton pendingText="Đang tạo…">Tạo công trình</SubmitButton><FormMessage state={state} /></div>
    </form>
  );
}

export type WorkValues = { id: string; title: string; status: string; deadline: string | null; research_question: string | null; notes: string | null };
export function WorkForm({ work, statuses }: { work: WorkValues; statuses: Options }) {
  const [state, action] = useActionState(updateWork, null);
  return (
    <form action={action} onReset={(e) => e.preventDefault()} className="space-y-3">
      <input type="hidden" name="id" value={work.id} />
      <label className="block"><span className="label">Tên công trình</span><textarea name="title" required rows={2} maxLength={300} defaultValue={work.title} className="input" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label><span className="label">Trạng thái</span><Select name="status" options={statuses} defaultValue={work.status} /></label>
        <label><span className="label">Hạn</span><input name="deadline" type="date" defaultValue={work.deadline ?? ''} className="input" /></label>
      </div>
      <label className="block"><span className="label">Câu hỏi nghiên cứu, mục đích</span><textarea name="research_question" rows={3} maxLength={4000} defaultValue={work.research_question ?? ''} className="input" /></label>
      <label className="block"><span className="label">Ghi chú</span><textarea name="notes" rows={3} maxLength={8000} defaultValue={work.notes ?? ''} className="input" /></label>
      <SubmitButton>Lưu</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export type SectionValues = { id: string; content: string; status: string; updated_at: string; word_target: number | null };
export function SectionForm({ work, section, statuses, canEdit }: { work: string; section: SectionValues; statuses: Options; canEdit: boolean }) {
  const [state, action] = useActionState(saveSection, null);
  const [content, setContent] = useState(section.content);
  const words = content.trim().match(/\S+/g)?.length ?? 0;
  return (
    <form action={action} onReset={(e) => e.preventDefault()} className="space-y-2">
      <input type="hidden" name="work" value={work} />
      <input type="hidden" name="id" value={section.id} />
      <input type="hidden" name="updated_at" value={section.updated_at} />
      <textarea name="content" rows={12} value={content} onChange={(e) => setContent(e.target.value)} readOnly={!canEdit} aria-label="Nội dung mục" className="input leading-relaxed" placeholder="Viết ở đây…" />
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs muted">{words.toLocaleString('vi-VN')} từ{section.word_target ? ` / ${section.word_target.toLocaleString('vi-VN')} từ dự kiến` : ''}</span>
        {canEdit && <>
          <div className="w-36"><Select name="status" aria-label="Trạng thái mục" options={statuses} defaultValue={section.status} /></div>
          <SubmitButton>Lưu mục</SubmitButton>
        </>}
      </div>
      <FormMessage state={state} />
    </form>
  );
}
