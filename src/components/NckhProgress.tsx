import Link from 'next/link';
import { DataTable } from '@/components/table/DataTable';
import type { Column, Row } from '@/components/table/types';
import { fmtDateTime } from '@/lib/format';
import type { NckhGroupData } from '@/lib/nckh/units';
import { NckhAssign } from './NckhAssign';

type P = { done: number; total: number } | null;
const vn = (n: number) => n.toLocaleString('vi-VN');

export const PROGRESS_COLUMNS: Column[] = [
  { key: 'total', label: 'Số tài liệu', type: 'number', align: 'right', nowrap: true, total: true },
  { key: 'done', label: 'Đã khai', type: 'number', align: 'right', nowrap: true, total: true },
  { key: 'left', label: 'Chưa khai', type: 'number', align: 'right', nowrap: true, total: true },
  { key: 'pct', label: 'Tiến độ', type: 'number', align: 'right', nowrap: true },
  { key: 'kind', label: 'Tình trạng', type: 'enum', nowrap: true },
];

export function progressCells(p: P): Row['cells'] {
  if (!p || !p.total) return { total: null, done: null, left: null, pct: null, kind: { v: 'Cổng không ghi', tone: 'muted', title: 'Trên Cổng NCKH, cột Tiến độ của người này để “—”' } };
  const pct = Math.floor((p.done / p.total) * 100);
  return {
    total: p.total, done: p.done, left: p.total - p.done, pct: { v: pct, t: `${pct}%` },
    kind: p.done >= p.total ? { v: 'Đã xong', tone: 'ok' } : p.done ? { v: 'Đang khai', tone: 'info' } : { v: 'Chưa khai', tone: 'warn' },
  };
}

export function ProgressSummary({ label, list }: { label?: string | null; list: P[] }) {
  const has = list.filter((p) => p !== null && p.total > 0) as { done: number; total: number }[];
  const done = has.reduce((s, p) => s + p.done, 0);
  const total = has.reduce((s, p) => s + p.total, 0);
  return (
    <p className="mb-4 text-sm">
      {label ? `${label}: ` : ''}{list.length} người, {has.length} người có tài liệu cần khai. Đã khai <b>{vn(done)}/{vn(total)}</b> tài liệu{total ? ` (${Math.floor((done / total) * 100)}%)` : ''};
      {' '}{has.filter((p) => p.done >= p.total).length} người đã xong, {has.filter((p) => p.done === 0).length} người chưa khai tài liệu nào.
    </p>
  );
}

// Tiến độ NCKH trên trang nhóm: khoa thấy cả khoa (kèm cột bộ môn), bộ môn chỉ thấy người của mình.
export function NckhGroup({ data, groupId, groupName }: { data: NckhGroupData; groupId: string; groupName: string }) {
  const unitName = new Map(data.units.map((u) => [u.id, u.name]));
  const people = data.isKhoa ? data.people : data.people.filter((p) => p.unitId === groupId);
  const free = data.people.filter((p) => !p.unitId || !unitName.has(p.unitId));
  const columns: Column[] = [
    { key: 'name', label: 'Giảng viên', width: 200 },
    ...(data.isKhoa ? [{ key: 'unit', label: 'Bộ môn', type: 'enum', width: 180, maxWidth: 280 } satisfies Column] : []),
    ...PROGRESS_COLUMNS,
  ];
  const rows: Row[] = people.map((p) => ({
    id: p.key,
    cells: {
      name: p.link ? { v: p.name, href: p.link, ext: true } : p.name,
      unit: p.unitId && unitName.has(p.unitId) ? { v: unitName.get(p.unitId)!, href: `/nhom/${p.unitId}?tab=nckh` } : 'Chưa gán',
      ...progressCells(p.progress),
    },
  }));
  return (
    <section className="card" aria-labelledby="nckh-h">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 id="nckh-h" className="text-lg font-semibold">Tiến độ NCKH</h2>
        <span className="text-xs muted">Theo Cổng NCKH lúc {fmtDateTime(data.syncedAt)}</span>
        <Link href="/nckh" className="link ml-auto text-sm">Xem toàn trường</Link>
      </div>
      {people.length > 0 && <ProgressSummary label={groupName} list={people.map((p) => p.progress)} />}
      {data.isKhoa && free.length > 0 && data.units.length > 0 && (
        <p className="mb-3 text-sm muted">{free.length} người chưa gán bộ môn (Cổng NCKH chỉ ghi khoa). Mở từng bộ môn, thẻ NCKH, để gán.</p>
      )}
      {!data.isKhoa && data.canAssign && (
        <NckhAssign groupId={groupId} mine={people.map((p) => ({ key: p.key, name: p.name }))} free={free.map((p) => ({ key: p.key, name: p.name }))}
          taken={data.people.filter((p) => p.unitId !== groupId && p.unitId && unitName.has(p.unitId)).map((p) => ({ name: p.name, unit: unitName.get(p.unitId!)! }))} />
      )}
      {people.length ? <DataTable id={data.isKhoa ? 'nckh-khoa' : 'nckh-bo-mon'} columns={columns} rows={rows} exportName="tien-do-nckh" /> : (
        <p className="text-sm muted">Chưa có giảng viên nào được gán vào {groupName}. Cổng NCKH chỉ ghi khoa, không ghi bộ môn{data.canAssign ? '.' : '; trưởng nhóm bộ môn hoặc khoa gán được.'}</p>
      )}
    </section>
  );
}
