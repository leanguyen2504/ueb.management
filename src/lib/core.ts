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
    departmentName: pick(dept, 'name', 'departmentName') ?? pick(x, 'departmentName'),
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
