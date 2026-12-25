// Đọc các bảng của Cổng NCKH. Hàm này được chuyển thành chữ và chạy trong trình duyệt của người bấm
// (xem /api/jira/nut), nên không được dùng gì ngoài thân hàm. Chỉ đọc (GET), không ghi gì lên Cổng.
//
// Mỗi lần bấm đọc: trang chủ (hai bảng tiến độ chung), "Chưa xác định hồ sơ", và trang đang mở.
// Trang chủ còn có phần riêng của người bấm, nên ở đó chỉ lấy bảng có tên bắt đầu bằng "Tiến độ".
export type NckhTable = { title: string; columns: string[]; rows: { cells: string[]; link: string }[] };
export type NckhPage = { page: string; title: string; khoa: string; pagesRead: number; truncated: boolean; tables: NckhTable[] };
export type NckhRead = { pages: NckhPage[]; notes: string[]; outline: string };

export async function collectNckh(say: (m: string) => void): Promise<NckhRead> {
  const MAX_PAGES = 100;
  const PAGE_KEY = /^(page|trang|p)$/i;
  const text = (el: Element | null | undefined) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
  const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u0111\u0110]/g, 'd').toLowerCase().trim();

  // Chữ trong một ô, mỗi phần tử một dòng ("Tên giảng viên" rồi "Khoa ..."), để không dính vào nhau.
  const lines = (el: Element): string => {
    let out = '';
    const walk = (n: Node) => {
      if (n.nodeType === 3) { out += (n.nodeValue || '').replace(/\s+/g, ' '); return; }
      if (n.nodeType !== 1) return;
      const inline = /^(a|b|strong|em|i|mark|sup|sub|u)$/i.test(n.nodeName);
      if (/^(script|style|svg|template)$/i.test(n.nodeName)) return;
      if (!inline) out += '\n';
      n.childNodes.forEach(walk);
      if (!inline) out += '\n';
    };
    el.childNodes.forEach(walk);
    return out.split('\n').map((s) => s.trim()).filter(Boolean).join('\n');
  };

  // Link phân trang: cùng đường dẫn, cùng bộ lọc, chỉ khác tham số page/trang.
  const pageLinks = (doc: Document, base: URL) => {
    const out = new Map<number, string>();
    doc.querySelectorAll('a[href]').forEach((a) => {
      let u: URL;
      try { u = new URL(a.getAttribute('href') || '', base); } catch { return; }
      if (u.origin !== base.origin || u.pathname !== base.pathname) return;
      const keys = [...u.searchParams.keys()];
      const key = keys.find((k) => PAGE_KEY.test(k));
      if (!key || keys.some((k) => k !== key && u.searchParams.get(k) !== base.searchParams.get(k))) return;
      const n = Number(u.searchParams.get(key));
      if (Number.isInteger(n) && n > 0) out.set(n, u.href);
    });
    return out;
  };

  const readTables = (doc: Document, base: URL): NckhTable[] => {
    const found: NckhTable[] = [];
    doc.querySelectorAll('table').forEach((table) => {
      const headRow = table.querySelector('thead tr:last-child') || [...table.querySelectorAll('tr')].find((r) => r.querySelector('th') && !r.querySelector('td'));
      if (!headRow) return;
      const columns = [...headRow.children].map((c) => text(c));
      if (columns.filter(Boolean).length < 2) return;
      const rows: NckhTable['rows'] = [];
      table.querySelectorAll('tr').forEach((tr) => {
        if (tr === headRow || tr.closest('table') !== table || tr.closest('thead')) return;
        const cells = [...tr.children].map((c) => lines(c));
        // Dòng "Không có dữ liệu" hay dòng nhóm có ít ô hơn tiêu đề thì bỏ qua.
        if (cells.length !== columns.length || !cells.some(Boolean)) return;
        let link = '';
        for (const a of tr.querySelectorAll('a[href]')) {
          let u: URL;
          try { u = new URL(a.getAttribute('href') || '', base); } catch { continue; }
          if (u.origin === base.origin && /\d|[0-9a-f-]{20,}/i.test(u.pathname + u.search)) { link = u.href; break; }
        }
        rows.push({ cells, link });
      });
      const box = table.closest('section, article');
      const title = text(table.querySelector('caption')) || text(box && box.querySelector('h2, h3'));
      if (base.pathname === '/' && !/^tien do/.test(fold(title))) return;
      found.push({ title, columns, rows });
    });
    return found;
  };

  const load = async (href: string): Promise<Document> => {
    const r = await fetch(href, { credentials: 'same-origin' });
    const to = new URL(r.url);
    if (/^\/(login|dang-nhap)/.test(to.pathname)) throw new Error('Phiên đăng nhập Cổng NCKH đã hết. Hãy đăng nhập lại rồi bấm nút.');
    if (!r.ok || to.pathname !== new URL(href).pathname) throw new Error(`Cổng NCKH không mở được trang ${new URL(href).pathname} (HTTP ${r.status}).`);
    return new DOMParser().parseFromString(await r.text(), 'text/html');
  };

  const readPage = async (first: Document, base: URL): Promise<NckhPage> => {
    const tables = readTables(first, base);
    const current = Number([...base.searchParams].find(([k]) => PAGE_KEY.test(k))?.[1]) || 1;
    const done = new Set<number>([current]);
    const todo = pageLinks(first, base);
    let truncated = false;
    while (tables.length) {
      // Link phân trang thường chỉ hiện vài số và số cuối, nên điền cả các số ở giữa.
      const known = [...todo.keys()];
      const last = Math.max(current, ...known);
      let n = 0;
      for (let i = 1; i <= last; i++) if (!done.has(i)) { n = i; break; }
      if (!n) break;
      if (done.size >= MAX_PAGES) { truncated = true; break; }
      done.add(n);
      const u = new URL(todo.get(n) || (todo.get(known[0]) as string));
      u.searchParams.set([...u.searchParams.keys()].find((k) => PAGE_KEY.test(k)) as string, String(n));
      say(`Đang đọc ${base.pathname}, trang ${n}/${last}…`);
      const doc = await load(u.href);
      const more = readTables(doc, base);
      if (!more.length) throw new Error(`Không đọc được bảng ở trang ${n}, nên chưa gửi gì để tránh thiếu dữ liệu.`);
      more.forEach((t) => {
        const same = tables.find((x) => x.title === t.title && x.columns.join('|') === t.columns.join('|'));
        if (same) same.rows.push(...t.rows);
      });
      pageLinks(doc, base).forEach((h, k) => { if (!todo.has(k)) todo.set(k, h); });
    }
    // Trang đang lọc theo một khoa thì ghi lại tên khoa đang chọn.
    let khoa = '';
    first.querySelectorAll('select').forEach((s) => {
      const o = s.options[s.selectedIndex];
      if (!khoa && o && o.value && /^(khoa|vien) (?!hoc)/.test(fold(text(o)))) khoa = text(o);
    });
    const title = text(first.querySelector('main h1, h1')) || (first.title || '').split('·')[0].trim();
    return { page: base.pathname, title, khoa, pagesRead: done.size, truncated, tables: tables.filter((t) => t.rows.length) };
  };

  // Khung trang (tên cột, tên ô, thẻ HTML; không có dữ liệu) để chỉnh nút khi trang không dùng bảng.
  const outlineOf = (doc: Document, path: string) => {
    const uniq = (sel: string) => [...new Set([...doc.querySelectorAll(sel)].map((e) => text(e)).filter((s) => s && s.length <= 60))].slice(0, 40).join(' | ');
    const tags: string[] = [];
    const walk = (el: Element, depth: number) => {
      if (tags.length >= 150 || /^(script|style|svg)$/i.test(el.nodeName)) return;
      tags.push(' '.repeat(depth) + el.nodeName.toLowerCase() + (el.getAttribute('role') ? `[${el.getAttribute('role')}]` : ''));
      [...el.children].slice(0, 4).forEach((c) => walk(c, depth + 1));
    };
    const main = doc.querySelector('main') || doc.body;
    if (main) walk(main, 0);
    return ['Trang: ' + path, 'Cột: ' + uniq('th, [role="columnheader"]'), 'Ô nhập: ' + uniq('label, legend'), 'Nhãn: ' + uniq('dt'), ...tags].join('\n');
  };

  const pages: NckhPage[] = [];
  const notes: string[] = [];
  let outline = '';
  const here = new URL(location.href);
  for (const path of [...new Set(['/', '/chua-xac-dinh', here.pathname])]) {
    say(`Đang đọc Cổng NCKH: ${path === '/' ? 'trang chủ' : path}…`);
    const base = path === here.pathname ? here : new URL(path, here.origin);
    let doc: Document;
    try {
      doc = path === here.pathname ? document : await load(base.href);
    } catch (e) {
      if (/đăng nhập/.test((e as Error).message)) throw e;
      notes.push((e as Error).message);
      continue;
    }
    const p = await readPage(doc, base);
    if (p.tables.length) pages.push(p);
    else {
      notes.push(path === '/' ? 'Trang chủ: không thấy bảng tiến độ chung.' : `${p.title || path}: không có bảng dữ liệu.`);
      outline += (outline ? '\n\n' : '') + outlineOf(doc, path);
    }
  }
  return { pages, notes, outline };
}
