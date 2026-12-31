// Nội dung hướng dẫn dùng web, một nguồn duy nhất cho hai nơi: trang Hướng dẫn sử dụng và Trợ lý công việc.
// Web có tính năng mới, đổi tên nút hoặc đổi cách làm: sửa ở đây, cả hai nơi đổi theo.
// `npm run check:guide` (chạy trong CI) báo lỗi khi một trang chưa có trong tệp này hoặc link trỏ tới trang không còn.
// Tệp này không import gì để script kiểm tra đọc thẳng được. Repo công khai: không ghi tài liệu nội bộ, tên hay số điện thoại cán bộ.

export type Qa = {
  /** Câu hỏi mẫu, hiện trên trang Hướng dẫn và trong danh sách chủ đề của trợ lý. */
  q: string;
  a: string;
  /** Các cách hỏi khác: cụm từ KHÔNG DẤU, chữ thường. Trúng cụm nào là trợ lý chọn câu này, nên tránh cụm quá ngắn. */
  keys?: string[];
  href: string;
  open: string;
};
export type Guide = { href: string; icon: string; title: string; open: string; points: string[]; qa: Qa[] };
export type Topic = { title: string; qa: Qa[] };

export const START: { title: string; text: string; href: string; open: string }[] = [
  { title: 'Xem việc hôm nay', text: 'Trang Hôm nay gom việc đến hạn, lịch trong ngày và các cảnh báo cần xử lý.', href: '/', open: 'Mở Hôm nay' },
  { title: 'Tạo việc đầu tiên', text: 'Bấm Tạo mới ở góc trên, chọn Việc mới, ghi tên việc và hạn.', href: '/viec#tao-viec', open: 'Tạo việc' },
  { title: 'Vào nhóm của bạn', text: 'Mỗi nhóm, dự án có việc, lịch, tài liệu và thành viên riêng.', href: '/nhom', open: 'Mở Nhóm và Dự án' },
  { title: 'Hoàn thiện hồ sơ', text: 'Thêm họ tên, ảnh và thông tin liên hệ để đồng nghiệp nhận ra bạn. Mỗi phần có ô chọn “Đồng nghiệp xem được” hoặc “Chỉ mình tôi thấy”.', href: '/tai-khoan', open: 'Mở Hồ sơ cá nhân' },
];

export const NEWCOMER: Topic = { title: 'Mới bắt đầu', qa: [
  { q: 'Tôi mới dùng web, nên bắt đầu từ đâu?', keys: ['moi dung', 'moi vao', 'nguoi moi', 'bat dau tu dau', 'bat dau the nao', 'chua biet gi', 'chua quen', 'khong biet dung', 'cach dung web', 'su dung web', 'dung web nay'], href: '/huong-dan', open: 'Mở Hướng dẫn sử dụng',
    a: 'Làm bốn bước: xem trang Hôm nay để biết việc và lịch trong ngày; tạo một việc bằng nút Tạo mới ở góc trên; mở Nhóm và Dự án để vào nhóm của bạn; điền Hồ sơ cá nhân. Chưa rõ mục nào thì hỏi trợ lý “mục đó dùng để làm gì”.' },
  { q: 'Web này dùng để làm gì?', keys: ['web nay lam gi', 'web nay la gi', 'trang nay la gi', 'he thong nay la gi', 'he thong nay dung', 'ueb management la gi', 'web co nhung gi', 'web co gi', 'co nhung muc nao', 'co nhung chuc nang', 'co nhung tinh nang'], href: '/huong-dan', open: 'Mở Hướng dẫn sử dụng',
    a: 'Đây là nơi quản lý công việc của đồng nghiệp trong Trường: việc và hạn, lịch, hồ sơ họp, nhóm và dự án, soạn thảo văn bản, nghiên cứu, thủ tục hành chính. Các mục nằm ở thanh bên trái (máy tính) hoặc thanh dưới và menu ảnh đại diện (điện thoại).' },
  { q: 'Đăng nhập thế nào?', keys: ['dang nhap', 'mat khau', 'login', 'vao web the nao', 'tao tai khoan', 'dang ky tai khoan', 'co tai khoan'], href: '/huong-dan', open: 'Mở Hướng dẫn sử dụng',
    a: 'Web không dùng mật khẩu. Nhập email @vnu.edu.vn, bấm Gửi mã đăng nhập, rồi nhập mã trong thư hoặc bấm liên kết trong thư trên chính trình duyệt đó. Người mới có thể cần được một đồng nghiệp mời trước nếu hệ thống báo email chưa được mời.' },
  { q: 'Không nhận được thư đăng nhập thì làm gì?', keys: ['khong nhan duoc thu', 'khong nhan duoc ma', 'khong thay ma', 'khong thay thu', 'ma khong dung', 'ma het han', 'chua thay ma', 'chua nhan duoc ma', 'gui lai ma'], href: '/huong-dan', open: 'Mở Hướng dẫn sử dụng',
    a: 'Xem cả thư mục Spam. Đợi khoảng một phút rồi gửi lại mã; chỉ mã mới nhất dùng được. Nếu web báo đã gửi hết số thư trong giờ, hãy thử lại sau khoảng một giờ hoặc báo quản trị hệ thống.' },
  { q: 'Dùng web trên điện thoại được không?', keys: ['dien thoai', 'mobile', 'iphone', 'android', 'may tinh bang', 'khong thay muc', 'khong thay menu'], href: '/huong-dan', open: 'Mở Hướng dẫn sử dụng',
    a: 'Được, mở bằng trình duyệt như trên máy tính. Thanh dưới có Hôm nay, Việc, Lịch, Họp, Nhóm và Dự án. Soạn thảo, Công cụ nghiên cứu, Hành chính và Hướng dẫn nằm trong menu khi bấm ảnh đại diện ở góc trên.' },
  { q: 'Tôi chưa thuộc nhóm nào thì làm gì?', keys: ['chua thuoc nhom', 'chua co nhom', 'khong co nhom', 'chua vao nhom', 'khong thay nhom', 'khong thay gi', 'trang trong'], href: '/nhom', open: 'Mở Nhóm và Dự án',
    a: 'Mở Nhóm và Dự án, chọn đơn vị hoặc dự án của bạn rồi bấm Xin tham gia. Trưởng nhóm hoặc Văn thư sẽ nhận hoặc từ chối. Trong lúc chờ, bạn vẫn dùng được việc Cá nhân, Lịch cá nhân, Soạn thảo và Hành chính.' },
  { q: 'Đổi giao diện tối hoặc sáng ở đâu?', keys: ['giao dien toi', 'giao dien sang', 'che do toi', 'dark mode', 'nen toi', 'nen den', 'mau nen'], href: '/huong-dan', open: 'Mở Hướng dẫn sử dụng',
    a: 'Bấm ảnh đại diện ở góc trên bên phải, chọn Chuyển giao diện tối hoặc Chuyển giao diện sáng.' },
  { q: 'Đăng xuất ở đâu?', keys: ['dang xuat', 'thoat tai khoan', 'logout'], href: '/tai-khoan', open: 'Mở Hồ sơ cá nhân',
    a: 'Bấm ảnh đại diện ở góc trên bên phải rồi chọn Đăng xuất. Nên đăng xuất khi dùng máy chung.' },
  { q: 'Trợ lý này làm được gì?', keys: ['tro ly nay', 'tro ly la gi', 'tro ly lam', 'tro ly ai', 'tro ly cong viec', 'chatbot', 'co phai ai', 'tri tue nhan tao', 'ban la ai', 'ban lam duoc gi', 'hoi duoc gi', 'hoi nhung gi'], href: '/huong-dan', open: 'Mở Hướng dẫn sử dụng',
    a: 'Trợ lý tra việc, lịch, mục chờ duyệt, quy trình hành chính và cách dùng web từ dữ liệu bạn được phép xem. Trợ lý chạy theo từ khóa cố định, không phải mô hình AI, không gửi dữ liệu ra ngoài và không tạo hay sửa gì.' },
] };

export const MAIN: Guide[] = [
  { href: '/', icon: 'today', title: 'Hôm nay', open: 'Mở Hôm nay', points: [
    'Việc đến hạn, việc quá hạn và lịch trong ngày của bạn.',
    'Cảnh báo cần xử lý, ví dụ cuộc họp còn thiếu tài liệu.',
    'Trợ lý công việc: bấm câu gợi ý hoặc gõ câu hỏi về việc, lịch, mục chờ duyệt, thủ tục hành chính và cách dùng web. Trợ lý chỉ đọc, không sửa dữ liệu.',
  ], qa: [] },
  { href: '/viec?xem=gantt', icon: 'tasks', title: 'Việc', open: 'Mở Việc', points: [
    'Việc của bạn trong các nhóm và trong mục Cá nhân (chỉ bạn thấy).',
    'Xem dạng Gantt hoặc danh sách; đổi trạng thái, ghi tiến độ ngay trên từng việc.',
    'Gắn sản phẩm cho việc: kéo thả tệp (tối đa 25 MB), dán link Google Drive hoặc gõ ghi chú.',
    'Việc lặp lại: khi bấm Hoàn thành, lần kế tiếp tự được tạo.',
  ], qa: [
    { q: 'Làm sao tạo việc mới?', keys: ['tao viec', 'tao mot viec', 'tao 1 viec', 'them viec', 'them mot viec', 'tao cong viec', 'viec moi'], href: '/viec#tao-viec', open: 'Tạo việc',
      a: 'Bấm Tạo mới ở góc trên, chọn Việc mới, ghi tên việc và hạn. Việc tạo ở đây giao cho chính bạn; để trong mục Cá nhân thì chỉ bạn thấy.' },
    { q: 'Làm sao giao việc cho người khác?', keys: ['giao viec', 'phan cong viec', 'phan cong cho', 'phan viec', 'giao cho nguoi khac', 'nguoi thuc hien'], href: '/nhom', open: 'Mở Nhóm và Dự án',
      a: 'Mở nhóm, vào thẻ Việc, bấm Tạo việc và chọn người thực hiện. Người đó phải là thành viên của nhóm và sẽ nhận thông báo. Bạn cần quyền Tạo trong nhóm.' },
    { q: 'Làm sao đánh dấu việc đã xong?', keys: ['danh dau xong', 'da xong', 'hoan thanh viec', 'doi trang thai', 'trang thai viec', 'cap nhat trang thai', 'bao xong'], href: '/viec', open: 'Mở Việc',
      a: 'Đổi trạng thái ngay trên dòng việc: Cần làm, Đang làm, Chờ duyệt, Hoàn thành. Chọn Chờ duyệt khi việc cần Trưởng nhóm xem trước.' },
    { q: 'Ghi phần trăm tiến độ của việc thế nào?', keys: ['phan tram', 'ghi tien do', 'cap nhat tien do', 'tien do viec', 'xem tien do'], href: '/viec?xem=tien-do', open: 'Mở Tiến độ',
      a: 'Trong Việc, ghi % tiến độ trên từng việc. Thẻ Tiến độ cho thấy tình hình chung của các việc.' },
    { q: 'Làm sao đổi hạn của việc?', keys: ['doi han', 'gia han', 'sua han', 'lui han', 'doi ngay cua viec', 'doi deadline'], href: '/viec?xem=gantt', open: 'Mở Gantt',
      a: 'Mở việc để sửa hạn, hoặc trên Gantt kéo thanh để dời cả việc, kéo mép trái hay phải để đổi ngày bắt đầu hoặc hạn. Bạn cần quyền Sửa trong nhóm; chưa có thì nhờ Trưởng nhóm hoặc Văn thư.' },
    { q: 'Biểu đồ Gantt là gì, xem ở đâu?', keys: ['gantt', 'bieu do'], href: '/viec?xem=gantt', open: 'Mở Gantt',
      a: 'Gantt vẽ mỗi việc thành một thanh ngang theo ngày bắt đầu và hạn, để thấy việc nào trùng nhau hay sắp tới hạn. Mở Việc rồi chọn thẻ Gantt.' },
    { q: 'Làm sao gắn tệp hoặc sản phẩm vào việc?', keys: ['gan san pham', 'nop san pham', 'gan tep', 'dinh kem', 'gan file', 'nop file', 'gan link', 'nop ket qua'], href: '/viec', open: 'Mở Việc',
      a: 'Trên từng việc, kéo thả tệp vào ô sản phẩm (tối đa 25 MB), dán link, hoặc gõ ghi chú rồi nhấn Enter. Tệp lớn hơn hãy để trên Google Drive rồi dán link.' },
    { q: 'Tạo việc lặp lại hằng tuần, hằng tháng thế nào?', keys: ['lap lai', 'viec dinh ky', 'dinh ky', 'moi thang mot lan'], href: '/viec#tao-viec', open: 'Tạo việc',
      a: 'Khi tạo việc, chọn lặp lại: hằng ngày, thứ Hai đến thứ Sáu, hằng tuần, hằng tháng hoặc hằng năm. Khi bạn chọn Hoàn thành, lần kế tiếp tự được tạo.' },
    { q: 'Nhắc người khác làm việc bằng cách nào?', keys: ['don doc', 'nhac viec', 'nhac nguoi', 'nhac dong nghiep', 'hoi thuc'], href: '/viec', open: 'Mở Việc',
      a: 'Bấm nút Đôn đốc trên việc đó. Người được giao nhận một thông báo nhắc việc.' },
    { q: 'Làm sao xóa một việc?', keys: ['xoa viec', 'xoa cong viec', 'huy viec', 'bo viec', 'de nghi xoa'], href: '/viec', open: 'Mở Việc',
      a: 'Trưởng nhóm, hoặc chủ của mục Cá nhân, bấm Xóa là mất hẳn, không hoàn tác được. Thành viên khác thấy nút Đề nghị xóa để gửi Trưởng nhóm duyệt.' },
    { q: 'Tôi không sửa được một việc, vì sao?', keys: ['khong sua duoc', 'quyen sua', 'khong doi duoc', 'sua viec'], href: '/nhom', open: 'Mở Nhóm và Dự án',
      a: 'Người được giao việc đổi được trạng thái và tiến độ. Sửa tên, hạn, mô tả hoặc người thực hiện cần quyền Sửa trong nhóm đó; hãy nhờ Trưởng nhóm hoặc Văn thư.' },
    { q: 'Việc Cá nhân khác gì việc trong nhóm?', keys: ['viec ca nhan', 'muc ca nhan', 'du an ca nhan', 'viec rieng cua toi'], href: '/viec', open: 'Mở Việc',
      a: 'Việc Cá nhân chỉ bạn thấy. Việc trong nhóm thì thành viên có quyền xem nhóm đó đều thấy. Có thể gom nhiều việc riêng vào một Dự án cá nhân.' },
    { q: 'Gắn mã Jira vào việc để làm gì?', keys: ['gan ma jira', 'gan jira', 'noi jira'], href: '/viec', open: 'Mở Việc',
      a: 'Gắn mã để biết việc này ứng với mã nào trên Jira của Trường và mở nhanh mã đó. Việc trong mục Cá nhân không gắn được mã Jira.' },
  ] },
  { href: '/lich', icon: 'calendar', title: 'Lịch', open: 'Mở Lịch', points: [
    'Lịch của nhóm và lịch cá nhân trên cùng một trang.',
    'Trang đặt lịch: gửi link để người khác chọn giờ trống; cuộc họp chỉ vào lịch khi bạn xác nhận.',
    'Chấm công: ghép máy chấm công, lịch, việc và worklog theo tháng, chỉ bạn xem được.',
  ], qa: [
    { q: 'Làm sao tạo lịch họp cho nhóm?', keys: ['tao lich', 'them lich', 'tao cuoc hop', 'tao su kien', 'lich nhom', 'len lich hop', 'dat lich hop nhom'], href: '/lich?them=1', open: 'Tạo lịch nhóm',
      a: 'Bấm Tạo mới ở góc trên, chọn Lịch nhóm, rồi chọn nhóm, loại (Cuộc họp, Sự kiện, Hạn chót, Khác) và giờ. Thành viên nhóm nhận thông báo. Trên máy tính có thể kéo chuột trên khung giờ của trang Lịch để tạo nhanh.' },
    { q: 'Đổi giờ hoặc dời một lịch thế nào?', keys: ['doi gio', 'doi lich', 'sua lich', 'chuyen lich', 'keo lich'], href: '/lich', open: 'Mở Lịch',
      a: 'Trên trang Lịch, kéo mục đó sang giờ khác để dời, kéo mép dưới để đổi giờ kết thúc, hoặc bấm vào mục rồi chọn Sửa. Bạn chỉ sửa được lịch mình có quyền Sửa.' },
    { q: 'Làm sao xóa một lịch?', keys: ['xoa lich', 'huy lich', 'bo lich', 'huy cuoc hop'], href: '/lich', open: 'Mở Lịch',
      a: 'Bấm vào mục trên trang Lịch rồi chọn Xóa. Lịch của nhóm chỉ Trưởng nhóm xóa thẳng được, người khác gửi đề nghị để Trưởng nhóm duyệt. Xóa xong không hoàn tác được.' },
    { q: 'Ghi lịch riêng, lịch dạy của tôi ở đâu?', keys: ['lich ca nhan', 'lich rieng', 'lich day', 'lich giang', 'gio day', 'gio giang'], href: '/lich/ca-nhan', open: 'Mở Lịch cá nhân',
      a: 'Mở Lịch, thẻ Lịch cá nhân, bấm Tạo rồi chọn loại lịch: giảng dạy, sự kiện, công việc hoặc khác. Lịch dạy có thể gắn học phần CORE và lặp hằng tuần. Cuối trang có tổng kết giờ và minh chứng.' },
    { q: 'Lịch dự kiến là gì?', keys: ['lich du kien', 'da dien ra', 'mau xam'], href: '/lich/ca-nhan', open: 'Mở Lịch cá nhân',
      a: 'Là lịch chưa chắc diễn ra, hiện màu xám và chưa tính vào tổng giờ. Khi buổi đó đã xong, mở mục và bấm Đã diễn ra để tính giờ.' },
    { q: 'Giao lịch cho đồng nghiệp được không?', keys: ['giao lich', 'lich cua dong nghiep', 'lich cua nguoi khac', 'nhan lich', 'tu choi lich'], href: '/lich/ca-nhan', open: 'Mở Lịch cá nhân',
      a: 'Được. Khi tạo ở Lịch cá nhân, chọn tên đồng nghiệp ở ô Lịch của. Người đó bấm Nhận hoặc Từ chối, xong thì báo lại; bạn có thể Thu hồi.' },
    { q: 'Vì sao tôi không thấy một cuộc họp trên lịch?', keys: ['khong thay lich', 'khong thay cuoc hop', 'khong hien lich', 'xem moi lich', 'lich toan truong', 'thieu lich'], href: '/lich?tat_ca=1', open: 'Xem mọi lịch',
      a: 'Mặc định trang Lịch chỉ hiện lịch liên quan tới bạn: nhóm bạn tham gia, lịch gặp và buổi họp có tên bạn. Bấm Xem mọi lịch tôi được xem ở cột bên để thấy tất cả.' },
    { q: 'Xem lịch dạng bảng và tải Excel thế nào?', keys: ['lich dang bang', 'xuat lich', 'tai lich', 'lich ra excel', 'lich excel'], href: '/lich?xem=bang', open: 'Mở lịch dạng Bảng',
      a: 'Trong trang Lịch chọn kiểu xem Bảng: mọi mục trong tháng, lọc theo loại lịch, địa điểm, thứ, rồi tải Excel. Các kiểu xem khác là Ngày, Tuần, Tháng, Lịch biểu.' },
    { q: 'Làm sao để người khác đặt lịch gặp tôi?', keys: ['trang dat lich', 'link dat lich', 'dat lich hen', 'dat lich gap', 'hen gap', 'gio trong', 'gio ranh'], href: '/dat-lich', open: 'Mở Đặt lịch',
      a: 'Mở Lịch, thẻ Trang đặt lịch, đặt khung giờ rảnh trong tuần rồi bấm Tạo trang đặt lịch và gửi link. Người ngoài Trường cũng dùng được link và chỉ thấy giờ trống. Cuộc hẹn chỉ vào lịch khi bạn bấm Xác nhận.' },
    { q: 'Xác nhận hoặc từ chối yêu cầu đặt lịch ở đâu?', keys: ['xac nhan lich', 'tu choi hen', 'yeu cau dat lich', 'duyet lich hen', 'huy lich hen', 'huy hen'], href: '/dat-lich', open: 'Mở Đặt lịch',
      a: 'Mở Trang đặt lịch, mục Chờ xác nhận, bấm Xác nhận hoặc Từ chối và có thể ghi thêm lời nhắn. Lịch đã nhận vẫn hủy được bằng Hủy lịch.' },
    { q: 'Kết nối Google Calendar để làm gì?', keys: ['google calendar', 'google meet', 'link meet', 'lich google', 'ket noi google'], href: '/dat-lich', open: 'Mở Đặt lịch',
      a: 'Ở Trang đặt lịch, bấm Kết nối Google Calendar thì khi bạn xác nhận cuộc hẹn, khách nhận thư mời kèm link Google Meet.' },
    { q: 'Xem chấm công của tôi ở đâu?', keys: ['xem cham cong', 'bang cham cong', 'cham cong cua toi', 'cham cong o dau', 'gio vao', 'gio ra', 'di muon'], href: '/lich/cham-cong', open: 'Mở Chấm công',
      a: 'Mở Lịch, thẻ Chấm công. Bảng tháng ghép máy chấm công của Trường, điểm danh, lịch cá nhân, việc, đơn nghỉ phép và worklog. Mục Cần rà soát chỉ ra ngày còn thiếu. Chỉ bạn xem được trang này.' },
    { q: 'Điểm danh nơi làm việc thế nào?', keys: ['diem danh', 'lam viec o dau', 'diem danh bu'], href: '/lich/cham-cong', open: 'Mở Chấm công',
      a: 'Ở thẻ Chấm công, chọn hôm nay bạn làm việc ở đâu. Muốn điểm danh bù trong 31 ngày gần đây thì bấm vào ngày đó ở bảng. Điểm danh trên web không thay cho máy chấm công của Trường.' },
    { q: 'Bảng chấm công chưa có giờ vào, giờ ra thì làm gì?', keys: ['chua co gio vao', 'khong co gio vao', 'cap nhat cham cong', 'dong bo cham cong', 'may cham cong'], href: '/lich/cham-cong', open: 'Mở Chấm công',
      a: 'Mở trang Báo cáo chấm công của Trường, đăng nhập, rồi bấm nút Đồng bộ Jira → UEB trên thanh dấu trang. Chưa có nút thì tạo ở Jira của tôi, mục Kết nối Jira.' },
  ] },
  { href: '/hop', icon: 'folder', title: 'Họp', open: 'Mở Họp', points: [
    'Hồ sơ từng cuộc họp: tài liệu trước họp (muộn nhất 24 giờ trước) và biên bản sau họp (muộn nhất 24 giờ sau).',
    'Kéo thả tệp vào ô của buổi họp hoặc gắn link Google Drive.',
    'Bảng tổng hợp: mỗi buổi họp một dòng, lọc theo mảng hoặc đầu mối, xuất Excel.',
  ], qa: [
    { q: 'Gửi tài liệu cho cuộc họp ở đâu?', keys: ['tai lieu hop', 'tai lieu cuoc hop', 'tai lieu truoc hop', 'gui tai lieu hop', 'nop tai lieu hop', 'tai lieu cho cuoc hop'], href: '/hop', open: 'Mở Họp',
      a: 'Mở Họp, tìm buổi họp rồi kéo thả tệp vào ô A. Tài liệu trước họp, hoặc dán link Google Drive. Hạn là 24 giờ trước giờ họp.' },
    { q: 'Nộp biên bản họp thế nào?', keys: ['bien ban hop', 'nop bien ban', 'gui bien ban', 'bien ban cuoc hop'], href: '/hop', open: 'Mở Họp',
      a: 'Mở Họp, tìm buổi họp rồi thả tệp hoặc dán link vào ô B. Biên bản sau họp. Hạn là 24 giờ sau khi họp.' },
    { q: 'Làm sao biết cuộc họp nào còn thiếu tài liệu?', keys: ['thieu tai lieu', 'thieu ho so hop', 'chua nop tai lieu', 'thieu bien ban'], href: '/hop?thieu=1', open: 'Xem mục còn thiếu',
      a: 'Trong Họp bấm Còn thiếu để chỉ hiện buổi họp chưa đủ hồ sơ. Bấm Của tôi để chỉ xem buổi họp liên quan tới bạn.' },
    { q: 'Bảng tổng hợp họp xem ở đâu?', keys: ['bang tong hop', 'tong hop hop', 'xuat excel hop', 'danh sach cuoc hop'], href: '/hop/tong-hop', open: 'Mở Bảng tổng hợp',
      a: 'Mở Họp, thẻ Bảng tổng hợp: mỗi buổi họp một dòng, xem theo tuần hoặc tháng, lọc theo mảng hoặc đầu mối, xuất Excel được.' },
    { q: 'Thêm bên cần gửi tài liệu cho buổi họp thế nào?', keys: ['ben can gui', 'them ben', 'don vi can gui'], href: '/hop', open: 'Mở Họp',
      a: 'Ở buổi họp đó bấm + Thêm bên cần gửi, rồi ghi tên đơn vị hoặc người phải nộp tài liệu.' },
    { q: 'Vì sao tôi không tự tạo được buổi họp ở trang Họp?', keys: ['tao buoi hop', 'them buoi hop'], href: '/hop', open: 'Mở Họp',
      a: 'Các buổi họp ở trang Họp lấy từ lịch Google dùng chung, web chỉ đọc. Muốn tạo cuộc họp cho nhóm của bạn thì bấm Tạo mới, chọn Lịch nhóm.' },
  ] },
  { href: '/tin-nhan', icon: 'chat', title: 'Tin nhắn', open: 'Mở Tin nhắn', points: [
    'Bấm nút tròn ở góc phải dưới (có ở mọi trang) để nhắn cho bất kỳ ai có tài khoản, 1-1 hoặc theo nhóm chat.',
    'Gửi tệp: kéo thả vào hội thoại hoặc bấm Gửi tệp (tối đa 50 MB mỗi tệp).',
    'Lưu vào không gian: bấm nút dưới tệp nhận được, chọn không gian, tệp vào thẳng mục Tài liệu, không phải tải xuống.',
    'Xin tài liệu: chọn sẵn không gian rồi gửi khung cho người kia; họ thả tệp vào là tệp tự lưu đúng chỗ và khung khóa lại.',
    'Chỉ người trong hội thoại đọc được tin và tệp trên web, quản trị cũng không.',
  ], qa: [
    { q: 'Nhắn tin cho đồng nghiệp thế nào?', keys: ['nhan tin', 'tin nhan', 'chat voi', 'chat noi bo', 'nhom chat', 'nhan cho'], href: '/tin-nhan', open: 'Mở Tin nhắn',
      a: 'Bấm nút tròn ở góc phải dưới, chọn Tin mới rồi gõ tên người cần nhắn. Muốn nhắn nhiều người thì tạo nhóm chat. Gửi nhầm thì bấm Thu hồi dưới tin.' },
    { q: 'Gửi tệp cho một người thế nào?', keys: ['gui tep', 'gui file', 'gui tai lieu cho nguoi'], href: '/tin-nhan', open: 'Mở Tin nhắn',
      a: 'Mở hội thoại với người đó, kéo thả tệp vào hoặc bấm Gửi tệp. Mỗi tệp tối đa 50 MB.' },
    { q: 'Lưu tệp nhận trong tin nhắn vào không gian thế nào?', keys: ['luu vao khong gian', 'luu tep', 'luu file'], href: '/tin-nhan', open: 'Mở Tin nhắn',
      a: 'Bấm Lưu vào không gian dưới tệp, chọn không gian. Tệp vào thẳng mục Tài liệu, không phải tải xuống rồi tải lên. Bạn cần quyền Tải tài liệu ở không gian đó.' },
    { q: 'Xin tài liệu từ người khác thế nào?', keys: ['xin tai lieu', 'xin tep', 'xin file', 'khung nhan', 'nhan tai lieu tu'], href: '/tin-nhan', open: 'Mở Tin nhắn',
      a: 'Trong hội thoại bấm Xin tài liệu, ghi bạn cần gì và chọn không gian lưu. Người kia thả tệp vào khung, tệp tự vào Tài liệu của không gian đó rồi khung khóa lại. Họ không cần là thành viên của không gian.' },
  ] },
  { href: '/nhom', icon: 'explore', title: 'Nhóm và Dự án', open: 'Mở Nhóm và Dự án', points: [
    'Mỗi nhóm có các thẻ Việc, Lịch, Tài liệu, Không gian, Thành viên.',
    'Thẻ Việc có sơ đồ theo nhánh ở trên, chi tiết từng đầu việc ở dưới; bấm Tạo cả sơ đồ để nhập nhiều nhánh, nhiều việc cùng lúc.',
    'Tài liệu: tải tệp (tối đa 50 MB) hoặc dán link; có thể đặt một thư mục Drive chung cho nhóm.',
    'Không gian sự kiện, việc chung: chỉ người tham gia thấy việc bên trong.',
    'Trưởng nhóm, Văn thư thêm thành viên bằng email trường.',
  ], qa: [
    { q: 'Làm sao xin vào một nhóm?', keys: ['xin vao nhom', 'xin tham gia', 'tham gia nhom', 'vao nhom', 'gia nhap'], href: '/nhom', open: 'Mở Nhóm và Dự án',
      a: 'Mở nhóm đó trong Nhóm và Dự án, bấm Xin tham gia và ghi lời nhắn nếu cần. Trưởng nhóm hoặc Văn thư duyệt; bạn hủy yêu cầu được khi còn chờ.' },
    { q: 'Làm sao tạo nhóm hoặc dự án mới?', keys: ['tao nhom', 'tao du an', 'lap nhom', 'mo nhom moi', 'nhom moi', 'du an moi'], href: '/nhom#tao-nhom', open: 'Tạo nhóm',
      a: 'Bấm Tạo mới, chọn Nhóm, dự án, sự kiện. Người tạo là Trưởng nhóm. Mục này chỉ hiện khi bạn có quyền tạo nhóm; chưa có thì nhờ quản trị hệ thống.' },
    { q: 'Làm sao thêm người vào nhóm?', keys: ['them nguoi', 'them thanh vien', 'moi thanh vien', 'moi nguoi vao'], href: '/nhom', open: 'Mở Nhóm và Dự án',
      a: 'Mở nhóm, vào thẻ Thành viên, bấm Mời hoặc thêm thành viên, nhập email trường và chọn vai trò. Chỉ Trưởng nhóm và Văn thư làm được.' },
    { q: 'Duyệt người xin vào nhóm ở đâu?', keys: ['duyet thanh vien', 'duyet nguoi', 'yeu cau tham gia', 'nguoi xin vao'], href: '/nhom', open: 'Mở Nhóm và Dự án',
      a: 'Mở nhóm, xem mục Yêu cầu tham gia, bấm Nhận hoặc Từ chối. Trưởng nhóm và Văn thư cũng thấy yêu cầu này trong Thông báo.' },
    { q: 'Trưởng nhóm, Văn thư, Thành viên khác nhau thế nào?', keys: ['truong nhom', 'van thu', 'vai tro', 'quyen trong nhom', 'phan quyen'], href: '/nhom', open: 'Mở Nhóm và Dự án',
      a: 'Trưởng nhóm có đủ mọi quyền, kể cả xóa và bổ nhiệm Trưởng nhóm, Văn thư. Văn thư thêm, sửa, gỡ thành viên thường. Thành viên làm theo quyền được bật: Xem, Tạo, Sửa, Tải tài liệu.' },
    { q: 'Gỡ một người khỏi nhóm thế nào?', keys: ['go khoi nhom', 'xoa thanh vien', 'go thanh vien', 'xoa nguoi', 'roi nhom', 'ra khoi nhom'], href: '/nhom', open: 'Mở Nhóm và Dự án',
      a: 'Trưởng nhóm hoặc Văn thư mở thẻ Thành viên của nhóm và bấm Gỡ khỏi nhóm. Bạn muốn tự rời nhóm thì nhờ Trưởng nhóm gỡ giúp.' },
    { q: 'Tải tài liệu lên nhóm ở đâu?', keys: ['tai lieu nhom', 'tai lieu len nhom', 'chia se tai lieu', 'gui tai lieu cho nhom', 'luu tai lieu', 'drive chung'], href: '/nhom', open: 'Mở Nhóm và Dự án',
      a: 'Mở nhóm, thẻ Tài liệu, chọn tối đa 20 tệp một lần, mỗi tệp tối đa 50 MB, hoặc dán link. Có thể đặt một thư mục Drive chung cho cả nhóm. Bạn cần quyền Tải tài liệu.' },
    { q: 'Không gian sự kiện, việc chung là gì?', keys: ['khong gian', 'viec chung', 'nhieu don vi', 'lien don vi'], href: '/nhom', open: 'Mở Nhóm và Dự án',
      a: 'Là phần nhỏ bên trong nhóm dành cho một sự kiện hoặc một việc nhiều người, nhiều đơn vị cùng làm, có việc, lịch, tài liệu riêng. Chỉ người tham gia thấy việc bên trong. Mở nhóm, thẻ Không gian để tạo.' },
    { q: 'Tạo cả sơ đồ là gì?', keys: ['tao ca so do', 'so do', 'nhap nhieu viec', 'tao nhieu viec', 'nhieu viec cung luc'], href: '/tao-so-do', open: 'Mở Tạo sơ đồ công việc',
      a: 'Bấm Tạo mới, chọn Sơ đồ công việc, rồi chọn không gian và loại công việc (lập dự trù, kiến tập, thanh toán đề cương…) để có sẵn các bước, hoặc tự nhập nhiều nhánh, nhiều việc một lượt. Trong thẻ Việc của nhóm cũng có nút Tạo cả sơ đồ. Bạn cần quyền Tạo của nhóm.' },
    { q: 'Chuyển việc sang nhánh khác trong sơ đồ thế nào?', keys: ['keo tha viec', 'chuyen nhanh', 'sang nhanh khac', 'doi nhanh', 'xep nhanh', 'thu tu viec'], href: '/nhom', open: 'Mở Nhóm và Dự án',
      a: 'Mở nhóm, thẻ Việc, kéo thẻ việc trong sơ đồ rồi thả vào nhánh khác; thả cạnh một việc để xếp trước hoặc sau việc đó. Mọi thông tin của việc giữ nguyên. Không kéo được thì bấm tên việc, chọn nhánh và bước rồi bấm Lưu. Bạn cần quyền Sửa của nhóm, và chỉ chuyển được giữa các nhánh cùng một sơ đồ.' },
    { q: 'Lưu trữ hoặc xóa nhóm thế nào?', keys: ['luu tru nhom', 'xoa nhom', 'dong nhom', 'khoi phuc nhom', 'xoa khong gian', 'xoa du an'], href: '/nhom', open: 'Mở Nhóm và Dự án',
      a: 'Nên chọn Lưu trữ nhóm: nhóm ẩn đi, dữ liệu còn nguyên và khôi phục được. Xóa không gian là mất hẳn mọi việc, lịch, thành viên bên trong và cần Trưởng nhóm duyệt.' },
    { q: 'Xem thông tin liên hệ của một đồng nghiệp ở đâu?', keys: ['thong tin lien he', 'lien he voi', 'lien he ai', 'so dien thoai', 'email cua', 'tim nguoi', 'tim dong nghiep'], href: '/hanh-chinh?xem=danh-ba', open: 'Mở Danh bạ',
      a: 'Mở Hành chính, thẻ Danh bạ để tra cán bộ của Trường, hoặc gõ tên vào ô Tìm kiếm ở đầu trang. Trong mỗi nhóm cũng ghi Trưởng nhóm và đầu mối liên hệ.' },
  ] },
  { href: '/soan-thao', icon: 'pen', title: 'Soạn thảo', open: 'Mở Soạn thảo', points: [
    'Rà soát thể thức văn bản hành chính theo Nghị định 30/2020/NĐ-CP.',
    'Template: điền các ô, tải file Word đã trình bày sẵn (đề nghị thanh toán, hợp đồng, cử đi công tác…).',
    'Chuyển Word, ảnh sang PDF; ghi chú và ghi âm cuộc họp nằm trên máy của bạn.',
  ], qa: [
    { q: 'Kiểm tra thể thức văn bản thế nào?', keys: ['the thuc', 'ra soat van ban', 'kiem tra van ban', 'nghi dinh 30', 'loi van ban'], href: '/soan-thao', open: 'Mở Soạn thảo',
      a: 'Mở Soạn thảo và thả file Word (.docx) vào ô rà soát. Web liệt kê lỗi thể thức theo Nghị định 30/2020/NĐ-CP và tạo bản đã chỉnh để tải về. File chỉ xử lý trên trình duyệt của bạn.' },
    { q: 'Có mẫu văn bản điền sẵn không?', keys: ['mau van ban', 'template', 'mau word', 'mau co san', 'dien mau', 'soan van ban', 'soan cong van', 'soan to trinh', 'soan quyet dinh', 'lay mau'], href: '/soan-thao/template', open: 'Mở Template',
      a: 'Có. Mở Soạn thảo, thẻ Template: văn bản hành chính, phiếu trình, báo cáo công việc, cử đi công tác, đề nghị thanh toán, tạm ứng, hợp đồng, dự toán, đề cương học phần, lý lịch khoa học… Điền các ô rồi tải file Word.' },
    { q: 'Chuyển Word hoặc ảnh sang PDF ở đâu?', keys: ['sang pdf', 'gop pdf', 'chuyen pdf', 'anh sang pdf', 'word sang pdf', 'file pdf', 'heic'], href: '/soan-thao', open: 'Mở Soạn thảo',
      a: 'Mở Soạn thảo, phần chuyển PDF: chọn nhiều ảnh hoặc file PDF rồi gộp thành một file, hoặc chuyển file Word sang PDF.' },
    { q: 'Làm slide theo mẫu của Trường thế nào?', keys: ['lam slide', 'tao slide', 'mau slide', 'powerpoint', 'trinh chieu', 'bai thuyet trinh'], href: '/soan-thao/template?loai=slide', open: 'Mở Slide',
      a: 'Mở Soạn thảo, thẻ Template, chọn Slide. Điền trang bìa, gõ hoặc dán dàn ý, xem trước rồi tải file PowerPoint. Mọi chữ, khung đều sửa tiếp được.' },
    { q: 'Ghi chú nhanh hoặc ghi âm cuộc họp ở đâu?', keys: ['ghi chu', 'ghi am', 'thu am', 'note'], href: '/soan-thao/ghi-chu', open: 'Mở Công cụ ghi chú',
      a: 'Mở Soạn thảo, thẻ Công cụ ghi chú. Ghi chú và bản ghi âm chỉ nằm trên trình duyệt của máy này, đổi máy hoặc xóa dữ liệu duyệt web là mất, nên tải về những gì cần giữ.' },
    { q: 'Chuyển ghi âm thành văn bản được không?', keys: ['ghi am thanh', 'ghi am sang', 'thanh van ban', 'boc bang', 'go bang', 'chuyen giong noi', 'ghi am thanh van ban'], href: '/soan-thao/ghi-chu', open: 'Mở Công cụ ghi chú',
      a: 'Được, ở thẻ Công cụ ghi chú, với tiếng Việt, tiếng Anh hoặc xen kẽ. Việc nhận dạng chạy ngay trên máy của bạn; lần đầu cần tải bộ nhận dạng. Hãy đọc soát tên riêng và số liệu trước khi dùng.' },
  ] },
  { href: '/nghien-cuu', icon: 'research', title: 'Công cụ nghiên cứu', open: 'Mở Công cụ nghiên cứu', points: [
    'Thêm bài báo, sách, đề tài, luận án: web tạo sẵn khung các mục cần viết kèm hướng dẫn.',
    'Viết từng mục, đổi trạng thái, đặt hạn. Tra tạp chí, hội thảo ở thẻ Nơi nhận bài.',
    'Chỉ bạn xem được công trình của mình, quản trị cũng không xem được.',
  ], qa: [
    { q: 'Thêm bài báo hoặc đề tài của tôi thế nào?', keys: ['them cong trinh', 'them bai bao', 'viet bai bao', 'them de tai', 'cong trinh cua toi', 'bai bao cua toi', 'luan an'], href: '/nghien-cuu', open: 'Mở Công cụ nghiên cứu',
      a: 'Mở Công cụ nghiên cứu, bấm Thêm công trình và chọn loại. Web tạo sẵn khung các mục cần viết kèm hướng dẫn; bạn viết từng mục, đổi trạng thái và đặt hạn. Chỉ bạn xem được.' },
    { q: 'Tìm tạp chí, hội thảo để gửi bài ở đâu?', keys: ['noi nhan bai', 'tap chi', 'hoi thao nao', 'gui bai', 'dang bai o dau', 'nop bai bao'], href: '/nghien-cuu/noi-nhan-bai', open: 'Mở Nơi nhận bài',
      a: 'Mở Công cụ nghiên cứu, thẻ Nơi nhận bài: danh mục chung các tạp chí và hội thảo. Kiểm tra lại trên trang của tạp chí trước khi nộp.' },
  ] },
  { href: '/hanh-chinh', icon: 'steps', title: 'Hành chính', open: 'Mở Hành chính', points: [
    'Quy trình thủ tục hành chính, tài chính, nhân sự: làm gì, ai làm, hạn bao lâu, dùng biểu mẫu nào.',
    'Quy trình vẽ thành lưu đồ: bấm vào từng ô để mở chi tiết bước, hồ sơ cần có và biểu mẫu.',
    'Văn bản, biểu mẫu, liên hệ và các điều cần nhớ.',
    'Danh bạ cán bộ của Trường.',
  ], qa: [
    { q: 'Xem quy trình, thủ tục ở đâu?', keys: ['quy trinh o dau', 'thu tuc o dau', 'co nhung thu tuc', 'co nhung quy trinh', 'danh sach thu tuc', 'danh sach quy trinh'], href: '/hanh-chinh', open: 'Mở Hành chính',
      a: 'Mở Hành chính, chọn thủ tục cần làm. Mỗi thủ tục là một lưu đồ, bấm từng ô để xem ai làm, hạn, hồ sơ và biểu mẫu. Cũng có thể hỏi thẳng trợ lý, ví dụ “thủ tục nghỉ phép”.' },
    { q: 'Tìm văn bản, biểu mẫu của Trường ở đâu?', keys: ['van ban o dau', 'bieu mau o dau', 'tim van ban', 'tim bieu mau', 'thu vien van ban', 'tai bieu mau'], href: '/hanh-chinh?xem=thu-vien', open: 'Mở thư viện văn bản',
      a: 'Mở Hành chính, thẻ Văn bản, biểu mẫu, liên hệ. Biết số văn bản thì hỏi thẳng trợ lý số đó.' },
    { q: 'Danh bạ cán bộ ở đâu?', keys: ['danh ba', 'danh sach can bo'], href: '/hanh-chinh?xem=danh-ba', open: 'Mở Danh bạ',
      a: 'Mở Hành chính, thẻ Danh bạ. Danh bạ chỉ dùng cho công việc trong Trường, không gửi ra ngoài.' },
  ] },
];

export const PERSONAL: Guide[] = [
  { href: '/jira', icon: 'tasks', title: 'Jira của tôi', open: 'Mở Jira của tôi', points: [
    'Việc cần làm, worklog, sản phẩm đã nộp và báo cáo Excel lấy từ Jira của Trường.',
    'Báo cáo ngày: giờ đã log theo từng mã, phần còn thiếu so với 8 giờ, bản nháp báo cáo và mã có khả năng không đạt.',
    'Cảnh báo mã thiếu comment hoặc thiếu file sản phẩm, mã chưa chuyển người nhận.',
    'Số liệu chỉ đổi sau khi bạn đồng bộ lại; bấm Cập nhật dữ liệu để xem cách làm.',
  ], qa: [
    { q: 'Jira là gì, khác gì mục Việc trên web này?', keys: ['jira la gi', 'jira khac gi', 'jira dung de', 'ma jira la gi'], href: '/jira', open: 'Mở Jira của tôi',
      a: 'Jira là hệ thống ghi nhận công việc của Trường, mỗi việc có một mã. Web này chỉ đọc dữ liệu Jira của bạn để theo dõi. Mục Việc là việc tạo ngay trên web, không tự sang Jira.' },
    { q: 'Lấy dữ liệu Jira về web lần đầu thế nào?', keys: ['ket noi jira', 'lan dau jira', 'tao nut', 'nut dong bo', 'cai jira', 'thanh dau trang'], href: '/jira?muc=ket-noi', open: 'Mở Kết nối Jira',
      a: 'Làm một lần trên mỗi máy: hiện thanh dấu trang (Ctrl+Shift+B, máy Mac ⌘+Shift+B), mở Jira của tôi, mục Kết nối Jira, bấm Tạo nút, rồi kéo nút đỏ Đồng bộ Jira → UEB lên thanh dấu trang. Nút có mã riêng của bạn, không gửi cho ai.' },
    { q: 'Cập nhật dữ liệu Jira thế nào?', keys: ['cap nhat jira', 'dong bo jira', 'cap nhat du lieu', 'jira chua cap nhat', 'jira cu', 'lam moi jira', 'so lieu cu'], href: '/jira?muc=ket-noi', open: 'Mở Kết nối Jira',
      a: 'Mở Jira của Trường và đăng nhập (trong mạng Trường hoặc VPN), bấm nút Đồng bộ Jira → UEB trên thanh dấu trang, đợi ô báo Đã cập nhật rồi tải lại trang này. Để tab Jira mở thì số liệu tự mới lại mỗi 30 phút.' },
    { q: 'Bấm nút đồng bộ Jira không được thì làm gì?', keys: ['dong bo khong duoc', 'dong bo loi', 'loi dong bo', 'thieu ma dong bo', 'loi 401', 'khong keo duoc nut', 'nut khong chay', 'dong bo jira khong', 'dong bo jira bi loi'], href: '/jira?muc=ket-noi', open: 'Mở Kết nối Jira',
      a: 'Phải bấm nút khi đang ở trang Jira của Trường và đã đăng nhập. Báo thiếu mã hoặc lỗi 401 thì bấm Tạo lại nút và kéo nút mới lên. Không kéo được thì bấm Chép mã nút, tạo một dấu trang và dán vào ô địa chỉ. Đổi máy thì làm lại bước lần đầu.' },
    { q: 'Cảnh báo trên trang Jira của tôi không mất dù đã xử lý trên Jira?', keys: ['canh bao jira', 'canh bao khong mat', 'jira van bao'], href: '/jira?muc=ket-noi', open: 'Mở Kết nối Jira',
      a: 'Trang này dùng dữ liệu của lần đồng bộ gần nhất. Mở Jira của Trường, bấm nút Đồng bộ Jira → UEB để lấy trạng thái mới.' },
    { q: 'Báo cáo ngày và số giờ đã log xem ở đâu?', keys: ['bao cao ngay', 'gio da log', 'log work', 'worklog', 'so gio log', 'thieu gio'], href: '/jira', open: 'Mở Jira của tôi',
      a: 'Mở Jira của tôi, thẻ Báo cáo ngày: giờ đã log theo từng mã, phần còn thiếu so với 8 giờ và bản nháp báo cáo. Việc log giờ vẫn làm trên Jira của Trường.' },
    { q: 'Tải báo cáo Excel từ Jira thế nào?', keys: ['bao cao excel', 'excel jira', 'xuat jira', 'bao cao jira'], href: '/jira', open: 'Mở Jira của tôi',
      a: 'Mở Jira của tôi, thẻ Báo cáo Excel, chọn khoảng thời gian rồi tải về.' },
    { q: 'Cây công việc Jira là gì?', keys: ['cay cong viec', 'ma cha', 'ma con'], href: '/jira/cay', open: 'Mở Cây công việc',
      a: 'Cây công việc xếp các mã Jira của bạn theo quan hệ cha con, để thấy một mã lớn gồm những mã nhỏ nào.' },
    { q: 'Người khác có xem được Jira của tôi không?', keys: ['xem duoc jira', 'chia se jira', 'jira rieng tu', 'xem jira cua toi'], href: '/jira', open: 'Mở Jira của tôi',
      a: 'Không, kể cả quản trị, trừ khi bạn tự bật chia sẻ cho Trưởng nhóm, Văn thư hoặc thành viên các nhóm mình tham gia. Người được chia sẻ không thấy comment.' },
  ] },
  { href: '/core', icon: 'folder', title: 'Thông tin CORE', open: 'Mở Thông tin CORE', points: [
    'Các học phần CORE bạn đã đăng ký và tiêu chuẩn TC1–TC4 của từng học phần.',
    'Gắn tài liệu học phần (đề cương, slide, giáo trình), chỉ bạn xem được.',
    'Xếp lịch nháp theo kỳ để kiểm tra trùng giờ trước khi chốt.',
  ], qa: [
    { q: 'CORE là gì?', keys: ['core la gi', 'core dung de', 'hoc phan core la gi'], href: '/core', open: 'Mở Thông tin CORE',
      a: 'CORE là hệ thống của Trường để giảng viên đăng ký học phần sẽ giảng dạy và nộp minh chứng. Trang Thông tin CORE ở đây chỉ đọc lại đăng ký của bạn để theo dõi tiêu chuẩn và hạn.' },
    { q: 'Cập nhật dữ liệu CORE thế nào?', keys: ['cap nhat core', 'dong bo core', 'core chua cap nhat', 'du lieu core'], href: '/core', open: 'Mở Thông tin CORE',
      a: 'Mở trang CORE, đăng nhập bằng email trường, rồi bấm nút Đồng bộ Jira → UEB (cùng nút dùng cho Jira). Email đăng nhập CORE phải trùng email tài khoản web. Web chỉ đọc; đăng ký hay sửa vẫn làm trên trang CORE.' },
    { q: 'TC1, TC2, TC3, TC4 của học phần CORE là gì?', keys: ['tc1', 'tc2', 'tc3', 'tc4', 'tieu chuan core', 'day doc lap'], href: '/core', open: 'Mở Thông tin CORE',
      a: 'Là các tiêu chuẩn để được dạy độc lập một học phần CORE. Trang Thông tin CORE có bảng giải thích từng tiêu chuẩn, minh chứng cần có và trạng thái của từng đăng ký: Đã hoàn thành, còn hạn, Quá hạn hoặc Chưa có.' },
    { q: 'Gắn đề cương, slide cho học phần ở đâu?', keys: ['tai lieu hoc phan', 'gan de cuong', 'de cuong hoc phan core', 'slide hoc phan'], href: '/core', open: 'Mở Thông tin CORE',
      a: 'Ở bảng Thông tin CORE, cột Tài liệu học phần, bấm ＋ Đính kèm để dán link Google Drive hoặc tải tệp. Tài liệu gắn theo mã học phần và chỉ bạn xem được.' },
    { q: 'Xếp thời khóa biểu nháp thế nào?', keys: ['thoi khoa bieu', 'xep lich nhap', 'xep lich day', 'trung gio', 'trung lich', 'tkb'], href: '/core/tkb', open: 'Mở Xếp lịch nháp',
      a: 'Mở Thông tin CORE, chọn Xếp lịch nháp theo kỳ, thử các lớp muốn dạy. Web báo khi hai lớp trùng giờ. Đây là bản nháp, chưa phải đăng ký chính thức.' },
  ] },
  { href: '/chi-so', icon: 'folder', title: 'Bộ chỉ số giảng viên', open: 'Mở Bộ chỉ số giảng viên', points: [
    'Tự theo dõi điểm tuần: báo cáo ngày, giờ log, mã đúng hạn, chấm công web tự tính; phần còn lại bạn nhập khi có người xác nhận.',
    'Phân nhóm mã Jira theo chỉ số và theo dõi điều kiện, năng lực trên lộ trình lên giảng viên. Chỉ bạn xem được.',
  ], qa: [
    { q: 'Xem điểm tuần của tôi ở đâu?', keys: ['diem tuan', 'diem cua toi', 'chi so cua toi', 'kpi', 'lo trinh giang vien', 'len giang vien'], href: '/chi-so', open: 'Mở Bộ chỉ số giảng viên',
      a: 'Mở Bộ chỉ số giảng viên: thẻ Điểm theo tuần và thẻ Lộ trình lên giảng viên. Đây là phần tự theo dõi, chỉ bạn xem được, không phải kết quả đánh giá chính thức.' },
  ] },
  { href: '/nckh', icon: 'explore', title: 'Cổng NCKH', open: 'Mở Cổng NCKH', points: [
    'Dữ liệu nghiên cứu khoa học dùng chung, xem theo đơn vị.',
  ], qa: [
    { q: 'Cập nhật dữ liệu Cổng NCKH thế nào?', keys: ['cap nhat nckh', 'dong bo nckh', 'du lieu nckh'], href: '/nckh', open: 'Mở Cổng NCKH',
      a: 'Mở Cổng NCKH của Trường, đăng nhập, bấm nút Đồng bộ Jira → UEB, chờ đọc xong rồi bấm Gửi về web UEB. Ai bấm cũng cập nhật cho cả website.' },
  ] },
  { href: '/thong-bao', icon: 'bell', title: 'Thông báo', open: 'Mở Thông báo', points: [
    'Việc được giao, việc đổi trạng thái, việc đến hạn và các lời nhắc.',
    'Số trên chuông gồm thông báo chưa đọc và việc cần xử lý.',
  ], qa: [
    { q: 'Xem và dọn thông báo thế nào?', keys: ['xem thong bao', 'doc thong bao', 'danh dau da doc', 'xoa thong bao', 'don thong bao', 'so tren chuong', 'cai chuong'], href: '/thong-bao', open: 'Mở Thông báo',
      a: 'Bấm chuông ở góc trên. Mục Cần xử lý ngay ở trên cùng, bấm Gỡ khi đã xong. Dùng Đánh dấu đã đọc hết và Xóa thông báo đã đọc để dọn danh sách.' },
    { q: 'Khi nào tôi nhận được thông báo?', keys: ['nhan duoc thong bao', 'khi nao co thong bao', 'thong bao khi nao', 'bao cho toi khi'], href: '/thong-bao', open: 'Mở Thông báo',
      a: 'Khi bạn được giao việc, việc đổi trạng thái hoặc sắp đến hạn, nhóm có lịch mới, có người đặt lịch gặp bạn, hoặc có người xin vào nhóm bạn quản lý.' },
  ] },
  { href: '/tim', icon: 'search', title: 'Tìm kiếm', open: 'Mở Tìm kiếm', points: [
    'Gõ ít nhất 2 ký tự vào ô tìm ở đầu trang: tên cuộc họp, mã Jira, tài liệu, nhóm, việc hoặc tên người.',
  ], qa: [
    { q: 'Tìm một việc, tài liệu hoặc cuộc họp cũ thế nào?', keys: ['tim tai lieu', 'tim viec', 'tim cuoc hop', 'tim file', 'tim tep', 'tim lai'], href: '/tim', open: 'Mở Tìm kiếm',
      a: 'Gõ từ khóa vào ô Tìm kiếm ở đầu trang, có dấu hay không dấu đều được, rồi lọc theo mảng hoặc thời gian. Kết quả chỉ gồm những gì bạn được phép xem.' },
  ] },
  { href: '/moi', icon: 'plus', title: 'Mời đồng nghiệp', open: 'Mở Mời đồng nghiệp', points: [
    'Chỉ mời được email @vnu.edu.vn. Lời mời có hạn 30 ngày.',
    'Người được mời vào trang web, nhập email trường để nhận thư đăng nhập.',
  ], qa: [
    { q: 'Mời đồng nghiệp chưa có tài khoản thế nào?', keys: ['gui loi moi', 'loi moi', 'moi nguoi moi', 'moi thay co', 'moi nguoi khac', 'gmail', 'email ngoai'], href: '/moi', open: 'Mở Mời đồng nghiệp',
      a: 'Mở Mời đồng nghiệp trong menu Tạo mới, nhập email @vnu.edu.vn và chọn nhóm nếu muốn. Lời mời có hạn 30 ngày và hủy được. Email ngoài @vnu.edu.vn không vào được web.' },
  ] },
  { href: '/tai-khoan', icon: 'help', title: 'Hồ sơ cá nhân', open: 'Mở Hồ sơ cá nhân', points: [
    'Họ tên, đơn vị, chức vụ, điện thoại, phòng làm việc, giới thiệu và ảnh cá nhân.',
    'Trang cá nhân, file hồ sơ (CV) và thông tin nối với Common Workspace.',
  ], qa: [
    { q: 'Đổi tên, ảnh hoặc số điện thoại của tôi ở đâu?', keys: ['doi ten', 'doi anh', 'anh dai dien', 'anh ca nhan', 'sua ho so', 'doi email', 'doi chuc vu', 'doi don vi', 'doi so dien thoai', 'cap nhat ho so'], href: '/tai-khoan', open: 'Mở Hồ sơ cá nhân',
      a: 'Bấm ảnh đại diện ở góc trên, chọn Hồ sơ cá nhân rồi sửa họ tên, đơn vị, chức vụ, điện thoại, phòng làm việc, giới thiệu và ảnh. Email đăng nhập không đổi được.' },
    { q: 'Thêm CV hoặc trang cá nhân vào hồ sơ thế nào?', keys: ['them cv', 'file cv', 'trang ca nhan', 'google scholar', 'linkedin', 'orcid'], href: '/tai-khoan', open: 'Mở Hồ sơ cá nhân',
      a: 'Trong Hồ sơ cá nhân, thêm đường dẫn ở mục Trang cá nhân và thêm tệp hoặc link ở mục File hồ sơ (CV…).' },
    { q: 'Ai xem được hồ sơ của tôi, ẩn số điện thoại thế nào?', keys: ['ai xem duoc ho so', 'an so dien thoai', 'an thong tin', 'chi minh toi thay', 'dong nghiep xem duoc'], href: '/tai-khoan', open: 'Mở Hồ sơ cá nhân',
      a: 'Trong Hồ sơ cá nhân, chọn “Đồng nghiệp xem được” hoặc “Chỉ mình tôi thấy” cho điện thoại, phòng làm việc, giới thiệu, trang cá nhân, file hồ sơ và hồ sơ nghề nghiệp. Chọn xong là lưu ngay. Họ tên, ảnh, email, chức vụ, đơn vị luôn hiện. Bấm Xem như người khác thấy để kiểm tra.' },
    { q: 'Thêm kinh nghiệm, học vấn, chứng chỉ vào hồ sơ thế nào?', keys: ['ho so nghe nghiep', 'them kinh nghiem', 'them hoc van', 'them chung chi', 'ky nang'], href: '/tai-khoan', open: 'Mở Hồ sơ cá nhân',
      a: 'Trong Hồ sơ cá nhân, ở phần Hồ sơ nghề nghiệp, bấm Thêm kinh nghiệm, Thêm học vấn hoặc nút tương ứng, điền rồi bấm Lưu.' },
    { q: 'Common Workspace liên quan gì tới web này?', keys: ['common workspace'], href: '/tai-khoan', open: 'Mở Hồ sơ cá nhân',
      a: 'Common Workspace là web khác, không bắt buộc. Nếu bạn dùng cả hai thì hồ sơ cơ bản tự khớp hai chiều; hồ sơ khoa học và nghề nghiệp lưu chính ở Common Workspace.' },
    { q: 'Ẩn bớt mục trong menu ảnh đại diện được không?', keys: ['an bot muc', 'an hien muc', 'an muc trong', 'an menu', 'menu bi thieu'], href: '/tai-khoan', open: 'Mở Hồ sơ cá nhân',
      a: 'Được. Bấm ảnh đại diện, chọn Ẩn / hiện mục… rồi bỏ những mục bạn không dùng. Muốn hiện lại thì cũng vào đó.' },
  ] },
];

export const GENERAL: Topic[] = [
  { title: 'Quyền xem và riêng tư', qa: [
    { q: 'Ai xem được việc và tài liệu của tôi?', keys: ['ai xem duoc', 'ai thay', 'rieng tu', 'bao mat', 'quyen xem', 'nguoi khac co thay', 'nguoi khac xem', 'sep co thay'], href: '/huong-dan', open: 'Mở Hướng dẫn sử dụng',
      a: 'Mỗi tài khoản chỉ thấy chi tiết của nhóm mình tham gia. Việc trong mục Cá nhân, trang Jira của tôi, Thông tin CORE và Chấm công chỉ bạn xem được. Trong một không gian sự kiện, chỉ người tham gia (và lãnh đạo, quản trị) thấy việc bên trong.' },
    { q: 'Vì sao tôi không mở được một nhóm hoặc tài liệu?', keys: ['khong mo duoc', 'khong xem duoc', 'khong co quyen', 'khong truy cap', 'bi chan'], href: '/nhom', open: 'Mở Nhóm và Dự án',
      a: 'Bạn chưa phải thành viên của nhóm đó hoặc chưa được bật quyền. Mở nhóm và bấm Xin tham gia, hoặc nhờ Trưởng nhóm, Văn thư bật quyền ở thẻ Thành viên.' },
    { q: 'Trang Quản trị danh mục dành cho ai?', keys: ['quan tri danh muc', 'trang quan tri', 'ai la quan tri', 'admin', 'khoa tai khoan', 'nhat ky hoat dong'], href: '/quan-tri', open: 'Mở Quản trị',
      a: 'Dành cho quản trị hệ thống, lãnh đạo và người có quyền tạo nhóm; mỗi người chỉ thấy mục mình có quyền. Người khác không thấy mục này trong menu.' },
  ] },
  { title: 'Khi gặp trục trặc', qa: [
    { q: 'Tôi gặp lỗi hoặc muốn đề xuất tính năng?', keys: ['bao loi', 'bao cao loi', 'gap loi', 'bi loi', 'de xuat tinh nang', 'muon de xuat', 'gop y', 'hong roi', 'can ho tro', 'ai ho tro', 'hoi ai'], href: '/bao-loi', open: 'Mở Báo cáo lỗi / Đề xuất',
      a: 'Bấm Báo cáo lỗi / Đề xuất ở cuối thanh bên hoặc trong menu Tài khoản, ghi bạn đang làm gì và thấy gì. Quản trị hệ thống nhận thông báo và phản hồi ngay ở trang đó.' },
    { q: 'Tệp nặng quá không tải lên được?', keys: ['khong tai len duoc', 'tep nang', 'file nang', 'dung luong', 'upload', 'file lon', 'tep lon', 'may mb', 'tai anh len', 'toi da bao nhieu', 'bao nhieu mb'], href: '/huong-dan', open: 'Mở Hướng dẫn sử dụng',
      a: 'Sản phẩm của việc nhận tệp tối đa 25 MB, tài liệu của nhóm tối đa 50 MB. Tệp lớn hơn hãy để trên Google Drive rồi dán link.' },
    { q: 'Lỡ xóa nhầm thì lấy lại được không?', keys: ['xoa nham', 'lay lai', 'khoi phuc', 'hoan tac', 'lo xoa'], href: '/bao-loi', open: 'Báo quản trị',
      a: 'Bạn không tự hoàn tác được, nhưng quản trị hệ thống có trang khôi phục nhóm, việc, lịch, tài liệu đã xóa. Gửi Báo cáo lỗi / Đề xuất, ghi rõ tên mục và lúc xóa.' },
    { q: 'Web báo hệ thống đang đông thì làm gì?', keys: ['dang dong nguoi', 'he thong dong', 'qua tai', 'dong nguoi', 'khong vao duoc', 'web cham'], href: '/huong-dan', open: 'Mở Hướng dẫn sử dụng',
      a: 'Web giới hạn số người dùng cùng lúc. Đợi ít phút rồi bấm Thử lại; có người rời đi là có chỗ.' },
    { q: 'Số liệu trên trang có vẻ cũ thì làm gì?', keys: ['so lieu sai', 'du lieu cu', 'chua thay moi', 'chua cap nhat', 'khong cap nhat'], href: '/huong-dan', open: 'Mở Hướng dẫn sử dụng',
      a: 'Tải lại trang trước. Số liệu Jira, CORE, máy chấm công và Cổng NCKH chỉ mới lại khi bạn bấm nút Đồng bộ Jira → UEB trên thanh dấu trang ở đúng trang nguồn.' },
  ] },
];

/** Trang không cần hướng dẫn riêng: trang kỹ thuật, trang con của quản trị, hoặc chỉ chuyển hướng. */
export const NO_GUIDE = ['/nckh/nhan', '/soan-thao/cong-cu', '/soan-thao/pdf', '/soan-thao/slide', '/quan-tri/bao-ve', '/quan-tri/lich-google', '/quan-tri/mang-cong-tac', '/quan-tri/nguoi-dung', '/quan-tri/nhat-ky'];

/** Mọi chủ đề theo thứ tự cho người mới. Câu đầu của mỗi mục được tạo từ thẻ của mục đó. */
export type TopicFull = { title: string; qa: (Qa & { points?: string[] })[] };
export const TOPICS: TopicFull[] = [
  NEWCOMER,
  ...[...MAIN, ...PERSONAL].map((g) => ({
    title: g.title,
    qa: [{ q: `Mục ${g.title} dùng để làm gì?`, a: '', points: g.points, href: g.href, open: g.open }, ...g.qa],
  })),
  ...GENERAL,
];
