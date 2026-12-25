'use client';

// Gán giảng viên trên Cổng NCKH vào bộ môn: tích chọn, hoặc dán danh sách tên để tự tích.
import { useState, useTransition } from 'react';
import { FormMessage, type FormState } from '@/components/FormMessage';
import { setNckhUnit } from '@/lib/nckh/actions';

type Person = { key: string; name: string };
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
// Giữ dấu để không nhầm "Hà" với "Hạ"; bỏ số thứ tự, học hàm, học vị ở đầu.
const clean = (s: string) => s.normalize('NFC').toLowerCase().replace(/^[\s\d.)\-•]+/, '').replace(/^((pgs|gs|ts|tskh|ths|cn|ncs|cô|thầy)[.\s]+)+/, '').split(/[\t,;(]/)[0].replace(/\s+/g, ' ').trim();

export function NckhAssign({ groupId, mine, free, taken }: { groupId: string; mine: Person[]; free: Person[]; taken: { name: string; unit: string }[] }) {
  const [mode, setMode] = useState<'' | 'them' | 'go'>('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [q, setQ] = useState('');
  const [names, setNames] = useState('');
  const [state, setState] = useState<FormState>(null);
  const [pending, start] = useTransition();
  const list = mode === 'go' ? mine : free;
  const open = (m: 'them' | 'go') => { setMode(mode === m ? '' : m); setPicked(new Set()); setQ(''); setState(null); };
  const toggle = (k: string) => setPicked((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  function matchNames() {
    const want = names.split('\n').map(clean).filter(Boolean);
    const next = new Set(picked);
    const missing: string[] = [], twice: string[] = [];
    for (const w of want) {
      const hit = list.filter((p) => clean(p.name) === w);
      if (hit.length === 1) next.add(hit[0].key);
      else if (hit.length > 1) twice.push(w);
      else {
        const t = taken.find((x) => clean(x.name) === w);
        if (!mine.some((p) => clean(p.name) === w)) missing.push(t ? `${t.name} (đang ở ${t.unit})` : w);
      }
    }
    setPicked(next);
    const notes = [missing.length ? `Không khớp: ${missing.join(', ')}.` : '', twice.length ? `Trùng tên, hãy tự tích: ${twice.join(', ')}.` : ''].filter(Boolean).join(' ');
    setState(notes ? { error: notes } : { ok: `Đã tích ${next.size} người. Kiểm tra rồi bấm lưu.` });
  }
  const save = () => start(async () => {
    const r = await setNckhUnit(groupId, [...picked], mode !== 'go');
    setState(r);
    if (r?.ok) { setPicked(new Set()); setNames(''); }
  });

  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" aria-expanded={mode === 'them'} onClick={() => open('them')}>＋ Gán giảng viên</button>
        {mine.length > 0 && <button type="button" className="btn-secondary" aria-expanded={mode === 'go'} onClick={() => open('go')}>Gỡ khỏi bộ môn</button>}
      </div>
      {mode && (
        <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
          {mode === 'them' && (
            <div>
              <label htmlFor="nckh-names" className="text-sm font-medium">Dán danh sách tên, mỗi người một dòng (không bắt buộc)</label>
              <textarea id="nckh-names" rows={3} value={names} onChange={(e) => setNames(e.target.value)} className="input mt-1" />
              <button type="button" className="btn-secondary mt-1 text-sm" disabled={!names.trim()} onClick={matchNames}>Tích theo danh sách</button>
            </div>
          )}
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên…" aria-label="Tìm tên giảng viên" className="input !py-1.5" />
          <ul className="grid max-h-72 gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {list.filter((p) => fold(p.name).includes(fold(q))).map((p) => (
              <li key={p.key}><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={picked.has(p.key)} onChange={() => toggle(p.key)} />{p.name}</label></li>
            ))}
          </ul>
          {!list.length && <p className="text-sm muted">Mọi giảng viên của khoa đã có bộ môn.</p>}
          <button type="button" className="btn" disabled={!picked.size || pending} onClick={save}>{pending ? 'Đang lưu…' : mode === 'go' ? `Gỡ ${picked.size} người` : `Gán ${picked.size} người`}</button>
        </div>
      )}
      <FormMessage state={state} />
    </div>
  );
}
