// Đọc các bảng của trang Cổng NCKH đang mở. Hàm này được chuyển thành chữ và chạy trong trình duyệt của người bấm
// (xem /api/jira/nut), nên không được dùng gì ngoài thân hàm. Chỉ đọc: chỉ tải lại chính trang đang mở ở các số trang khác.
export type NckhTable = { title: string; columns: string[]; rows: { cells: string[]; link: string }[] };
export type NckhRead = { page: string; title: string; khoa: string; pagesRead: number; truncated: boolean; tables: NckhTable[]; outline: string };

export async function collectNckh(say: (m: string) => void): Promise<NckhRead> {
  const MAX_PAGES = 100;
  const text = (el: Element | null | undefined) => ((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
  const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u0111\u0110]/g, 'd').toLowerCase().trim();
  const PAGE_KEY = /^(page|trang|p)$/i;

  // Số trang trong một link phân trang: cùng đường dẫn, chỉ khác tham số page/trang.
  const pageLinks = (doc: Document) => {
    const out = new Map<number, string>();
    doc.querySelectorAll('a[href]').forEach((a) => {
      let u: URL;
      try { u = new URL(a.getAttribute('href') || '', location.href); } catch { return; }
      if (u.origin !== location.origin || u.pathname !== location.pathname) return;
      const key = [...u.searchParams.keys()].find((k) => PAGE_KEY.test(k));
      if (!key || [...u.searchParams.keys()].some((k) => k !== key && u.searchParams.get(k) !== new URLSearchParams(location.search).get(k))) return;
      const n = Number(u.searchParams.get(key));
      if (Number.isInteger(n) && n > 0) out.set(n, u.href);
    });
    return out;
  };

  const readTables = (doc: Document): NckhTable[] => {
    const found: NckhTable[] = [];
    doc.querySelectorAll('table').forEach((table) => {
      const headRow = table.querySelector('thead tr:last-child') || [...table.querySelectorAll('tr')].find((r) => r.querySelector('th') && !r.querySelector('td'));
      if (!headRow) return;
      const columns = [...headRow.children].map((c) => text(c));
      if (columns.filter(Boolean).length < 2) return;
      const rows: NckhTable['rows'] = [];
      table.querySelectorAll('tr').forEach((tr) => {
        if (tr === headRow || tr.closest('table') !== table || tr.closest('thead')) return;
        const cells = [...tr.children].map((c) => text(c));
        // Dòng "Không có dữ liệu" hay dòng nhóm có ít ô hơn tiêu đề thì bỏ qua.
        if (cells.length !== columns.length || !cells.some(Boolean)) return;
        let link = '';
        for (const a of tr.querySelectorAll('a[href]')) {
          let u: URL;
          try { u = new URL(a.getAttribute('href') || '', location.href); } catch { continue; }
          if (u.origin === location.origin && /\d|[0-9a-f-]{20,}/i.test(u.pathname + u.search)) { link = u.href; break; }
        }
        rows.push({ cells, link });
      });
      const box = table.closest('section, article');
      found.push({ title: text(table.querySelector('caption')) || text(box && box.querySelector('h2, h3')), columns, rows });
    });
    return found;
  };

  // Trang đang lọc theo một khoa thì ghi lại tên khoa đang chọn.
  let khoa = '';
  document.querySelectorAll('select').forEach((s) => {
    const o = s.options[s.selectedIndex];
    if (!khoa && o && o.value && /^(khoa|vien) (?!hoc)/.test(fold(text(o)))) khoa = text(o);
  });

  const tables = readTables(document);
  const current = Number([...new URLSearchParams(location.search)].find(([k]) => PAGE_KEY.test(k))?.[1]) || 1;
  const done = new Set<number>([current]);
  const todo = pageLinks(document);
  let truncated = false;
  if (tables.length) {
    for (;;) {
      // Link phân trang thường chỉ hiện vài số và số cuối, nên điền cả các số ở giữa.
      const known = [...todo.keys()];
      const last = Math.max(current, ...known);
      let n = 0;
      for (let i = 1; i <= last; i++) if (!done.has(i)) { n = i; break; }
      if (!n) break;
      if (done.size >= MAX_PAGES) { truncated = true; break; }
      done.add(n);
      let href = todo.get(n);
      if (!href) {
        const u = new URL(todo.get(known[0]) as string);
        const key = [...u.searchParams.keys()].find((k) => PAGE_KEY.test(k)) as string;
        u.searchParams.set(key, String(n));
        href = u.href;
      }
      say(`Đang đọc trang ${n}/${last}…`);
      const r = await fetch(href, { credentials: 'same-origin' });
      if (!r.ok) throw new Error(`Cổng NCKH trả lỗi HTTP ${r.status} ở trang ${n}.`);
      if (new URL(r.url).pathname !== location.pathname) throw new Error('Phiên đăng nhập Cổng NCKH đã hết. Hãy đăng nhập lại rồi bấm nút.');
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      const more = readTables(doc);
      if (!more.length) throw new Error(`Không đọc được bảng ở trang ${n}, nên chưa gửi gì để tránh thiếu dữ liệu.`);
      more.forEach((t) => {
        const same = tables.find((x) => x.title === t.title && x.columns.join('|') === t.columns.join('|'));
        if (same) same.rows.push(...t.rows);
      });
      pageLinks(doc).forEach((h, k) => { if (!todo.has(k)) todo.set(k, h); });
    }
  }

  // Khung trang (tiêu đề, tên ô nhập, tên cột; không có dữ liệu) để chỉnh nút khi trang không dùng bảng.
  const uniq = (sel: string) => [...new Set([...document.querySelectorAll(sel)].map((e) => text(e)).filter((s) => s && s.length <= 80))].slice(0, 60);
  const outline = ['Trang: ' + location.pathname, 'Cột: ' + uniq('th, [role="columnheader"]').join(' | '), 'Ô nhập: ' + uniq('label, legend').join(' | '),
    'Nhãn: ' + uniq('dt').join(' | '), 'Số thẻ: li ' + document.querySelectorAll('main li').length + ', article ' + document.querySelectorAll('main article').length].join('\n');

  return { page: location.pathname, title: text(document.querySelector('main h1, h1')) || document.title.split('·')[0].trim(), khoa, pagesRead: done.size, truncated, tables, outline };
}
