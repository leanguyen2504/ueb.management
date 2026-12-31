// Kiểm tra src/lib/guide.ts theo kịp web: mọi trang đều được nhắc tới, link không trỏ vào trang đã bỏ, câu hỏi không trùng.
// Chạy: npm run check:guide (cần Node 22.18 trở lên để đọc thẳng tệp .ts).
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NO_GUIDE, START, TOPICS } from '../src/lib/guide.ts';

const app = fileURLToPath(new URL('../src/app/(app)', import.meta.url));
const routes = readdirSync(app, { recursive: true })
  .map((f) => String(f).replaceAll('\\', '/'))
  .filter((f) => /(^|\/)page\.tsx$/.test(f))
  .map((f) => '/' + f.replace(/\/?page\.tsx$/, ''))
  .filter((r) => !r.includes('['));
const base = (href) => href.split(/[?#]/)[0];
const qa = TOPICS.flatMap((t) => t.qa);
const linked = new Set([...qa, ...START].map((x) => base(x.href)));
const errors = [];
for (const r of routes) if (!linked.has(r) && !NO_GUIDE.includes(r)) errors.push(`Trang ${r} chưa có trong src/lib/guide.ts: thêm thẻ hoặc câu hỏi cho trang này.`);
for (const h of [...linked, ...NO_GUIDE]) if (!routes.includes(h)) errors.push(`src/lib/guide.ts trỏ tới ${h} nhưng không có trang này.`);
const seen = new Map();
for (const x of qa) {
  for (const k of [x.q, ...(x.keys ?? [])]) {
    if (seen.has(k)) errors.push(`“${k}” có ở cả “${seen.get(k)}” và “${x.q}”.`);
    seen.set(k, x.q);
  }
  for (const k of x.keys ?? []) if (!/^[a-z0-9]+( [a-z0-9]+)*$/.test(k)) errors.push(`Từ khóa “${k}” phải là chữ thường, không dấu.`);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`Hướng dẫn đủ: ${routes.length} trang, ${qa.length} câu hỏi.`);
