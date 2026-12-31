<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Hướng dẫn sử dụng và Trợ lý công việc

Mỗi khi thêm trang, thêm tính năng, đổi tên nút hoặc đổi cách làm, sửa `src/lib/guide.ts` trong cùng pull request: thêm thẻ hoặc câu hỏi (`q`, `a`, `keys` không dấu, `href`, `open`). Trang Hướng dẫn sử dụng và Trợ lý công việc đều đọc từ tệp này. CI chạy `npm run check:guide` và báo lỗi khi một trang chưa có trong hướng dẫn hoặc link trỏ tới trang đã bỏ; đổi nút trong trang có sẵn thì CI không phát hiện được, phải tự nhớ sửa.
