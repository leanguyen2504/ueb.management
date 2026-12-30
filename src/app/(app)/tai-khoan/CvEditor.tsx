'use client';

import { useActionState, useState, useTransition } from 'react';
import { CvLine } from '@/components/CvList';
import { AiThay } from '@/components/AiThay';
import { FormMessage, keepOnError, type FormState } from '@/components/FormMessage';
import { SubmitButton } from '@/components/SubmitButton';
import { CV_SECTIONS, cvItems, cvLines, cvSkills, str, type Cv, type CvField, type CvItem, type CvSection } from '@/lib/ho-so-cv';
import { removeCvItem, saveCvItem, saveSkills } from './cv-actions';

function Field({ f, item }: { f: CvField; item?: CvItem }) {
  const value = str(item?.[f.key]);
  const p = { name: f.key, required: f.required, maxLength: f.max, placeholder: f.placeholder, defaultValue: value, className: 'input' };
  if (f.type === 'checkbox') return <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name={f.key} defaultChecked={Boolean(item?.[f.key])} />{f.label}</label>;
  return (
    <label className={f.wide ? 'sm:col-span-2' : ''}><span className="label">{f.label}{f.required ? ' *' : ''}</span>
      {f.type === 'textarea' ? <textarea rows={3} {...p} />
        : f.type === 'select' ? <select name={f.key} defaultValue={value} className="input"><option value="" />{[...new Set([...(f.options ?? []), ...(value ? [value] : [])])].map((o) => <option key={o}>{o}</option>)}</select>
          : <input type={f.type === 'month' ? 'month' : 'text'} inputMode={f.type === 'url' ? 'url' : undefined} {...p} />}
    </label>
  );
}

function ItemForm({ section, item, close }: { section: CvSection; item?: CvItem; close: () => void }) {
  const [state, action] = useActionState(async (prev: FormState, fd: FormData) => {
    const r = await saveCvItem(prev, fd);
    if (r?.ok) close();
    return r;
  }, null);
  return (
    <form action={action} onReset={keepOnError} className="mt-2 grid w-full gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2 dark:border-slate-700">
      <input type="hidden" name="muc" value={section.key} />
      {item && <input type="hidden" name="id" value={str(item.id)} />}
      {section.fields.map((f) => <Field key={f.key} f={f} item={item} />)}
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2"><SubmitButton>Lưu</SubmitButton><button type="button" className="btn-secondary" onClick={close}>Hủy</button></div>
      <div className="sm:col-span-2"><FormMessage state={state} /></div>
    </form>
  );
}

function Section({ section, items, canDelete }: { section: CvSection; items: CvItem[]; canDelete: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState<FormState>(null);
  const [pending, start] = useTransition();
  const small = 'rounded px-1.5 py-0.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800';
  return (
    <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
      <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{section.title}</h3>
        <button type="button" className={small} onClick={() => setOpen('')}>＋ {section.add}</button></div>
      {open === '' && <ItemForm section={section} close={() => setOpen(null)} />}
      {items.length > 0 && (
        <ul className="mt-2 space-y-3">
          {items.map((it, i) => {
            const id = str(it.id), name = cvLines(it).name;
            return (
              <li key={id || i}>
                <div className="flex items-start gap-2"><CvLine item={it} />
                  {id && <button type="button" className={small} aria-label={`Sửa ${name}`} onClick={() => setOpen(open === id ? null : id)}>Sửa</button>}
                  {id && canDelete && <button type="button" disabled={pending} className={`${small} text-orange-700 dark:text-orange-300`} aria-label={`Xóa ${name}`}
                    onClick={() => { if (confirm(`Xóa "${name}" khỏi hồ sơ?`)) start(async () => setMsg(await removeCvItem(section.key, id))); }}>Xóa</button>}
                </div>
                {id && open === id && <ItemForm section={section} item={it} close={() => setOpen(null)} />}
              </li>
            );
          })}
        </ul>
      )}
      {msg?.error && <FormMessage state={msg} />}
    </div>
  );
}

export function CvEditor({ data }: { data: Cv }) {
  const [state, action] = useActionState(saveSkills, null);
  const cw = data.nguon === 'cw';
  const skills = cvSkills(data.cv).join('\n');
  return (
    <section className="card space-y-4">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Hồ sơ nghề nghiệp</h2><AiThay rieng={cw} /></div>
        <p className="mt-1 text-sm muted">{cw
          ? 'Dữ liệu chính ở Common Workspace, sửa ở đây là sửa thẳng bên đó. Chỉ bạn thấy phần này trên web UEB. Muốn xóa mục thì xóa bên Common Workspace.'
          : 'Bạn tự thêm, sửa, xóa. Đồng nghiệp đã đăng nhập xem được phần này trên hồ sơ của bạn.'}</p>
      </div>
      {CV_SECTIONS.map((s) => <Section key={s.key} section={s} items={cvItems(data.cv, s.key)} canDelete={!cw} />)}
      <form action={action} onReset={(e) => e.preventDefault()} className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-700">
        <label className="block"><span className="mb-2 block font-semibold">Kỹ năng</span><textarea key={skills} name="skills" rows={3} defaultValue={skills} className="input" placeholder="Mỗi dòng một kỹ năng" /></label>
        <SubmitButton>Lưu kỹ năng</SubmitButton>
        <FormMessage state={state} />
      </form>
    </section>
  );
}
