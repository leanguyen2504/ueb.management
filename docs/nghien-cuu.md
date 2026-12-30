# Công cụ nghiên cứu, hồ sơ và Common Workspace

## Dữ liệu lưu ở đâu

| Người dùng | Công trình nghiên cứu | Hồ sơ nghề nghiệp | Họ tên, chức vụ, điện thoại, giới thiệu |
|---|---|---|---|
| Chủ Common Workspace (vai trò `owner`) | `cw.research_items`, `cw.research_sections` | `cw.member_profiles.cv` | Có ở cả hai, sửa bên nào thì bên kia đổi theo |
| Mọi người khác | `public.research_items`, `public.research_sections` | `public.profile_cv` | `public.profiles` |

- Hàm `private.cw_main(user)` quyết định: trả về tài khoản giữ hồ sơ chính bên Common Workspace (kể cả khi đó là email liên kết khác), `null` thì lưu ở UEB. Web gọi `public.cw_la_chinh()`, xem `stores()` ở `src/lib/research.ts`.
- Đồng bộ họ tên, chức vụ, điện thoại, giới thiệu bằng trigger `ho_so_sang_cw`, `ho_so_sang_ueb`; chỉ chép ô vừa đổi.
- Migration `20261230200001_luu_theo_nguoi.sql`, kiểm thử `99_…_luu_theo_nguoi.sql`.

## Công cụ nghiên cứu (`/nghien-cuu`)

- Thêm công trình kèm khung soạn, viết từng mục, đổi trạng thái, đặt hạn, tra nơi nhận bài. Chỉ chủ công trình xem được; quản trị không xem được.
- Chủ Common Workspace có thêm nút **Mở bản đầy đủ** (mời người, kế hoạch nộp bài, tài liệu, xuất Word).
- Không có nút xóa; không dùng nữa thì chuyển **Tạm dừng**.
- Lưu mục soạn có kiểm tra `updated_at` để không đè bài đang sửa ở nơi khác.
- Khung soạn: `src/lib/research-templates.json`, chép từ `common-workspace/app/research-templates.js` của repo `klea_workspace`. Sửa bên đó thì chép lại.

## Hồ sơ nghề nghiệp (`/tai-khoan`)

- Kinh nghiệm, học vấn, dự án, chứng chỉ, giải thưởng, điểm thi, ngoại ngữ, kỹ năng. Đọc, ghi qua hàm `ho_so_cv`, `luu_ho_so_cv`, `xoa_muc_ho_so_cv`.
- Mỗi phần có nhãn **Đồng nghiệp xem được** hoặc **Chỉ mình bạn thấy** (`src/components/AiThay.tsx`). Thêm phần thông tin cá nhân mới thì gắn nhãn này.
- Hồ sơ lưu ở UEB: đồng nghiệp đã đăng nhập xem được. Hồ sơ lấy từ Common Workspace: chỉ chính chủ thấy trên web UEB, và chỉ xóa mục được bên Common Workspace.
