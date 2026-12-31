// Loại công việc có sẵn để tạo sơ đồ: các quy trình ở trang Hành chính (trong mã và bảng hc_procedures, trùng key thì lấy trong mã).
import type { createClient } from '@/lib/supabase/server';
import { PROCEDURES } from '@/app/(app)/hanh-chinh/quy-trinh';

export type FlowTemplate = { key: string; title: string; group: string; steps: string[]; /** Tên nhánh gợi ý, có ở loại hay dùng. */ name?: string };
type Step = { title: string; phase?: string; only?: string };

/** Bước chính của quy trình: bỏ bước phát sinh ("only") và các phần tra cứu, mô tả giấy tờ. */
export const mainSteps = (steps: Step[]) => steps.filter((s) => !s.only && !/^(\d+\.\s*)?(chi tiết|bảng tra)/i.test((s.phase ?? '').normalize('NFC'))).map((s) => s.title);

const COMMON: [key: string, label: string, name: string][] = [
  ['du-tru', 'Lập dự trù kinh phí', 'Lập dự trù'],
  ['hoat-dong-co-kinh-phi', 'Kiến tập, hội thảo, sự kiện (từ kế hoạch đến thực nhận kinh phí)', 'Kiến tập'],
  ['thanh-toan-bien-soan-de-cuong', 'Thanh toán đề cương', 'Thanh toán đề cương'],
];

export async function loadFlowTemplates(supabase: Awaited<ReturnType<typeof createClient>>): Promise<FlowTemplate[]> {
  const { data } = await supabase.from('hc_procedures').select('key, title, nhom, steps').order('sort')
    .returns<{ key: string; title: string; nhom: string; steps: Step[] | null }[]>();
  const all = [
    ...PROCEDURES.map((p) => ({ key: p.key, title: p.title, group: p.group, steps: mainSteps(p.steps) })),
    ...(data ?? []).filter((p) => !PROCEDURES.some((c) => c.key === p.key))
      .map((p) => ({ key: p.key, title: p.title, group: p.nhom, steps: mainSteps(Array.isArray(p.steps) ? p.steps : []) })),
  ].filter((p) => p.steps.length);
  const common = COMMON.flatMap(([key, title, name]) => all.filter((p) => p.key === key).map((p) => ({ ...p, title, name, group: 'Hay dùng' })));
  return [...common, ...all.filter((p) => !COMMON.some(([k]) => k === p.key))];
}
