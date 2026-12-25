// Đọc các trang tính của tệp Excel (.xlsx) thành bảng chữ, ngay trong trình duyệt (không gửi tệp lên máy chủ).
import { readZip, unzipText } from './docx/zip';

const colOf = (ref: string) => [...ref.replace(/\d+$/, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export async function readXlsxSheets(buf: Uint8Array): Promise<string[][][]> {
  const entries = readZip(buf);
  const xml = async (name: string) => {
    const e = entries.find((x) => x.name === name);
    return e ? new DOMParser().parseFromString(await unzipText(e), 'application/xml') : null;
  };
  // Chữ có định dạng gồm nhiều đoạn <t>; bỏ phần phiên âm <rPh>.
  const textOf = (el: Element) => [...el.getElementsByTagName('t')].filter((t) => t.parentElement?.tagName !== 'rPh').map((t) => t.textContent ?? '').join('');
  const shared = [...((await xml('xl/sharedStrings.xml'))?.getElementsByTagName('si') ?? [])].map(textOf);
  const names = entries.map((e) => e.name).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  const sheets: string[][][] = [];
  for (const n of names) {
    const doc = await xml(n);
    sheets.push([...(doc?.getElementsByTagName('row') ?? [])].map((row) => {
      const cells: string[] = [];
      for (const c of row.getElementsByTagName('c')) {
        const type = c.getAttribute('t');
        const v = c.getElementsByTagName('v')[0]?.textContent ?? '';
        const ref = c.getAttribute('r');
        cells[ref ? colOf(ref) : cells.length] = type === 's' ? shared[Number(v)] ?? '' : type === 'inlineStr' ? textOf(c) : v;
      }
      return Array.from(cells, (x) => x ?? '');
    }));
  }
  return sheets;
}
