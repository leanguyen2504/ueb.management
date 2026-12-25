import { CORE_CRITERIA } from '@/lib/core';

// Danh mục minh chứng chuẩn TC1–TC4, đọc từ bảng core_evidence_guide (nội dung nội bộ, chỉ nằm trong CSDL).
export type EvidenceItem = {
  id: number;
  part: 'nguyen_tac' | 'toi_thieu' | 'tc1' | 'tc2' | 'tc3' | 'tc4';
  title: string;
  description: string | null;
  examples: string[] | null;
  requirement: string | null;
  note: string | null;
  source: string | null;
};

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-1 list-disc space-y-0.5 pl-5">
      {items.map((t, i) => <li key={i}>{t}</li>)}
    </ul>
  );
}

export function EvidenceGuide({ items }: { items: EvidenceItem[] }) {
  if (!items.length) return null;
  const general = items.filter((i) => i.part === 'nguyen_tac' || i.part === 'toi_thieu');
  const source = items.find((i) => i.source)?.source;
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-semibold">Danh mục minh chứng chuẩn cho từng tiêu chuẩn</summary>
      {source && <p className="mt-1 text-xs muted">Nguồn: {source}. Với mỗi minh chứng chuẩn, nộp một trong các loại tài liệu ví dụ.</p>}
      <div className="mt-2 grid gap-3 md:grid-cols-2">
        {general.map((g) => (
          <div key={g.id}>
            <h3 className="font-medium">{g.title}</h3>
            <Bullets items={g.examples ?? []} />
            {g.note && <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">{g.note}</p>}
          </div>
        ))}
      </div>
      {CORE_CRITERIA.map((c) => {
        const mine = items.filter((i) => i.part === c.key);
        if (!mine.length) return null;
        return (
          <div key={c.key} className="mt-4">
            <h3 className="font-semibold">{c.short}: {c.label}</h3>
            <div className="overflow-x-auto">
              <table className="mt-1 w-full text-sm">
                <thead>
                  <tr className="text-left muted">
                    <th className="py-1 pr-3 font-medium">Minh chứng chuẩn</th>
                    <th className="py-1 pr-3 font-medium">Nộp một trong các tài liệu</th>
                    <th className="py-1 font-medium">Yêu cầu nội dung</th>
                  </tr>
                </thead>
                <tbody>
                  {mine.map((m) => (
                    <tr key={m.id} className="border-t border-slate-200 align-top dark:border-slate-700">
                      <td className="py-1 pr-3" style={{ minWidth: 180 }}>
                        <div className="font-medium">{m.title}</div>
                        {m.description && <div className="text-xs muted">{m.description}</div>}
                      </td>
                      <td className="py-1 pr-3" style={{ minWidth: 220 }}><Bullets items={m.examples ?? []} /></td>
                      <td className="py-1" style={{ minWidth: 180 }}>
                        {m.requirement}
                        {m.note && <div className="mt-1 text-xs text-amber-700 dark:text-amber-400">{m.note}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </details>
  );
}
