// Thu thập dữ liệu Jira CỦA CHÍNH NGƯỜI ĐANG ĐĂNG NHẬP Jira, qua Jira REST API v2 (Jira Server/Data Center).
//
// Hàm này chạy ở HAI nơi:
//   1. Máy chủ web (gọi Jira bằng Personal Access Token).
//   2. Trình duyệt, ngay trên trang Jira (bookmarklet): mã nguồn hàm được gửi xuống bằng
//      collectMyJira.toString(), nên hàm phải TỰ ĐỦ: không dùng biến, hàm hay import nào ở ngoài thân hàm
//      (chỉ được import kiểu dữ liệu, vì kiểu bị xóa khi biên dịch).
//
// Chỉ lấy dữ liệu gắn với chính mình: mã việc mình được giao, tạo, theo dõi, đã log work, hoặc comment nhắc tên mình;
// worklog của chính mình; comment nhắc tên mình. Không lấy worklog hay comment của người khác.
import type { JiraSnapshot } from './types';

export async function collectMyJira(
  baseUrl: string,
  opts: { headers?: Record<string, string>; days?: number; onProgress?: (msg: string) => void; timeoutMs?: number } = {},
): Promise<JiraSnapshot> {
  const base = baseUrl.replace(/\/+$/, '');
  const days = Math.max(30, Math.min(opts.days ?? 400, 1500));
  const MAX_ISSUES = 2000;
  const say = (m: string) => {
    if (opts.onProgress) opts.onProgress(m);
  };

  // Gọi song song nhưng không quá 5 yêu cầu cùng lúc: nhanh hơn đọc lần lượt mà không dồn tải lên Jira.
  const MAX_PARALLEL = 5;
  let running = 0;
  const waiting: (() => void)[] = [];
  async function get(path: string, params?: Record<string, string>): Promise<any> {
    if (running >= MAX_PARALLEL) await new Promise<void>((r) => waiting.push(r));
    else running++;
    try {
      return await getNow(path, params);
    } finally {
      // Nhường chỗ cho yêu cầu đang chờ, hoặc trả lại chỗ.
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  }

  async function getNow(path: string, params?: Record<string, string>): Promise<any> {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 60000) : null;
    try {
      const res = await fetch(base + path + qs, {
        headers: { Accept: 'application/json', 'X-Atlassian-Token': 'no-check', ...(opts.headers || {}) },
        credentials: 'include',
        signal: ctrl ? ctrl.signal : undefined,
      });
      if (res.status === 401 || res.status === 403) throw new Error(`Jira từ chối quyền truy cập (HTTP ${res.status}). Kiểm tra đăng nhập hoặc token.`);
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        const err = new Error(`Jira trả lỗi HTTP ${res.status} khi gọi ${path}: ${text.slice(0, 200)}`);
        (err as any).status = res.status;
        throw err;
      }
      return await res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  const str = (v: any): string | null => (v === null || v === undefined || v === '' ? null : String(v));
  const same = (a: any, me: { name: string; key: string }) =>
    Boolean(a) && ((a.name && a.name === me.name) || (a.key && a.key === me.key));
  // Giá trị trường tùy chỉnh dạng đơn giản (số, chữ, lựa chọn); bỏ qua giá trị phức tạp hoặc quá dài.
  function simpleValue(v: any): any {
    if (v === null || v === undefined) return undefined;
    if (typeof v === 'number' || typeof v === 'boolean') return v;
    if (typeof v === 'string') return v.length <= 300 ? v : undefined;
    if (Array.isArray(v)) {
      const parts = v.map((x) => simpleValue(x)).filter((x) => x !== undefined && typeof x !== 'object');
      return parts.length ? parts.join(', ').slice(0, 300) : undefined;
    }
    if (typeof v === 'object') {
      const s = v.value ?? v.name ?? v.displayName;
      return typeof s === 'string' || typeof s === 'number' ? s : undefined;
    }
    return undefined;
  }

  say('Đang đọc thông tin tài khoản Jira…');
  const myself = await get('/rest/api/2/myself');
  const me = { name: String(myself.name ?? ''), key: String(myself.key ?? myself.name ?? '') };
  const displayName = str(myself.displayName);
  const quoted = '"' + me.name.replace(/["\\]/g, '\\$&') + '"';

  // Đọc trang đầu để biết tổng số, rồi đọc các trang còn lại song song.
  async function search(jql: string, fields: string, o: { expand?: string; pageSize?: number; progress?: boolean; lenient?: boolean } = {}) {
    let done = 0;
    const page = async (startAt: number) => {
      const params: Record<string, string> = { jql, startAt: String(startAt), maxResults: String(o.pageSize ?? 100), fields };
      if (o.expand) params.expand = o.expand;
      if (o.lenient) params.validateQuery = 'false';
      const p = await get('/rest/api/2/search', params);
      done += (p.issues || []).length;
      if (o.progress) say(`Đã đọc ${Math.min(done, p.total ?? done)}/${Math.min(p.total ?? done, MAX_ISSUES)} mã việc…`);
      return p;
    };
    const first = await page(0);
    // Jira có thể trả ít hơn số xin (giới hạn của máy chủ): bước nhảy theo số thực nhận.
    const step = (first.issues || []).length;
    const starts: number[] = [];
    if (step) for (let s = step; s < Math.min(first.total ?? 0, MAX_ISSUES); s += step) starts.push(s);
    const pages = [first, ...(await Promise.all(starts.map(page)))];
    let names: Record<string, string> = {};
    const seen = new Set<string>();
    const issues: any[] = [];
    for (const p of pages) {
      if (p.names) names = { ...names, ...p.names };
      // Mã vừa được cập nhật lúc đang đọc có thể nằm ở hai trang: chỉ giữ một.
      for (const it of p.issues || []) if (!seen.has(it.key)) { seen.add(it.key); issues.push(it); }
    }
    return { issues, names };
  }

  const mine = 'assignee = currentUser() OR reporter = currentUser() OR watcher = currentUser() OR worklogAuthor = currentUser()';
  const recent = `updated >= -${days}d`;
  const tail = ' OR (assignee = currentUser() AND resolution = Unresolved) ORDER BY updated DESC';
  // Bỏ các trường nặng không dùng tới (mô tả, môi trường, tiến độ gộp…) để Jira trả lời nhanh hơn.
  const FULL = '*all,-description,-environment,-votes,-progress,-aggregateprogress,-aggregatetimespent,-aggregatetimeestimate,-aggregatetimeoriginalestimate,-workratio,-lastViewed';
  const full = { expand: 'names,changelog', pageSize: 50 };
  async function readMain() {
    try {
      return await search(`((${mine} OR comment ~ ${quoted}) AND ${recent})${tail}`, FULL, { ...full, progress: true });
    } catch (e: any) {
      // Một số Jira không cho tìm chữ trong comment: bỏ điều kiện đó.
      if (e && e.status === 400) return search(`((${mine}) AND ${recent})${tail}`, FULL, { ...full, progress: true });
      throw e;
    }
  }
  // Đơn nghỉ phép / đăng ký làm ngoài giờ của mình (cho bảng chấm công): đơn thường do người khác tạo hộ
  // và giao cho người duyệt, nên tìm thêm theo tên đăng nhập ghi trong đơn (trường "Người viết đơn").
  // Ở đây chỉ lấy mã; nội dung đầy đủ chỉ đọc cho các đơn chưa có trong danh sách chính.
  async function readLeaveKeys(): Promise<string[]> {
    const words = 'summary ~ "nghỉ" OR summary ~ "ngoài giờ" OR summary ~ "làm thêm"';
    const run = (cond: string) => search(`text ~ ${quoted} AND (${cond}) AND ${recent}`, 'key');
    try {
      return (await run(`${words} OR issuetype in ("Chuyên viên/ Giảng viên nghỉ phép")`).catch(() => run(words))).issues.map((i) => i.key);
    } catch {
      // Jira không cho tìm theo nội dung: chỉ dùng các đơn đã có trong danh sách chính.
      return [];
    }
  }
  // Nhóm trạng thái (Cần làm / Đang làm / Xong) của mọi trạng thái, để đọc lịch sử chuyển trạng thái.
  async function readStatusCat() {
    const out: Record<string, string> = {};
    try {
      for (const st of (await get('/rest/api/2/status')) || []) {
        if (st && st.name && st.statusCategory) out[String(st.name).toLowerCase()] = st.statusCategory.key;
      }
    } catch {
      // Không đọc được danh sách trạng thái: bỏ qua phần đếm số lần bị trả lại.
    }
    return out;
  }
  say('Đang đọc các mã việc của bạn…');
  const [main, leaveKeys, statusCat, wlFound] = await Promise.all([
    readMain(),
    readLeaveKeys(),
    readStatusCat(),
    search(`worklogAuthor = currentUser() AND ${recent}`, 'key', { pageSize: 500 }),
  ]);
  const wlKeys = new Set(wlFound.issues.map((i) => i.key));
  const have = new Set(main.issues.map((i: any) => i.key));
  const missing = leaveKeys.filter((k) => !have.has(k));
  if (missing.length) {
    say(`Đang đọc ${missing.length} đơn nghỉ phép, làm ngoài giờ của bạn…`);
    const batches: string[][] = [];
    for (let i = 0; i < missing.length; i += 50) batches.push(missing.slice(i, i + 50));
    const got = await Promise.all(batches.map((b) => search(`key in (${b.join(',')})`, FULL, { ...full, lenient: true }).catch(() => null)));
    for (const g of got) {
      if (!g) continue;
      main.issues.push(...g.issues);
      main.names = { ...g.names, ...main.names };
    }
  }
  // Trang tìm kiếm có thể trả thiếu worklog (tối đa 20 dòng) và comment: đọc đủ, song song, cho các mã mình có log work.
  const fullWorklogs: Record<string, any[]> = {};
  const fullComments: Record<string, any[]> = {};
  const more: Promise<void>[] = [];
  let moreDone = 0;
  const tick = () => say(`Đang đọc worklog, comment đầy đủ (${++moreDone}/${more.length})…`);
  for (const it of main.issues) {
    const f = it.fields || {};
    if (!wlKeys.has(it.key)) continue;
    const path = `/rest/api/2/issue/${encodeURIComponent(it.key)}`;
    if (f.worklog && f.worklog.total > (f.worklog.worklogs || []).length) {
      more.push(get(path + '/worklog').then((r) => { fullWorklogs[it.key] = r.worklogs || []; tick(); }));
    }
    // Comment của mình quyết định mã việc có được tính là sản phẩm không.
    if (f.comment && f.comment.total > (f.comment.comments || []).length) {
      more.push(get(path + '/comment', { maxResults: '1000' }).catch(() => null).then((r) => {
        if (r && Array.isArray(r.comments)) fullComments[it.key] = r.comments;
        tick();
      }));
    }
  }
  await Promise.all(more);

  const customNames = new Set<string>();
  const issues: JiraSnapshot['issues'] = [];
  const worklogs: JiraSnapshot['worklogs'] = [];
  const mentions: JiraSnapshot['mentions'] = [];
  const mentionTags = [`[~${me.name}]`.toLowerCase(), `[~${me.key}]`.toLowerCase()];
  const fieldName = (id: string) => (main.names && main.names[id]) || id;
  const isField = (id: string, re: RegExp) => re.test(fieldName(id).normalize('NFC').toLowerCase());
  const day = (v: any) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
  const num = (v: any) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);
  // Tên sprint: Jira Server trả dạng "com.atlassian.greenhopper…[id=1,name=Đợt 3,…]" hoặc đối tượng {name}.
  function sprintName(v: any): string | null {
    const arr = Array.isArray(v) ? v : v ? [v] : [];
    const names = arr
      .map((x: any) => (typeof x === 'string' ? (x.match(/name=([^,\]]*)/) || [])[1] : x && x.name))
      .filter(Boolean);
    return names.length ? String(names[names.length - 1]) : null;
  }

  for (const it of main.issues) {
    const f = it.fields || {};
    const wl: any[] = fullWorklogs[it.key] || (f.worklog && f.worklog.worklogs) || [];
    let mySeconds = 0;
    for (const w of wl) {
      if (!same(w.author, me)) continue;
      mySeconds += Number(w.timeSpentSeconds) || 0;
      worklogs.push({
        id: String(w.id),
        issueKey: it.key,
        started: w.started,
        seconds: Number(w.timeSpentSeconds) || 0,
        comment: str(w.comment) ? String(w.comment).slice(0, 1000) : null,
      });
    }
    let mentionsMe = false;
    const comments: any[] = fullComments[it.key] || (f.comment && f.comment.comments) || [];
    let myLastCommentAt: string | null = null;
    for (const c of comments) if (same(c.author, me) && (!myLastCommentAt || c.created > myLastCommentAt)) myLastCommentAt = c.created;
    for (const c of comments) {
      const body = String(c.body || '');
      if (same(c.author, me) || !mentionTags.some((t) => body.toLowerCase().includes(t))) continue;
      mentionsMe = true;
      mentions.push({
        id: String(c.id), issueKey: it.key, author: str(c.author && c.author.displayName), body: body.slice(0, 2000), created: c.created,
        answered: Boolean(myLastCommentAt && myLastCommentAt > c.created),
      });
    }
    const lc = comments.length ? comments[comments.length - 1] : null;
    // File sản phẩm chính mình đính kèm (quy định: mã có log work phải có comment và file đính kèm).
    const myAttachmentCount = ((f.attachment as any[]) || []).filter((a) => same(a && a.author, me)).length;
    const custom: Record<string, any> = {};
    let startDate: string | null = null;
    let epicKey: string | null = null;
    let sprint: string | null = null;
    for (const [id, v] of Object.entries(f)) {
      if (!id.startsWith('customfield_')) continue;
      if (isField(id, /^sprint$/)) sprint = sprintName(v);
      else if (isField(id, /^epic link$|^liên kết epic$/)) epicKey = str(typeof v === 'string' ? v : v && (v as any).key);
      else if (!startDate && isField(id, /start date|ngày bắt đầu|begin date/)) startDate = day(v);
      const val = simpleValue(v);
      if (val === undefined) continue;
      const name = fieldName(id);
      custom[name] = val;
      customNames.add(name);
    }
    // Liên kết giữa các mã việc (chặn, liên quan…).
    const links = ((f.issuelinks as any[]) || []).slice(0, 50).map((l: any) => {
      const other = l.inwardIssue || l.outwardIssue || {};
      const of = other.fields || {};
      return {
        type: str(l.type && l.type.name),
        dir: (l.inwardIssue ? 'inward' : 'outward') as 'inward' | 'outward',
        rel: str(l.type && (l.inwardIssue ? l.type.inward : l.type.outward)),
        key: str(other.key),
        summary: str(of.summary),
        statusCategory: str(of.status && of.status.statusCategory && of.status.statusCategory.key),
      };
    });
    // Lịch sử chuyển trạng thái (cũ trước).
    const histories: any[] = (it.changelog && it.changelog.histories) || [];
    const transitions: { at: string; from: string | null; to: string | null; by: string | null }[] = [];
    for (const h of histories) {
      for (const item of h.items || []) {
        if (item.field !== 'status') continue;
        transitions.push({ at: h.created, from: str(item.fromString), to: str(item.toString), by: str(h.author && h.author.displayName) });
      }
    }
    transitions.sort((a, b) => (a.at < b.at ? -1 : 1));
    const reopenCount = transitions.filter(
      (t) => t.from && t.to && statusCat[t.from.toLowerCase()] === 'done' && statusCat[t.to.toLowerCase()] !== 'done',
    ).length;
    const subtasks: any[] = f.subtasks || [];
    const tt = f.timetracking || {};
    issues.push({
      key: it.key,
      summary: String(f.summary || ''),
      status: str(f.status && f.status.name),
      statusCategory: str(f.status && f.status.statusCategory && f.status.statusCategory.key),
      issueType: str(f.issuetype && f.issuetype.name),
      projectKey: str(f.project && f.project.key),
      projectName: str(f.project && f.project.name),
      priority: str(f.priority && f.priority.name),
      assignee: str(f.assignee && f.assignee.displayName),
      reporter: str(f.reporter && f.reporter.displayName),
      isAssignee: same(f.assignee, me),
      isReporter: same(f.reporter, me),
      isWatcher: Boolean(f.watches && f.watches.isWatching),
      hasMyWorklog: mySeconds > 0 || wlKeys.has(it.key),
      mentionsMe,
      created: str(f.created),
      updated: str(f.updated),
      resolved: str(f.resolutiondate),
      due: str(f.duedate),
      mySeconds,
      custom,
      priorityRank: f.priority && f.priority.id ? Number(f.priority.id) || null : null,
      startDate,
      originalEstimate: num(f.timeoriginalestimate ?? tt.originalEstimateSeconds),
      remainingEstimate: num(f.timeestimate ?? tt.remainingEstimateSeconds),
      timeSpent: num(f.timespent ?? tt.timeSpentSeconds),
      parentKey: str(f.parent && f.parent.key),
      parentSummary: str(f.parent && f.parent.fields && f.parent.fields.summary),
      epicKey,
      subtaskTotal: subtasks.length,
      subtaskDone: subtasks.filter((x) => x.fields && x.fields.status && x.fields.status.statusCategory && x.fields.status.statusCategory.key === 'done').length,
      links,
      transitions: transitions.slice(-30),
      statusSince: transitions.length ? transitions[transitions.length - 1].at : str(f.created),
      reopenCount,
      sprint,
      fixVersions: ((f.fixVersions as any[]) || []).map((v) => String(v.name)).slice(0, 10),
      labels: ((f.labels as any[]) || []).map(String).slice(0, 20),
      components: ((f.components as any[]) || []).map((c) => String(c.name)).slice(0, 10),
      lastComment: lc ? { author: str(lc.author && lc.author.displayName), isMe: same(lc.author, me), created: lc.created, body: String(lc.body || '').slice(0, 300) } : null,
      myLastCommentAt,
      myAttachmentCount,
    });
  }
  // Cây công việc (Task > Work > Sub-task) quanh việc của mình: đọc thêm việc cha và các việc con,
  // để mọi người thấy việc to nhỏ của các đơn vị. Chỉ lấy thông tin khung, không lấy worklog hay comment.
  // Không đưa đơn nghỉ phép, làm ngoài giờ vào cây.
  const tree: NonNullable<JiraSnapshot['tree']> = [];
  try {
    const skipType = /nghỉ|phép|ngoài giờ|làm thêm/i;
    const TREE_FIELDS = 'summary,status,issuetype,project,assignee,duedate,parent,subtasks,issuelinks,updated';
    const MAX_TREE_FETCH = 800;
    const nodes: Record<string, { origin: 'mine' | 'up' | 'down'; f: any }> = {};
    const partial: Record<string, any> = {};
    const linkKeys = (f: any, re: RegExp) =>
      ((f.issuelinks as any[]) || [])
        .filter((l: any) => re.test(String((l.type && (l.inwardIssue ? l.type.inward : l.type.outward)) || '')))
        .map((l: any) => (l.inwardIssue || l.outwardIssue || {}).key)
        .filter(Boolean) as string[];
    const parentOf = (f: any): string | null => (f.parent && f.parent.key) || linkKeys(f, /child/i)[0] || null;
    const childrenOf = (f: any): string[] => linkKeys(f, /parent/i);
    const typeOk = (f: any) => !skipType.test(String((f.issuetype && f.issuetype.name) || ''));
    for (const it of main.issues) if (it.fields && typeOk(it.fields)) nodes[it.key] = { origin: 'mine', f: it.fields };
    let fetched = 0;
    for (let round = 0; round < 3; round++) {
      const want = new Set<string>();
      for (const [, n] of Object.entries(nodes)) {
        const p = parentOf(n.f);
        if (p && !nodes[p]) want.add(p);
        if (n.origin !== 'down') for (const c of childrenOf(n.f)) if (!nodes[c]) want.add(c);
      }
      const keys = Array.from(want).slice(0, Math.max(0, MAX_TREE_FETCH - fetched));
      if (!keys.length) break;
      say(`Đang đọc cây công việc: ${keys.length} việc cha, việc con…`);
      const parentsNow = new Set<string>();
      for (const [, n] of Object.entries(nodes)) { const p = parentOf(n.f); if (p) parentsNow.add(p); }
      const batches: string[][] = [];
      for (let i = 0; i < keys.length; i += 50) batches.push(keys.slice(i, i + 50));
      const results = await Promise.all(batches.map(async (batch): Promise<any[]> => {
        try {
          // lenient: mã không còn hoặc không có quyền xem thì Jira bỏ qua, không báo lỗi cả lô.
          return (await search(`key in (${batch.join(',')})`, TREE_FIELDS, { lenient: true })).issues;
        } catch {
          // Jira vẫn báo lỗi cả lô: đọc từng mã.
          return Promise.all(batch.map((k) => get(`/rest/api/2/issue/${encodeURIComponent(k)}`, { fields: TREE_FIELDS }).catch(() => null)));
        }
      }));
      for (const it of results.flat()) {
        if (!it || !it.key || nodes[it.key] || !it.fields || !typeOk(it.fields)) continue;
        nodes[it.key] = { origin: parentsNow.has(it.key) ? 'up' : 'down', f: it.fields };
      }
      fetched += keys.length;
    }
    const cat = (st: any) => str(st && st.statusCategory && st.statusCategory.key);
    for (const [key, n] of Object.entries(nodes)) {
      const f = n.f;
      tree.push({
        key, summary: String(f.summary || ''), issueType: str(f.issuetype && f.issuetype.name), status: str(f.status && f.status.name),
        statusCategory: cat(f.status), projectKey: str(f.project && f.project.key), projectName: str(f.project && f.project.name),
        assignee: str(f.assignee && f.assignee.displayName), due: str(f.duedate), parentKey: parentOf(f), updated: str(f.updated),
      });
      // Sub-task: danh sách việc con có sẵn tên, loại, trạng thái.
      for (const st of (f.subtasks as any[]) || []) {
        if (!st || !st.key || nodes[st.key] || partial[st.key]) continue;
        const sf = st.fields || {};
        if (!typeOk(sf)) continue;
        partial[st.key] = true;
        tree.push({
          key: st.key, summary: String(sf.summary || ''), issueType: str(sf.issuetype && sf.issuetype.name), status: str(sf.status && sf.status.name),
          statusCategory: cat(sf.status), projectKey: str(f.project && f.project.key), projectName: str(f.project && f.project.name),
          assignee: null, due: null, parentKey: key, updated: null, partial: true,
        });
      }
    }
  } catch {
    // Không đọc được cây: vẫn lưu dữ liệu cá nhân như thường.
  }

  say(`Xong: ${issues.length} mã việc, ${worklogs.length} worklog, ${mentions.length} comment nhắc tên bạn.`);
  return {
    me: { name: me.name, key: me.key, displayName },
    issues,
    worklogs,
    mentions,
    customFieldNames: Array.from(customNames).sort(),
    tree,
    fetchedAt: new Date().toISOString(),
  };
}
