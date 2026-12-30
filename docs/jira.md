# Jira của tôi (dữ liệu Jira cá nhân, chỉ đọc)

Trang `/jira` (menu tài khoản → **Jira của tôi**) cho mỗi người quản lý đầu việc Jira **của chính mình**, chia thành các thẻ:

- **Việc cần làm** (thẻ mặc định), gồm ba phần trên cùng một trang; bấm ô trong khung "Việc cần chú ý" thì trang nhảy tới đúng phần:
  - **Cần làm**: việc được giao chưa xong, xếp theo hạn (quá hạn tô đỏ, đến hạn trong 7 ngày tô vàng) rồi độ ưu tiên; kèm mục "Đang làm nhưng tuần này chưa log work".
  - **Đang chờ tôi**: comment nhắc tên mình mà mình chưa comment lại; việc của mình đang chặn việc khác.
  - **Đang chờ người khác**: việc của mình bị việc khác chặn; việc mình tạo hoặc theo dõi mà người khác đang làm.
- **Đã làm**: sản phẩm đã nộp và giờ quy đổi theo tháng, số lần bị trả lại.
- **Worklog**: giờ log theo tuần hoặc theo tháng (12 kỳ gần nhất).
- **Tất cả mã Jira**: lọc theo được giao, tự tạo, theo dõi, có worklog, nhắc tên.
- **Báo cáo ngày** (cuối dãy thẻ): giờ đã log theo từng mã, phần còn thiếu, bản nháp báo cáo, mã có khả năng không đạt (xem mục riêng bên dưới).

Mỗi đầu việc hiện: trạng thái và số ngày ở trạng thái đó, hạn, ưu tiên, ngày bắt đầu, thời gian còn lại/ước tính, giờ mình đã log, việc con xong/tổng, số lần bị trả lại, việc cha, epic, sprint, đợt (fix version), thành phần, nhãn, việc đang chờ/đang chặn, comment mới nhất.

Không lấy worklog hay comment của đồng nghiệp, kể cả khi Jira cho phép người đó xem. Dữ liệu chỉ chủ tài khoản đọc được (RLS); quản trị, Hiệu trưởng và thư ký cũng không xem được. Hệ thống chỉ đọc Jira, không ghi gì lên Jira.

## Hai cách đưa dữ liệu lên

| | Nút "Đồng bộ Jira" (bookmarklet) | Đồng bộ tự động |
| --- | --- | --- |
| Chạy ở đâu | Trình duyệt của người dùng, trên trang Jira | Máy chủ web (Vercel), mỗi sáng 5 giờ 30 và khi bấm "Đồng bộ ngay" |
| Điều kiện | Mở được Jira (kể cả chỉ trong mạng trường) | Jira phải mở ra Internet; `FEATURE_JIRA=true` |
| Đăng nhập Jira | Dùng phiên đăng nhập Jira sẵn có, mật khẩu không rời trình duyệt | Personal Access Token của từng người, mã hóa AES-256-GCM bằng `TOKEN_ENCRYPTION_KEY` |
| Xác thực với web | Mã đồng bộ riêng (chỉ lưu bản băm SHA-256) | Phiên đăng nhập web |

### Nút "Đồng bộ Jira"

1. Vào **Jira của tôi → Tạo nút**, kéo nút đỏ **Đồng bộ Jira → UEB** lên thanh dấu trang.
2. Mở Jira của trường, đăng nhập, bấm dấu trang. Một khung nhỏ góc phải hiện tiến độ; xong sẽ có link quay về web.

Nút nạp mã từ `/api/jira/nut` (mã thu thập nằm ở `src/lib/jira/collect.ts`), đọc Jira REST API v2 bằng cookie của trang Jira, rồi gửi về `/api/jira/nhap`. Mỗi lần gửi thay toàn bộ dữ liệu cũ của người đó. Tạo lại nút thì nút cũ hết hiệu lực.

Các yêu cầu tới Jira chạy song song, tối đa 5 yêu cầu cùng lúc (`MAX_PARALLEL` trong `collect.ts`); giảm số này nếu Jira của trường bị quá tải.

### Đồng bộ tự động

Chỉ bật khi máy chủ Vercel gọi được Jira (thử: mở địa chỉ Jira bằng 4G, không qua wifi trường).

1. Đặt trên Vercel: `JIRA_BASE_URL` (ví dụ `http://<máy chủ Jira>:8080`), `FEATURE_JIRA=true`, `TOKEN_ENCRYPTION_KEY` (tạo bằng `openssl rand -base64 32`, bí mật), `CRON_SECRET`.
2. Mỗi người tạo token trong Jira: ảnh đại diện → **Profile → Personal Access Tokens → Create token** (Jira 8.14 trở lên), rồi dán vào trang Jira của tôi. Có thể thu hồi token trong Jira bất cứ lúc nào.

## Dữ liệu lấy về

Truy vấn JQL (trong 400 ngày gần nhất, cộng mọi việc đang mở được giao):

```
assignee = currentUser() OR reporter = currentUser() OR watcher = currentUser()
OR worklogAuthor = currentUser() OR comment ~ "<tên đăng nhập>"
```

- **Worklog**: chỉ các dòng có tác giả là mình.
- **Việc của tôi**: được giao cho mình hoặc mình có log work (Jira của trường thường giao việc cho người duyệt, người làm là người log work).
- **Sản phẩm đã nộp**: việc của tôi đã sang nhóm trạng thái "Xong" (statusCategory = done), tính theo tháng hoàn thành, kèm bảng theo loại sản phẩm.
- **Giờ quy đổi**: lấy từ trường tùy chỉnh có tên chứa "quy đổi"; không có thì trường "Sản phẩm", đọc số giờ ở cuối giá trị (ví dụ "5-Biên bản loại 1-1h" là 1 giờ). Nếu tên khác, đặt `JIRA_CONVERTED_HOURS_FIELD` bằng đúng tên trường. Trang hiện danh sách tên các trường tùy chỉnh đang có để dễ chọn.
- **Comment nhắc tên**: comment của người khác có `[~tên đăng nhập]`; "đã trả lời" khi mình có comment trên mã đó sau lời nhắc.
- **Ngày bắt đầu**: trường tùy chỉnh có tên chứa "Start date" hoặc "Ngày bắt đầu". **Epic**: trường "Epic Link". **Sprint**: trường "Sprint" (lấy sprint cuối).
- **Bị chặn / đang chặn**: liên kết loại "Blocks" (chỉ tính việc bên kia chưa xong).
- **Lịch sử trạng thái**: lấy từ changelog (30 lần chuyển gần nhất). "Bị trả lại" là lần chuyển từ trạng thái nhóm Xong về trạng thái chưa xong.

Mỗi người có thể bấm **Ngắt kết nối và xóa dữ liệu Jira đã lưu** để xóa token, mã đồng bộ và toàn bộ dữ liệu.

## Xuất báo cáo Excel và chia sẻ cho người liên quan

- Thẻ **Báo cáo Excel** trên trang Jira của tôi (`/jira?muc=bao-cao`) xuất file `.xlsx` (route `/jira/xuat`) cho: chỉ mình, một nhóm/dự án/đơn vị, mọi người liên quan, hoặc từng người được chọn; kỳ báo cáo tùy chọn. File có 6 trang: Tổng hợp theo người, Theo tháng, Sản phẩm đã nộp, Theo loại sản phẩm, Worklog, Mã việc. File được dựng bằng `src/lib/xlsx.ts`, không cần thư viện ngoài.
- Dữ liệu người khác chỉ có khi chính họ bật **Chia sẻ dữ liệu Jira của tôi**: cho Trưởng nhóm, Văn thư các nhóm mình tham gia (`leads`) hoặc mọi thành viên nhóm chung (`members`). Mặc định `none`. Không tính không gian cá nhân và nhóm đã lưu trữ.
- Người được chia sẻ chỉ đọc qua các hàm `jira_related_people`, `jira_related_issues`, `jira_related_worklogs` (migration `20261112000001_chia_se_jira.sql`), không có comment, lời nhắc tên, lịch sử trạng thái. Bảng gốc vẫn chỉ chủ đọc được. Kiểm thử: `supabase/tests/99_chia_se_jira.sql`.
- Mọi bảng trên trang (Tất cả mã Jira, Worklog, Sản phẩm, Chấm công, kiểu xem Bảng của Lịch) dùng chung `src/components/table/DataTable.tsx`: lọc từng cột, sắp xếp, chọn cột hiển thị (nhớ trên máy), mở rộng dòng, cộng tổng và tải Excel đúng phần đang lọc.

## Báo cáo ngày

Thẻ `/jira?muc=bao-cao-ngay&ngay=YYYY-MM-DD` (menu tài khoản → **Jira của tôi** → thẻ **Báo cáo ngày**, nằm cuối dãy thẻ; không có mục riêng trong menu), tính trong `src/lib/jira/daily.ts` từ dữ liệu Jira đã đồng bộ, không có bảng riêng.

- **Giờ log**: 14 ngày gần nhất, chỉ tiêu 8 giờ mỗi ngày làm việc; trừ ngày nghỉ phép theo đơn trên Jira; cuối tuần không tính.
- **Giờ chưa log**: gợi ý chia phần còn thiếu cho các mã đang mở (mã có bình luận trong ngày trước, rồi theo hạn), không vượt giờ ước tính còn lại. Gợi ý chỉ là số mờ: người dùng nhập giờ làm thật và tự ghi lên Jira. Web không tự log để cho đủ 8 giờ, vì quy định yêu cầu ghi giờ thực tế.
- **Bản nháp báo cáo**: kết quả trong ngày và kế hoạch ngày làm việc kế tiếp, kèm mã Jira, để chép vào mã báo cáo hằng ngày (nhận ra theo tên có "báo cáo công việc hằng ngày"; mã này không được gợi ý log giờ). Người nhận lưu trên trình duyệt.
- **Mã có khả năng không đạt**: *nguy cơ cao* khi quá hạn, bot kết luận chưa đạt, bị trả lại, có tên mình ở trường "Trừ 0.5", còn 3 ngày mà thiếu comment hoặc file, hoặc giờ còn lại nhiều hơn giờ làm việc đến hạn; *cần chú ý* khi sát hạn, thiếu minh chứng, hoặc 5 ngày chưa bình luận.

### Thông báo khẩn

- Mã *nguy cơ cao* vào quả chuông ở mức gấp (mục 9 của `my_alerts`, hàm `jira_nguy_co`, migration `20261227000001_thong_bao_khan.sql`), kể cả mã mình log work mà đang giao cho người khác. Riêng lý do "giờ còn lại nhiều hơn giờ làm việc đến hạn" chỉ hiện ở thẻ Báo cáo ngày. Gỡ nhắc rồi mà mã có lý do mới thì nhắc lại.
- Mục quá hạn hoặc gấp chưa từng báo trên trình duyệt này thì hiện khung báo ở góc màn hình (`src/components/UrgentNotice.tsx`), kiểm tra lại mỗi 5 phút khi trang đang mở. Không gửi email. Kiểm thử: `supabase/tests/99_zzzzzzzzzzzzzzzzz_thong_bao_khan.sql`.

## Dữ liệu máy chấm công của trường

Hệ thống chấm công (`https://chamcong4lan.ueb.edu.vn/ChamCong/BaoCao`) nằm trong mạng của trường, máy chủ web không gọi tới được. Vì vậy dùng lại nút "Đồng bộ Jira → UEB":

- Bấm nút khi đang mở trang Báo cáo chấm công (đã đăng nhập). Mã `/api/jira/nut` nhận ra trang chấm công, gọi `GET /api/chamcong/bao-cao?tu=&den=` của chính trang đó theo từng tháng (3 tháng gần nhất), chỉ giữ dòng của người đăng nhập (theo email ở `#userEmailDisplay` hoặc họ tên ở `#userNameDisplay`), rồi gửi về `POST /api/jira/cham-cong` kèm mã đồng bộ.
- Máy chủ chọn lại đúng tài khoản chấm công (trùng tên đăng nhập Jira, phần trước @ của email, hoặc họ tên khớp hồ sơ nếu chỉ một người trùng tên) trước khi lưu, nên không lưu dữ liệu của người khác. Lưu bằng `attendance_save_punches` (chỉ service role), ghi đè đúng khoảng ngày vừa gửi.
- Bảng `attendance_punches` (mỗi ngày một dòng: giờ vào/ra sáng chiều, vi phạm, giải trình, phút quy đổi, số lỗi) và `attendance_punch_sync` (lần đồng bộ gần nhất, cờ `excuse_error` khi hệ thống chấm công báo không đọc được đơn nghỉ). RLS: chỉ chủ đọc và xóa.
- Để tab chấm công mở thì nút tự đồng bộ lại tháng hiện tại mỗi 10 phút; trang Lịch → Chấm công tự làm mới mỗi phút. Muốn thật sự thời gian thực mà không cần mở tab thì cần trường mở API cho máy chủ web, hoặc một máy trong mạng trường chạy đồng bộ định kỳ.
- Trang Chấm công cảnh báo: ngày có lỗi chưa giải trình (kèm đối chiếu đơn nghỉ trên Jira: đã duyệt nhưng máy chưa ghi nhận, đang chờ duyệt, hay chưa có đơn), hệ thống chấm công không đọc được đơn nghỉ, dữ liệu máy chấm công cũ hơn 1 ngày.

## Mã Jira trên đầu việc

- Mỗi đầu việc (cả việc **Cá nhân**: mã gắn ở đó chỉ chủ thấy) có dòng **+ Gắn mã Jira**: dán link Jira hoặc gõ mã (ví dụ `KKTPT-7377`), Enter là lưu; để trống rồi Enter là bỏ mã. Người sửa được việc và người được giao đều gắn được.
- Cột `tasks.jira_key`, `tasks.jira_url` (migration `20261114000001_jira_dau_viec.sql`); trigger `tasks_jira` bỏ link khi bỏ mã (từ `20261114000004_jira_viec_ca_nhan.sql` cho gắn cả việc Cá nhân). Kiểm thử: `supabase/tests/99_zzzzz_jira_dau_viec.sql`.
- Sau khi gắn, trang Việc và trang nhóm đối chiếu mã với **Jira của tôi** của chính người xem (`src/lib/jira/brief.ts`) để hiện loại (Task/Work/Sub-task), trạng thái, việc cha ("thuộc …": việc cha của sub-task hoặc liên kết Gantt *is child task of*), số việc con xong, giờ mình đã log. Mã không có trong dữ liệu của người xem thì chỉ hiện mã và link.
- Hệ thống không tạo hay sửa issue trên Jira.

## Cây công việc Jira (dùng chung)

- Trang `/jira/cay` (trang Jira của tôi → thẻ **Cây công việc**) hiện Task của các đơn vị > Work > Sub-task, chia theo dự án Jira (đơn vị); lọc theo đơn vị, tìm theo mã/tên/người làm, ẩn cây đã xong. Cột bên phải là Việc trên web đang gắn mã đó; mã chưa xong mà chưa link thì có cảnh báo và nút **+ Link Việc** để gõ tìm Việc chưa có mã ở mọi đơn vị, kể cả việc đã xong và việc Cá nhân của mình, có mục Gợi ý theo tên.
- Mỗi lần ai đó đồng bộ Jira, `collectMyJira` đọc thêm việc cha (cha của sub-task, hoặc liên kết Gantt *is child task of*) và các việc con (*is parent task of*, sub-task), tối đa 3 vòng và 800 mã, rồi ghi vào bảng dùng chung `jira_tree` qua `jira_save_tree` (migration `20261114000002_cay_cong_viec_jira.sql`). Lỗi ở bước này không làm hỏng lần đồng bộ.
- `jira_tree` chỉ có mã, tên, loại, trạng thái, đơn vị, người được giao, hạn, việc cha; không có worklog, comment, mô tả; bỏ đơn nghỉ phép, làm ngoài giờ. Mọi tài khoản đang hoạt động xem được. Mã không ai đồng bộ lại trong 120 ngày tự bị xóa. Kiểm thử: `supabase/tests/99_zzzzzz_cay_cong_viec_jira.sql`.
- Ô mã Jira trên đầu việc cũng dùng `jira_tree` khi mã không có trong Jira của tôi, và có link **Xem cây**.

## Đăng ký CORE giảng dạy (core.tradavn.com)

Hệ thống Đăng ký & Phê duyệt CORE giảng dạy do Trường quản lý (máy chủ `api-core.tradavn.com`), web không gọi tới được bằng tài khoản của từng người. Vì vậy dùng lại nút "Đồng bộ Jira → UEB":

- Bấm nút khi đang mở trang CORE đã đăng nhập. Mã `/api/jira/nut` nhận ra tên miền `core.tradavn.com`, gọi `GET /registrations/my` của CORE (từng trang 100 dòng) bằng mã đăng nhập CORE có sẵn trong trình duyệt (`localStorage.accessToken`; không gửi về web), rồi gửi danh sách và email đăng nhập CORE về `POST /api/jira/core` kèm mã đồng bộ.
- Máy chủ chỉ lưu khi email đăng nhập CORE trùng email tài khoản web; chuẩn hoá từng đăng ký bằng `src/lib/core.ts` (tên trường CORE không công bố, nên đọc theo vài tên có thể có, giữ bản gốc ở cột `raw`), lưu bằng `core_save_registrations` (chỉ service role): thay toàn bộ đăng ký của người đó, giữ `status_since` khi trạng thái không đổi, trả về số đăng ký đổi trạng thái.
- Bảng `core_registrations`, `core_sync` (migration `20261208000001_dang_ky_core.sql`). RLS: chỉ chủ đọc và xoá.
- Trang `/core` (mục **Thông tin CORE** trong menu tài khoản, ngay dưới Jira của tôi; link cũ `/jira/core` tự chuyển sang): bảng đăng ký, trạng thái (Nháp, Chờ bộ môn duyệt, Đã duyệt, Bị trả lại, Đang xin xoá), ý kiến duyệt, thời điểm đổi trạng thái; nút mở trang CORE.
- Để tab CORE mở thì nút tự đồng bộ lại mỗi 10 phút và hiện khung báo khi có đăng ký đổi trạng thái.
- Web **không ghi gì lên CORE**: đăng ký mới, sửa, xin xoá làm trên trang CORE (là hồ sơ nộp cho bộ môn, cần người dùng tự bấm).

## Cổng NCKH (cong-nckh-ueb.vercel.app), dùng chung cả website

- Mở Cổng (đã đăng nhập), bấm nút "Đồng bộ Jira → UEB", rồi bấm **Gửi về web UEB**. Trang `/nckh` (thẻ "Cổng NCKH" trong Công cụ nghiên cứu) hiện dữ liệu theo từng khoa cho mọi tài khoản đang hoạt động.
- `src/lib/nckh/collect.ts` đọc trang chủ, `/chua-xac-dinh` và trang đang mở, kèm các trang số tiếp theo (tham số `page`, `trang` hoặc `p`, tối đa 100 trang). Trang chủ có phần riêng của người bấm nên chỉ lấy bảng tên "Tiến độ…". Trang không dùng thẻ `table` thì nút cho chép khung trang (tên cột, tên ô, thẻ HTML) để chỉnh mã.
- Khoa nằm ở dòng thứ hai dưới tên giảng viên được tách thành cột "Khoa/Viện"; "11% (5/42)" được tách thành số tài liệu, đã khai, chưa khai khi hiện trên trang. Mã dòng không tính các cột hay đổi (tiến độ, trạng thái, số lượng), nên tiến độ đổi vẫn là cùng một dòng. Migration `20261225000002_nckh_tach_khoa.sql` chuyển dữ liệu của bản đầu sang dạng này.
- Cổng chặn gửi dữ liệu sang web khác (CSP `connect-src 'self'`), nên nút mở `/nckh/nhan` và chuyển dữ liệu bằng `postMessage` (hai bên đều kiểm tra tên miền); trang đó gửi `POST /api/nckh` bằng phiên đăng nhập web của người bấm.
- `src/lib/nckh/parse.ts` bỏ cột email, điện thoại, ngày sinh, căn cước, địa chỉ, tài khoản; đoán cột khoa ("Khoa", "Khoa/Viện", "Đơn vị"), không có thì lấy khoa đang chọn ở bộ lọc.
- Bảng `nckh_pages`, `nckh_rows`, hàm `nckh_save` (migration `20261225000001_cong_nckh.sql`). Lần cập nhật sau không xoá dòng cũ, vì người bấm có thể chỉ thấy một phần; dòng không thấy có `seen_at` cũ hơn `synced_at`. Kiểm thử: `supabase/tests/99_zzzzzzzzzzzz_cong_nckh.sql`.
- Trang nhóm của khoa/viện và bộ môn có thẻ **NCKH** (`src/lib/nckh/units.ts`, `src/components/NckhProgress.tsx`): khoa thấy giảng viên cả khoa, bộ môn (nhóm con loại "khác") chỉ thấy người đã gán. Cổng không ghi bộ môn nên trưởng nhóm bộ môn/khoa, quản trị, thư ký toàn trường gán tay hoặc dán danh sách tên (`nckh_units`, `nckh_set_unit`, migration `20261225000003_nckh_bo_mon.sql`). "Khoa Kinh tế Quốc tế" trên web được khớp với "Khoa Kinh tế & Kinh doanh quốc tế" trên Cổng.
