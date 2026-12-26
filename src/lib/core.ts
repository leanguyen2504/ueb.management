// Chuẩn hoá đăng ký CORE giảng dạy (core.tradavn.com, API GET /registrations/my → { items, total }).
// Hệ thống CORE do Trường quản lý, không công bố cấu trúc dữ liệu, nên đọc mỗi trường theo vài tên có thể có.

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string | null => {
  if (typeof v === 'string') return v.trim() || null;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return null;
};
const pick = (o: Obj | null | undefined, ...keys: string[]): string | null => {
  if (!o) return null;
  for (const k of keys) {
    const v = str(o[k]);
    if (v) return v;
  }
  return null;
};
const sub = (o: Obj, k: string): Obj | null => (isObj(o[k]) ? (o[k] as Obj) : null);
const time = (v: string | null) => (v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);

export type CoreRow = {
  regId: string;
  status: string | null;
  approveStatus: string | null;
  courseCode: string | null;
  courseName: string | null;
  coreType: string | null;
  waveName: string | null;
  departmentName: string | null;
  approveOpinion: string | null;
  trainingOpinion: string | null;
  deleteReason: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  raw: Obj;
};

export type CoreUpload = { me: { email: string | null; name: string | null }; items: Obj[] };

export function parseCoreUpload(body: unknown): CoreUpload | null {
  if (!isObj(body) || !Array.isArray(body.items) || body.items.length > 2000) return null;
  const me = isObj(body.me) ? body.me : {};
  return { me: { email: pick(me, 'email'), name: pick(me, 'fullName', 'name') }, items: body.items.filter(isObj) };
}

export function normalizeCore(x: Obj): CoreRow | null {
  const regId = pick(x, 'id', '_id', 'registrationId');
  if (!regId) return null;
  const course = sub(x, 'course');
  const wave = sub(x, 'wave') ?? sub(x, 'registrationWave');
  const dept = sub(x, 'department') ?? (course ? sub(course, 'department') : null);
  const raw = JSON.stringify(x).length <= 30000 ? x : { id: regId };
  return {
    regId,
    status: pick(x, 'status', 'regStatus'),
    approveStatus: pick(x, 'approveStatus'),
    courseCode: pick(course, 'code', 'courseCode', 'maHocPhan') ?? pick(x, 'courseCode'),
    courseName: pick(course, 'name', 'courseName', 'title', 'tenHocPhan') ?? pick(x, 'courseName'),
    coreType: pick(x, 'coreType') ?? pick(course, 'coreType', 'type'),
    waveName: pick(wave, 'name', 'title', 'code') ?? pick(x, 'waveName'),
    departmentName: pick(dept, 'name', 'departmentName') ?? (course ? pick(sub(course, 'newDepartment'), 'name') ?? pick(course, 'departmentName') : null) ?? pick(x, 'departmentName'),
    approveOpinion: pick(x, 'approveOpinion', 'opinion'),
    trainingOpinion: pick(x, 'trainingDeptOpinion', 'trainingOpinion'),
    deleteReason: pick(x, 'deleteReason'),
    createdAt: time(pick(x, 'createdAt')),
    updatedAt: time(pick(x, 'updatedAt')),
    raw,
  };
}

// Nhãn tiếng Việt cho trạng thái CORE (các giá trị thấy trong mã trang CORE).
export const CORE_STATUS: Record<string, { label: string; tone: 'muted' | 'warn' | 'ok' | 'bad' }> = {
  DRAFT: { label: 'Nháp', tone: 'muted' },
  PENDING: { label: 'Chờ bộ môn duyệt', tone: 'warn' },
  APPROVED: { label: 'Đã duyệt', tone: 'ok' },
  REJECTED: { label: 'Bị trả lại', tone: 'bad' },
  DELETE_REQUESTED: { label: 'Đang xin xoá', tone: 'warn' },
};
export const coreStatus = (s: string | null) => (s && CORE_STATUS[s.toUpperCase()]) || { label: s || '—', tone: 'muted' as const };

// Bốn tiêu chuẩn để được dạy độc lập một học phần CORE (đúng câu chữ trên core.tradavn.com).
export const CORE_CRITERIA = [
  { key: 'tc1', short: 'TC1', label: 'Tham gia trợ giảng tối thiểu 01 học kỳ' },
  { key: 'tc2', short: 'TC2', label: 'Tham gia sinh hoạt chuyên môn cùng bộ môn' },
  { key: 'tc3', short: 'TC3', label: 'Tham gia học tập bồi dưỡng nâng cao năng lực' },
  { key: 'tc4', short: 'TC4', label: 'Giảng thử được xếp loại ĐẠT' },
] as const;

export type CriterionState = { label: string; tone: 'ok' | 'warn' | 'muted' | 'info'; sort: string; date: string | null };

// Trên CORE, trường tcXNew là "Đã hoàn thành" khi đã tích hoàn thành, hoặc ngày hoàn thành dự kiến
// (Due Date), hoặc để trống. Ngày có thể ở dạng dd/mm/yyyy hoặc yyyy-mm-dd.
export function criterionState(value: string | null | undefined, today = new Date()): CriterionState {
  const v = (value || '').trim();
  if (!v) return { label: 'Chưa có', tone: 'muted', sort: '0', date: null };
  if (/hoàn thành/i.test(v)) return { label: 'Đã hoàn thành', tone: 'ok', sort: '3', date: null };
  let iso: string | null = null;
  const dmy = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  const ymd = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (dmy) iso = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  else if (ymd) iso = `${ymd[1]}-${ymd[2]}-${ymd[3]}`;
  if (!iso) return { label: v, tone: 'info', sort: '1', date: null };
  const shown = `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  const todayIso = today.toISOString().slice(0, 10);
  return iso < todayIso
    ? { label: `Quá hạn ${shown}`, tone: 'warn', sort: `1${iso}`, date: iso }
    : { label: `Hạn ${shown}`, tone: 'info', sort: `2${iso}`, date: iso };
}

// Tệp minh chứng trên CORE (nút đồng bộ đọc thêm, lưu ở raw._documents) và nhãn loại minh chứng.
export type CoreDoc = { name: string; size: number; category: string; uploadedAt: string | null };
export const CORE_DOC_LABEL: Record<string, string> = { independent: 'GD độc lập', tc1: 'TC1', tc2: 'TC2', tc3: 'TC3', tc4: 'TC4' };
export const coreDocsOf = (v: unknown): CoreDoc[] =>
  Array.isArray(v) ? v.filter((d): d is CoreDoc => !!d && typeof d === 'object' && typeof (d as CoreDoc).name === 'string') : [];
export const coreRegUrl = (regId: string) => `https://core.tradavn.com/my-registrations/${encodeURIComponent(regId)}`;

// Lần đồng bộ này không đọc được tệp minh chứng hoặc người phê duyệt thì giữ của lần trước, không xoá.
export function keepCoreExtras(rows: CoreRow[], old: { reg_id: string; docs: unknown; approver: unknown }[]): CoreRow[] {
  const before = new Map(old.map((o) => [o.reg_id, o]));
  return rows.map((r) => {
    const o = before.get(r.regId);
    if (!o) return r;
    const raw = { ...r.raw };
    if (raw._documents === undefined && o.docs) raw._documents = o.docs;
    if (raw._approver === undefined && o.approver) raw._approver = o.approver;
    return { ...r, raw };
  });
}
