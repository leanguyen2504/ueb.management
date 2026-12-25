'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { FormMessage, type FormState } from '@/components/FormMessage';

export function Receiver({ from }: { from: string }) {
  const [state, setState] = useState<FormState>(null);
  const [note, setNote] = useState('Đang chờ dữ liệu từ Cổng NCKH…');
  const busy = useRef(false);
  useEffect(() => {
    const opener = window.opener as Window | null;
    if (!opener) {
      setNote('');
      setState({ error: 'Trang này chỉ dùng khi nút “Đồng bộ Jira → UEB” mở ra. Hãy mở Cổng NCKH, bấm nút rồi chọn “Gửi về web UEB”.' });
      return;
    }
    const onMessage = async (e: MessageEvent) => {
      if (e.origin !== from || e.source !== opener || e.data?.type !== 'ueb-nckh-data' || busy.current) return;
      busy.current = true;
      setNote('Đang lưu…');
      try {
        const r = await fetch('/api/nckh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(e.data.data) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
        setState({ ok: `Đã cập nhật ${j.rows} dòng cho cả website, trong đó ${j.added} dòng mới.` });
        opener.postMessage({ type: 'ueb-nckh-done', ok: true, rows: j.rows, added: j.added }, from);
      } catch (err) {
        setState({ error: (err as Error).message });
        opener.postMessage({ type: 'ueb-nckh-done', ok: false, error: (err as Error).message }, from);
      } finally {
        setNote('');
        busy.current = false;
      }
    };
    window.addEventListener('message', onMessage);
    opener.postMessage({ type: 'ueb-nckh-ready' }, from);
    return () => window.removeEventListener('message', onMessage);
  }, [from]);
  return (
    <div className="card space-y-3 p-4">
      {note && <p role="status" className="text-sm">{note}</p>}
      <FormMessage state={state} />
      <Link href="/nckh" className="btn-secondary">Mở mục Cổng NCKH</Link>
    </div>
  );
}
