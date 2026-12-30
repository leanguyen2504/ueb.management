# Công cụ nghiên cứu và Common Workspace

- Trang `/nghien-cuu` là bản gọn của Công cụ nghiên cứu trên Common Workspace: thêm công trình kèm khung soạn, viết từng mục, đổi trạng thái, đặt hạn, tra nơi nhận bài. Việc khác (mời người, kế hoạch nộp bài, tài liệu, xuất Word) bấm **Mở bản đầy đủ**.
- Hai web dùng chung cơ sở dữ liệu và tài khoản đăng nhập. Trang đọc, ghi thẳng `cw.research_items`, `cw.research_sections`, `cw.venues` bằng phiên của người dùng; RLS của schema `cw` quyết định ai xem được (chủ công trình và người được mời, quản trị UEB không xem được).
- Bản gọn không có nút xóa; không dùng nữa thì chuyển **Tạm dừng**.
- Lưu mục soạn có kiểm tra `updated_at` để không đè bài đang sửa bên Common Workspace.
- Khung soạn: `src/lib/research-templates.json`, chép từ `common-workspace/app/research-templates.js` của repo `klea_workspace`. Sửa bên đó thì chép lại.
- **Hồ sơ cá nhân** có thẻ Common Workspace, chỉ chủ hồ sơ thấy, dẫn sang hồ sơ bên đó.
