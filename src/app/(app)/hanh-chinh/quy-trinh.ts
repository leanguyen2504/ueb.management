// Nội dung thẻ Hành chính: quy trình các thủ tục hành chính và quy định đi kèm.
//
// Cách bổ sung:
// - Thêm bước: thêm một phần tử vào `steps` của quy trình (title, who, when, detail).
// - Thêm biểu mẫu: thêm vào `forms` của bước (hoặc của cả quy trình). `href` bắt đầu bằng
//   "/" là trang trong web (ví dụ Template), còn lại là đường dẫn ngoài (Google Drive…).
// - Thêm thủ tục mới: thêm một phần tử vào PROCEDURES, `key` viết không dấu, nối bằng "-".
// - Văn bản căn cứ: thêm vào SOURCES rồi gọi theo `key` trong `sources` của quy trình.

export type FormRef = { label: string; href: string; note?: string };

export type Step = {
  title: string;
  who?: string; // Ai làm
  when?: string; // Thời hạn
  detail?: string[];
  forms?: FormRef[];
  phase?: string; // Giai đoạn (hiện tiêu đề khi đổi giai đoạn)
  only?: string; // Chỉ áp dụng khi… (không có = bước bắt buộc)
  docs?: string[]; // Hồ sơ, biểu mẫu cần chuẩn bị
  next?: string; // Điều kiện chuyển sang bước tiếp theo
};

export type Procedure = {
  key: string;
  title: string;
  group: string;
  summary: string;
  deadline?: string; // Thời hạn chính, hiện trên thẻ chọn
  steps: Step[];
  rules?: string[]; // Lưu ý, quy định
  forms?: FormRef[]; // Biểu mẫu dùng chung cho cả quy trình
  sources?: string[]; // key trong SOURCES
  srcList?: Source[]; // Văn bản căn cứ ghi kèm (quy trình lấy từ CSDL)
  draft?: boolean; // Đang bổ sung
  samples?: { title: string; note?: string; items: FormRef[] }[]; // Bộ hồ sơ mẫu đã làm thật
  widget?: 'contract'; // Hiện bảng tra hồ sơ hợp đồng theo mốc giá trị
  phased?: boolean; // Hiện nhãn Bắt buộc / Khi phát sinh cho từng bước
};

export type Source = { key: string; so: string; title: string; date: string; href?: string };

export const SOURCES: Source[] = [
  { key: '4783', so: '4783/ĐHKT-TT&PC', date: '20/12/2024', title: 'Tuân thủ công tác lập dự trù, tạm ứng và thanh quyết toán', href: 'https://drive.google.com/file/d/1251XiHvSkk0hN-a88RFqeryHPki9Q4jP/view' },
  { key: '1140', so: '1140/ĐHKT-TT&PC', date: '21/4/2025', title: 'Tuân thủ lập mã (Jira) dự trù, tạm ứng và thanh quyết toán', href: 'https://drive.google.com/file/d/1eV4v0F-5Zg_SGAP-k_MyVhvUXX2gUO9Q/view' },
  { key: '922', so: '922/HD-ĐHKT', date: '01/4/2025', title: 'Lập dự trù kinh phí theo danh mục dịch vụ và khoản mục thu chi (BM01, PL01, PL02)', href: 'https://drive.google.com/file/d/1iS9zDVqTmRb8NS0fBjRXvmPnyC5iEQEn/view' },
  { key: '3803', so: '3803/HD-ĐHKT', date: '13/10/2025', title: 'Lập, phê duyệt dự trù kinh phí và thanh quyết toán trên phần mềm', href: 'https://drive.google.com/file/d/17Ru1nuJv3MI-D8CCvnDzOSxCr0iC_XGX/view' },
  { key: '521-hpt', so: '521/QĐ-ĐHKT', date: '13/02/2026', title: 'Danh mục nội dung, tiêu chí ghi nhận điểm hệ số đóng góp cho sự phát triển (Hpt) năm 2026', href: 'https://drive.google.com/file/d/1brIP1QVGtlFIhdnp0A6Vi_VxiwwIOqQI/view' },
  { key: '2613-hpt', so: '2613/QĐ-ĐHKT', date: '23/7/2026', title: 'Điều chỉnh, bổ sung Danh mục ghi nhận đóng góp (Hpt) năm 2026', href: 'https://drive.google.com/file/d/1vy7g4y1r3p0CDtPJ6DOXu_FVoHSnEJik/view' },
  { key: 'khtc-1712', so: 'Hướng dẫn Phòng KH-TC', date: '17/12/2026', title: 'Hồ sơ đi công tác, thuê xe và thanh toán, quyết toán hoạt động (kiến tập USI 18/12/2026)' },
  { key: 'khtc-hop-dong', so: 'Hướng dẫn Phòng KH-TC', date: '17/12/2026', title: 'Bộ hồ sơ hợp đồng và thanh toán (dưới 100 triệu đồng)', href: '/hanh-chinh/Huong_dan_ho_so_hop_dong_thanh_toan_KHTC.pdf' },
  { key: '4302', so: '4302/QĐ-ĐHKT', date: '05/11/2026', title: 'Mua sắm, thuê, bảo dưỡng, sửa chữa, cải tạo, nâng cấp tài sản công qua Phòng HCTH' },
  { key: 'quy-trinh-ho-so', so: 'Ghi chú nội bộ', date: '', title: 'Quy trình trình hồ sơ (4 bước)', href: 'https://drive.google.com/file/d/12LcYfJBuKyTGeei8opL-GRDubq2seXoz/view' },
];

// Đường dẫn phần mềm dự trù kinh phí của Trường (địa chỉ cũ http://112.137.137.119 trong HD 3803 không còn mở được, kiểm tra 22/12/2026).
export const PHAN_MEM_DU_TRU = 'https://dutru.ueb.edu.vn/default.aspx';

// Thứ tự duyệt theo thông báo của Phòng KH-TC (ghi nhận 23/12/2026).
const DU_TRU_TRUOC = 'Quy định mới (23/12/2026): dự trù duyệt trên phần mềm xong phải trình bản cứng; bản cứng được duyệt mới trình hồ sơ thanh toán.';
const HOP_DONG_TRUOC = 'Quy định mới (23/12/2026): hợp đồng và biên bản thanh lý hợp đồng đều phải được phê duyệt trước khi làm đề nghị thanh toán.';

const JIRA_PTTC = 'Khi tạo mã Jira bắt buộc chọn trường "Phương thức tài chính", rồi chọn';

const USI_SAMPLES: Procedure['samples'] = [
  {
    title: 'Hồ sơ trước chuyến đi (đã nộp)',
    note: 'Kiến tập USI 18/12/2026 – Khoa KTPT',
    items: [
      { label: 'Kế hoạch triển khai kiến tập', href: 'https://drive.google.com/file/d/1g_kfFpkK5vtamVbpvkeASUS1w_NVdQ93/view' },
      { label: 'Quyết định ban hành Đề cương kiến tập', href: 'https://drive.google.com/file/d/1Cu-QlWGqIkPVQ3SxBIuvJWkEd_LgYE4Z/view' },
      { label: 'Dự trù kinh phí', href: 'https://drive.google.com/file/d/1SUj8wFz6C_e8de10C92hSt47cW8nm2Wy/view' },
      { label: 'Phiếu trình dự trù (in từ phần mềm, đã duyệt)', href: 'https://drive.google.com/file/d/1u5cRiU235FfiCRPLff2nBagRYraxRUXV/view' },
      { label: 'Phiếu trình giải quyết công việc (bản cứng)', href: 'https://drive.google.com/file/d/11d695-cnWcg0d1Uvwg3L8e09kD46NgTK/view' },
      { label: 'NDA đã ký với doanh nghiệp', href: 'https://drive.google.com/file/d/1nVvDgts_N-4qgU7XjSB1R4f4iYGbF78L/view' },
      { label: 'Giấy đi đường', href: 'https://drive.google.com/file/d/1Jwzefe9Vb15DRqXFEc37J28PlbyOuztW/view' },
    ],
  },
  {
    title: 'Hồ sơ thanh toán, quyết toán (đang trình ký)',
    note: 'Bản chưa có chữ ký đủ: dùng để xem bố cục, câu chữ',
    items: [
      { label: '03 báo giá thuê xe', href: 'https://drive.google.com/file/d/18iDpvwfxGOAV-rqUPr4Xj9ZwDcdSxpxN/view' },
      { label: 'Hợp đồng thuê xe, BB nghiệm thu và thanh lý', href: 'https://drive.google.com/file/d/1gUle0YFE6DyrvLUd4ZykSBvF-KBVP8ah/view' },
      { label: 'Giấy đề nghị thanh toán (tải từ phần mềm dự trù)', href: 'https://drive.google.com/file/d/1DVlX3v8S_3Oh9np-mTfiRL3X57-lU4o0/view' },
      { label: 'Giấy cử đi công tác, Giấy đi đường, Bảng kê', href: 'https://drive.google.com/file/d/1Es7Mhjv0qdVQoqzRx2veArgc7mc7HDS4/view' },
      { label: 'Bảng kê công tác phí (đã ký)', href: 'https://drive.google.com/file/d/1CqaIdO9X_GOwRHF8IAILJvF0TegPBm_C/view' },
      { label: 'Bảng kê thù lao giảng viên, báo cáo viên (đã ký)', href: 'https://drive.google.com/file/d/1_h1H3ASIzf3pj2g0izcMJH9mAjZvMzJN/view' },
      { label: 'Danh sách sinh viên nhận hỗ trợ ăn trưa', href: 'https://drive.google.com/file/d/1WCGoyOdbLjqCpAsgqJAaHSw0jIqq-sQj/view' },
      { label: 'Cả thư mục hồ sơ', href: 'https://drive.google.com/drive/folders/1x5aYL_1tPowKkyfdT4IARhKsYGJ9x0FK' },
    ],
  },
];

export const PROCEDURES: Procedure[] = [
  {
    key: 'du-tru',
    title: 'Lập dự trù kinh phí',
    group: 'Tài chính',
    summary: 'Cho mọi hoạt động, sự kiện có chi kinh phí. Trình kế hoạch trước, kế hoạch được duyệt mới lập dự trù trên phần mềm.',
    deadline: 'Gửi Phòng KHTC ít nhất 30 ngày trước sự kiện',
    sources: ['4783', '1140', '922', '3803', 'quy-trinh-ho-so'],
    steps: [
      {
        title: 'Trình kế hoạch tổ chức',
        who: 'Đơn vị',
        when: 'Hơn 1 tháng trước khi tổ chức',
        detail: [
          'Tạo mã Jira trình kế hoạch qua Phòng Đào tạo (nếu là hoạt động đào tạo) và Ban Giám hiệu.',
          'Kế hoạch nêu rõ mục đích, thời gian, địa điểm, quy mô (số người tham gia), phân công.',
          'Có thuê dịch vụ (xe, hội trường, in ấn…): ghi rõ nhu cầu trong kế hoạch (số xe, loại xe, lộ trình, ngày) và bắt đầu xin 03 báo giá ngay từ bước này. Dịch vụ từ 10 triệu đồng phải có Tờ trình xét chọn nhà cung cấp.',
        ],
        forms: [{ label: 'Khung văn bản hành chính (Kế hoạch, Tờ trình)', href: '/soan-thao/template?loai=van-ban' }],
      },
      {
        title: 'Lập bảng dự trù kinh phí',
        who: 'Đơn vị',
        detail: [
          'Lập theo mẫu BM01 (HD 922): mỗi dòng ghi nội dung, nhóm dịch vụ (PL01), ĐVT, số lượng, đơn giá, thành tiền, mã và tên khoản mục thu chi (PL02), nguồn kinh phí (NSNN hoặc TBS).',
          'Đơn giá theo Quy chế chi tiêu nội bộ hiện hành; ghi rõ căn cứ ở đầu bảng.',
          'Kèm Tờ trình phê duyệt kinh phí và minh chứng cần thiết (báo giá, danh sách…).',
          'Có thuê dịch vụ từ 10 triệu đồng: lấy đủ 03 báo giá trước khi lập dự trù, đơn giá trong dự trù theo báo giá dự kiến chọn; soạn luôn Tờ trình xét chọn nhà cung cấp để trình cùng hồ sơ.',
        ],
        forms: [
          { label: 'Mẫu Tờ trình xét chọn (điền trên web)', href: '/soan-thao/template?loai=to-trinh-xet-chon' },
          { label: 'Tải bản trống Tờ trình xét chọn (Word)', href: '/mau/Mau_To_trinh_xet_chon_nha_cung_cap.docx' },
          { label: 'Dự toán, quyết toán kinh phí (Excel tự tính)', href: '/soan-thao/template?loai=du-toan' },
          { label: 'Mẫu BM01, danh mục PL01, PL02 (HD 922)', href: 'https://drive.google.com/file/d/1iS9zDVqTmRb8NS0fBjRXvmPnyC5iEQEn/view' },
        ],
      },
      {
        title: 'Tạo mã Jira dự trù',
        who: 'Đơn vị',
        when: 'Sau khi kế hoạch được duyệt',
        detail: [
          `${JIRA_PTTC} "Dự trù kinh phí". Mã không chọn trường này sẽ bị Phòng KHTC trả lại, không giải quyết và tính lỗi.`,
        ],
      },
      {
        title: 'Nhập dự trù trên phần mềm và gửi đi',
        who: 'Đơn vị',
        when: 'Ít nhất 30 ngày trước sự kiện',
        detail: [
          `Vào phần mềm dự trù kinh phí (${PHAN_MEM_DU_TRU}), chọn Dự trù kinh phí.`,
          'Điền Tên dự trù, Ngày bắt đầu, Ngày kết thúc, Địa điểm, Số lượng quy mô, Mã Jira, Căn cứ, Quản lý hoạt động.',
          'Ở lưới chi tiết: chọn Định mức kinh phí (gõ từ khoá để lọc), hoặc tích "Không định mức" rồi nhập Đơn giá; chọn Nhóm dịch vụ, Khoản mục, Nguồn kinh phí, Loại khoản, Loại hình hoạt động.',
          'Bấm Lưu (ô Tên dự trù và cột Diễn giải chi tiết bắt buộc), rồi Gửi đi: ghi Ý kiến người gửi và chọn Người nhận.',
          'Ghi chú từng dòng thật chính xác (ai nhận tiền, thuộc đơn vị nào, có hóa đơn không): khi thanh toán, chứng từ được đối chiếu với đúng ghi chú này.',
        ],
      },
      {
        title: 'Phòng KHTC kiểm soát, lãnh đạo phê duyệt',
        who: 'Phòng KHTC, Ban Giám hiệu',
        when: 'Tối đa 11 ngày',
        detail: [
          'Phòng KHTC xử lý hồ sơ trong 5 ngày làm việc kể từ khi nhận đủ.',
          'Lãnh đạo phụ trách mảng (Phó Hiệu trưởng phụ trách tài chính) duyệt trong 2 ngày.',
          'Lãnh đạo Trường duyệt trong 4 ngày (Hiệu trưởng 2 ngày, Chủ tịch Hội đồng trường kiểm soát 2 ngày).',
          'Nếu bị trả lại: sửa theo ý kiến từng dòng (nút Ý kiến), lưu và gửi lại.',
        ],
      },
      {
        title: 'In Phiếu dự trù và Phiếu trình giải quyết công việc',
        who: 'Người lập dự trù',
        when: 'Sau khi dự trù được duyệt, TRƯỚC ngày tổ chức hoặc ngày đi',
        detail: [
          'Mở dự trù đã duyệt, bấm In phiếu, chọn phiếu cần in rồi bấm Tiếp tục. In cả Dự trù kinh phí và Phiếu trình giải quyết công việc.',
          'Kiểm tra Phiếu trình đã hiện đủ ý kiến các cấp và dòng "Kết thúc quy trình – Duyệt" rồi mới in.',
          'Lưu bản mềm và bản cứng: dùng cho hồ sơ cử đi công tác, hồ sơ thuê dịch vụ và hồ sơ thanh toán sau này.',
        ],
        docs: ['Dự trù kinh phí (bản in)', 'Phiếu trình giải quyết công việc (bản in)'],
      },
      {
        title: 'Trình dự trù bản cứng, chờ duyệt',
        who: 'Đơn vị → Phòng KH-TC → Ban Giám hiệu → Khoa',
        when: 'Trước khi trình hồ sơ thanh toán',
        detail: ['Trình ký bản cứng, chờ bản đã duyệt gửi về Khoa; scan lưu lại.', DU_TRU_TRUOC],
        docs: ['Dự trù bản cứng đã duyệt'],
        next: 'Có dự trù bản cứng đã duyệt.',
      },
    ],
    rules: [
      'Khoản phát sinh không có trong Quy chế chi tiêu nội bộ (QCCTNB): phải lập dự trù theo quy trình này.',
      'In phiếu theo đúng thời điểm: Dự trù kinh phí và Phiếu trình giải quyết công việc in TRƯỚC khi đi; Đề nghị thanh toán chỉ lập và in SAU khi hoạt động đã diễn ra.',
      'Dự trù đã duyệt thì coi như chốt: danh sách, bảng kê sau này phải làm khớp với dự trù và kế hoạch, nên đọc kỹ trước khi gửi.',
      'Người lập dự trù dùng tài khoản của chính mình. Chọn sẵn từ đầu ai sẽ lập đề nghị thanh toán; chưa có tài khoản thì hỏi Phòng KHTC sớm.',
      'Mọi việc lập dự trù, tạm ứng, thanh quyết toán đều phải mở mã theo dõi trên phần mềm quản lý công việc (Jira).',
      'Kế hoạch ngân sách năm và danh sách sự kiện dự kiến của năm sau trình Ban Giám hiệu trước ngày 20/12.',
      'Không đúng hạn: Trưởng đơn vị bị trừ 0,5 Hhe; Phòng TT&PC giám sát và tổng hợp hằng tháng.',
    ],
  },
  {
    key: 'tam-ung',
    title: 'Đề nghị tạm ứng',
    group: 'Tài chính',
    summary: 'Tạm ứng theo dự trù đã được duyệt, làm trên phần mềm dự trù kinh phí.',
    deadline: 'Hoàn thành trong 7 ngày',
    sources: ['4783', '3803'],
    steps: [
      {
        title: 'Kiểm tra dự trù đã được duyệt',
        who: 'Đơn vị',
        detail: ['Chỉ tạm ứng được cho các mục đã có trong dự trù được duyệt. Ghi lại Mã dự trù.'],
      },
      {
        title: 'Lập phiếu Đề nghị tạm ứng trên phần mềm',
        who: 'Đơn vị',
        detail: [
          'Chọn Đề nghị tạm ứng, nhập Mã dự trù (phần mềm tự điền Tên dự trù, Mã Jira, Quản lý hoạt động).',
          'Nhập Nội dung đề nghị và Thông tin chuyển khoản.',
          'Bấm Chọn dự trù để lấy từng mục vào lưới chi tiết, nhập Số lượng và Thành tiền.',
          'Lưu, In phiếu (Đề nghị tạm ứng gộp, Bảng kê danh sách tạm ứng, Phiếu trình), rồi Gửi đi.',
        ],
        forms: [{ label: 'Giấy đề nghị tạm ứng', href: '/soan-thao/template?loai=de-nghi-tam-ung' }],
      },
      {
        title: 'Phòng KHTC kiểm soát, lãnh đạo phê duyệt',
        who: 'Phòng KHTC, Ban Giám hiệu',
        detail: ['Theo dõi trạng thái ở mục Tìm kiếm nhanh, Dữ liệu vừa gửi đi.'],
      },
    ],
  },
  {
    key: 'thanh-toan',
    title: 'Thanh toán, quyết toán',
    group: 'Tài chính',
    summary: 'Hoàn thiện chứng từ sau hoạt động, lập đề nghị thanh toán và quyết toán dự trù.',
    deadline: 'Gửi Phòng KHTC trong 20 ngày sau khi kết thúc',
    sources: ['4783', '1140', '3803', 'khtc-1712', 'quy-trinh-ho-so'],
    steps: [
      {
        title: 'Kiểm tra đủ điều kiện duyệt',
        who: 'Đơn vị',
        when: 'Trước khi làm đề nghị thanh toán',
        detail: [DU_TRU_TRUOC, HOP_DONG_TRUOC],
        docs: ['Dự trù bản cứng đã duyệt', 'Hợp đồng và biên bản thanh lý đã duyệt (nếu có hợp đồng)'],
        next: 'Đủ các bản đã duyệt. Thiếu một bản thì chưa làm đề nghị thanh toán.',
      },
      {
        title: 'Tổ chức và hoàn thiện hồ sơ, chứng từ',
        who: 'Đơn vị',
        when: 'Ngay sau khi thực hiện xong',
        detail: [
          'Thu đủ hoá đơn, hợp đồng, biên bản nghiệm thu, danh sách ký nhận, minh chứng (ảnh, danh sách tham dự…).',
          'Phòng KH-TC chuyển khoản cho người đề nghị các khoản có danh sách chi trả (công tác phí, thù lao, hỗ trợ sinh viên…); riêng tiền thuê dịch vụ (xe, in ấn…) chuyển thẳng cho nhà cung cấp theo hợp đồng, hóa đơn.',
          'Đối chiếu trước khi xin chữ ký: tên người, đơn vị, số lượng, số tiền ở từng bảng kê phải khớp với dự trù, kế hoạch và giấy đi đường. Xem "Lỗi hay gặp" ở phần Lưu ý.',
        ],
        forms: [{ label: 'Danh sách chi trả, ký nhận', href: '/soan-thao/template?loai=danh-sach-chi-tra' }],
      },
      {
        title: 'Tạo mã Jira thanh toán',
        who: 'Đơn vị',
        detail: [`${JIRA_PTTC} "Thanh toán kinh phí".`],
      },
      {
        title: 'Lập và in Đề nghị thanh toán trên phần mềm',
        who: 'Đơn vị',
        when: 'Chỉ lập SAU khi hoạt động đã diễn ra, trong 20 ngày sau khi kết thúc',
        detail: [
          `Vào phần mềm dự trù kinh phí (${PHAN_MEM_DU_TRU}), chọn Đề nghị thanh toán, nhập Mã dự trù (hoặc tích "Không dự trù" nếu thanh toán không theo dự trù).`,
          'Nhập Nội dung đề nghị, Thông tin chuyển khoản; tích "Cam kết hoá đơn" nếu có.',
          'Bấm Chọn dự trù để lấy từng mục, nhập Số lượng và Thành tiền thực chi.',
          'Bấm Lưu. Chưa lưu thì chưa có phiếu để in.',
          'Bấm In phiếu, ở ô Chọn phiếu chọn "Đề nghị thanh toán", bấm Tiếp tục. Muốn in phiếu trình của lần thanh toán này thì chọn "Phiếu trình giải quyết công việc".',
          'Giấy đề nghị thanh toán có sẵn mẫu trên phần mềm (mẫu C37-HD): tải xuống, in rồi ký. Không soạn riêng bằng Word.',
          'Đọc lại bản in: tổng tiền, số tài khoản, người nhận. Đúng hết mới bấm Gửi đi, ghi ý kiến và chọn người nhận.',
        ],
        docs: ['Giấy đề nghị thanh toán (tải từ phần mềm, đã ký)'],
        forms: [{ label: 'Phần mềm dự trù: tải Giấy đề nghị thanh toán', href: PHAN_MEM_DU_TRU }],
      },
      {
        title: 'Quyết toán dự trù',
        who: 'Người hỗ trợ của dự trù',
        detail: [
          'Vào Dữ liệu chưa quyết toán, chọn dự trù, bấm Xem đầy đủ rồi bấm Quyết toán.',
          'Phần mềm tự cộng số tiền đã tạm ứng, đã thanh toán của từng mục và tính chênh lệch.',
        ],
        forms: [{ label: 'Dự toán, quyết toán kinh phí', href: '/soan-thao/template?loai=du-toan' }],
      },
      {
        title: 'Phòng KHTC kiểm soát, lãnh đạo phê duyệt',
        who: 'Phòng KHTC, Ban Giám hiệu',
        when: 'Tối đa 11 ngày',
        detail: ['Phòng KHTC 5 ngày, lãnh đạo phụ trách mảng 2 ngày, lãnh đạo Trường 4 ngày.'],
      },
    ],
    rules: [
      'Hai loại phiếu, hai thời điểm: Phiếu trình giải quyết công việc của dự trù in TRƯỚC khi đi; Đề nghị thanh toán lập và in SAU khi đi về.',
      'Lỗi hay gặp – người nhận tiền khác dự trù: ví dụ dự trù và kế hoạch ghi báo cáo viên là cán bộ doanh nghiệp nhưng bảng kê lại ghi giảng viên. Hỏi Phòng KHTC và xin xác nhận bằng văn bản hoặc trên Jira trước khi nộp.',
      'Lỗi hay gặp – công tác phí: tên người nhận phải trùng với người có trong kế hoạch, quyết định cử đi công tác và giấy đi đường đã đóng dấu.',
      'Lỗi hay gặp – số lượng vượt dự trù (số bài chấm, số sinh viên…): chỉ đề nghị tối đa bằng số đã duyệt.',
      'Chỉ kê người đã làm việc thật và nhận tiền thật, có minh chứng (chương trình, ảnh, slide). Chi ít hơn dự trù thì đề nghị đúng số thực chi.',
      'Bảng kê có người nhận tiền thì phải có chữ ký nhận của chính người đó.',
      'Dùng tài khoản của chính mình trên phần mềm. Dự trù do người khác lập thì nhờ người đó lập đề nghị thanh toán, hoặc hỏi Phòng KHTC cách chuyển.',
      'Ghi đúng nguồn kinh phí như trong dự trù (NSNN hoặc TBS – thu bổ sung).',
    ],
  },
  {
    key: 'hoat-dong-co-kinh-phi',
    title: 'Từ kế hoạch đến thực nhận kinh phí',
    group: 'Tài chính',
    summary: 'Quy trình trọn gói cho một hoạt động có chi kinh phí (kiến tập, hội thảo, sự kiện, đi công tác…): 6 giai đoạn, 10 bước, từ lập kế hoạch đến khi tiền về tài khoản và đóng hồ sơ. Chi tiết thao tác trên phần mềm xem ở các quy trình Lập dự trù, Đề nghị tạm ứng, Thanh toán, quyết toán.',
    deadline: 'Kế hoạch hơn 1 tháng trước · quyết toán ≤ 20 ngày sau',
    phased: true,
    samples: USI_SAMPLES,
    sources: ['4783', '1140', '922', '3803', 'khtc-1712', 'khtc-hop-dong', 'quy-trinh-ho-so'],
    steps: [
      {
        phase: '1. Lập và phê duyệt kế hoạch',
        title: 'Xây dựng kế hoạch tổ chức hoạt động',
        who: 'Đơn vị (người phụ trách hoạt động)',
        when: 'Hơn 1 tháng trước khi tổ chức',
        detail: ['Họp thống nhất mục đích, thời gian, địa điểm, quy mô, người tham gia, phân công; lập biên bản họp nếu có.', 'Với kiến tập: phải có quyết định ban hành đề cương học phần trước, ghi vào phần căn cứ của kế hoạch. Đây không phải quyết định cử đi công tác (làm ở bước 6, sau khi kế hoạch được duyệt).', 'Có thuê dịch vụ (xe, hội trường, in ấn…): ghi rõ nhu cầu trong kế hoạch (số xe, loại xe, lộ trình, ngày) và bắt đầu xin 03 báo giá ngay từ bước này. Dịch vụ từ 10 triệu đồng phải có Tờ trình xét chọn nhà cung cấp.'],
        docs: ['Kế hoạch tổ chức', 'Biên bản họp (nếu có)', 'Quyết định ban hành đề cương học phần (với kiến tập, có trước kế hoạch)'],
        next: 'Kế hoạch đã được lãnh đạo đơn vị thống nhất.',
        forms: [
          { label: 'Khung văn bản hành chính (Kế hoạch, Tờ trình)', href: '/soan-thao/template?loai=van-ban' },
          { label: 'Mẫu Kế hoạch kiến tập', href: 'https://drive.google.com/file/d/1fXTdIgL6rmvpWu6e5_O7i3Aapr89btcN/view' },
          { label: 'Mẫu Biên bản họp kiến tập', href: 'https://drive.google.com/file/d/1lPtMu4NNdl1StjzKZtOVMmqGtTMdDmBZ/view' },
        ],
      },
      {
        phase: '1. Lập và phê duyệt kế hoạch',
        title: 'Trình và phê duyệt kế hoạch',
        who: 'Đơn vị → Phòng Đào tạo (hoạt động đào tạo) → Ban Giám hiệu',
        detail: ['Tạo mã Jira trình kế hoạch, theo dõi đến khi có kế hoạch được ký duyệt.'],
        docs: ['Kế hoạch', 'Phiếu trình giải quyết công việc'],
        next: 'Có kế hoạch đã ký duyệt (bản cứng và bản scan lưu ở tài liệu của không gian).',
      },
      {
        phase: '2. Lập và phê duyệt dự trù',
        title: 'Lập dự trù kinh phí',
        who: 'Đơn vị',
        when: 'Ít nhất 30 ngày trước sự kiện',
        detail: ['Làm theo quy trình "Lập dự trù kinh phí": mẫu BM01, mã Jira chọn Phương thức tài chính "Dự trù kinh phí", nhập trên phần mềm dự trù.', 'Có thuê dịch vụ từ 10 triệu đồng: lấy đủ 03 báo giá trước khi lập dự trù, đơn giá trong dự trù theo báo giá dự kiến chọn; soạn luôn Tờ trình xét chọn nhà cung cấp để trình cùng hồ sơ.'],
        docs: ['Bảng dự trù (BM01)', 'Tờ trình phê duyệt kinh phí', 'Báo giá, danh sách kèm theo', 'Tờ trình xét chọn nhà cung cấp (thuê dịch vụ từ 10 triệu)'],
        next: 'Dự trù đã gửi đi trên phần mềm và có mã Jira.',
        forms: [{ label: 'Dự toán, quyết toán kinh phí (Excel)', href: '/soan-thao/template?loai=du-toan' }, { label: 'Mẫu Tờ trình xét chọn (điền trên web)', href: '/soan-thao/template?loai=to-trinh-xet-chon' }, { label: 'Tải bản trống Tờ trình xét chọn (Word)', href: '/mau/Mau_To_trinh_xet_chon_nha_cung_cap.docx' }],
      },
      {
        phase: '2. Lập và phê duyệt dự trù',
        title: 'Trình và phê duyệt dự trù',
        who: 'Phòng KHTC, Ban Giám hiệu',
        when: 'Tối đa 11 ngày',
        detail: ['Theo dõi trên phần mềm và Jira; bị trả lại thì sửa theo ý kiến từng dòng rồi gửi lại.', 'Nộp bản cứng dự trù đã duyệt; ghi Mã dự trù và số tiền được duyệt vào việc theo dõi của hoạt động.'],
        docs: ['Dự trù kinh phí (bản in)', 'Phiếu trình giải quyết công việc (in từ phần mềm, trước ngày đi)'],
        next: 'Dự trù được phê duyệt; đã in Dự trù và Phiếu trình giải quyết công việc; ghi lại số tiền được duyệt.',
      },
      {
        phase: '3. Hồ sơ hợp đồng và thủ tục hành chính',
        title: 'Hồ sơ thuê dịch vụ: báo giá, tờ trình xét chọn, hợp đồng',
        who: 'Đơn vị',
        only: 'Khi phát sinh thuê dịch vụ (thuê xe, in ấn, hội trường…)',
        detail: ['Số báo giá, tờ trình, quyết định lựa chọn tùy giá trị hợp đồng: tra bảng ở quy trình "Bộ hồ sơ hợp đồng, thanh toán".', 'Hồ sơ thanh toán tiền xe (theo hướng dẫn Phòng KH-TC 17/12/2026): dự trù bản cứng được phê duyệt, 03 báo giá, tờ trình xét chọn, hợp đồng.', 'Từ 10 triệu: lập Tờ trình xét chọn so sánh 03 nhà cung cấp; Khoa ký, qua Phòng KH-TC, Ban Giám hiệu phê duyệt.', 'Soạn mẫu hợp đồng, biên bản nghiệm thu và thanh lý theo báo giá của đơn vị được chọn, trình lên Jira kèm 03 báo giá và Tờ trình để Ban Giám hiệu duyệt (kiến tập USI: PGS.TS. Hoàng Khắc Lịch, Phó Hiệu trưởng).', 'Được duyệt trên Jira thì nộp bản cứng cho Phòng KH-TC; Phòng (kế toán) trình Ban Giám hiệu ký, đóng dấu Trường.'],
        docs: ['Dự trù bản cứng đã duyệt', 'Báo giá (01 hoặc 03)', 'Tờ trình xét chọn (từ 10 triệu)', 'Quyết định lựa chọn (từ 20 triệu)', 'Hợp đồng', 'Biên bản nghiệm thu (nếu có)', 'Biên bản thanh lý', 'Hóa đơn điện tử'],
        forms: [{ label: 'Bảng tra hồ sơ hợp đồng theo giá trị', href: '/hanh-chinh?quy_trinh=ho-so-hop-dong' }, { label: 'Mẫu Tờ trình xét chọn (điền trên web)', href: '/soan-thao/template?loai=to-trinh-xet-chon' }, { label: 'Tải bản trống Tờ trình xét chọn (Word)', href: '/mau/Mau_To_trinh_xet_chon_nha_cung_cap.docx' }, { label: 'Mẫu Hợp đồng, BB nghiệm thu, thanh lý', href: '/soan-thao/template?loai=hop-dong-thue' }, { label: 'Tải bản trống Hợp đồng thuê xe (Word)', href: '/mau/Mau_Hop_dong_thue_xe.docx' }, { label: 'Tải bản trống Biên bản nghiệm thu và thanh lý (Word)', href: '/mau/Mau_Bien_ban_nghiem_thu_va_thanh_ly_hop_dong_thue_xe.docx' }],
        next: 'Mẫu hợp đồng, biên bản đã duyệt trên Jira; hợp đồng đã ký, đóng dấu; đủ bộ hồ sơ lựa chọn nhà cung cấp.',
      },
      {
        phase: '3. Hồ sơ hợp đồng và thủ tục hành chính',
        title: 'Hoàn thiện thủ tục hành chính trước khi tổ chức',
        who: 'Đơn vị → Phòng TCNS, Phòng Hành chính',
        when: 'Trước ngày tổ chức (kiến tập USI: trước 14h00 ngày 17/12/2026)',
        only: 'Khi có cán bộ đi công tác ngoài Trường',
        detail: [
          'Làm ngay khi kế hoạch được duyệt: gửi công văn hoặc tờ trình đề nghị cử tới Phòng TCNS ít nhất 04 ngày làm việc trước chuyến đi (HD 2825), kèm kế hoạch đã phê duyệt và bản photo dự trù kinh phí.',
          'Quyết định cử đi công tác do Phòng TCNS soạn, trình Ban Giám hiệu ký; đơn vị có thể điền sẵn dự thảo theo mẫu để Phòng TCNS rà soát. Ngày ban hành phải trước ngày đi.',
          'Hỏi Phòng TCNS số, ngày quyết định và ghi vào giấy đi đường. Tên người đi phải khớp giữa kế hoạch, quyết định, giấy đi đường và bảng kê công tác phí.',
          'Trình lãnh đạo lĩnh vực chuyên môn rà soát hồ sơ.',
          'Xin dấu giấy đi đường tại Phòng Hành chính.',
        ],
        docs: ['Công văn hoặc tờ trình đề nghị cử', 'Quyết định cử đi công tác (kèm danh sách cán bộ)', 'Giấy giao nhiệm vụ', 'Kế hoạch đã duyệt', 'Bản photo dự trù', 'Giấy đi đường'],
        forms: [{ label: 'Quy trình và mẫu Cử đi công tác trong nước', href: '/hanh-chinh?quy_trinh=cu-di-cong-tac' }, { label: 'Mẫu Quyết định cử đi công tác, Giấy giao nhiệm vụ (điền trên web)', href: '/soan-thao/template?loai=quyet-dinh-cu-cong-tac' }, { label: 'Tải bản trống Quyết định cử, Giấy giao nhiệm vụ (Word)', href: '/mau/Mau_Quyet_dinh_cu_di_cong_tac_va_Giay_giao_nhiem_vu.docx' }, { label: 'Mẫu Giấy cử, Giấy đi đường, Bảng kê công tác phí', href: '/soan-thao/template?loai=cu-di-cong-tac' }],
        next: 'Có quyết định cử đi công tác (ngày ban hành trước ngày đi) và giấy đi đường đã đóng dấu.',
      },
      {
        phase: '4. Tổ chức hoạt động và thu thập minh chứng',
        title: 'Triển khai hoạt động và thu thập minh chứng',
        who: 'Đơn vị',
        when: 'Ngày tổ chức',
        detail: [
          'Thu minh chứng: danh sách tham gia, ảnh hoạt động, biên bản, sản phẩm (bài thu hoạch…).',
          'Đi công tác: mang giấy đi đường đến nơi đến xin dấu xác nhận.',
        ],
        docs: ['Danh sách tham gia, điểm danh', 'Ảnh hoạt động', 'Giấy đi đường có xác nhận nơi đến'],
        next: 'Hoạt động đã diễn ra, đủ minh chứng và giấy đi đường có xác nhận.',
      },
      {
        phase: '5. Thanh toán và quyết toán',
        title: 'Lập hồ sơ đề nghị thanh toán, quyết toán',
        who: 'Đơn vị',
        when: 'Trong 20 ngày sau khi kết thúc',
        detail: [
          DU_TRU_TRUOC,
          HOP_DONG_TRUOC,
          'Lập, lưu rồi in Đề nghị thanh toán trên phần mềm Dự trù. Phiếu này chỉ tạo SAU khi hoạt động đã diễn ra (xem quy trình "Thanh toán, quyết toán").',
          'Hoàn thiện hồ sơ thanh toán dịch vụ (hoá đơn, hợp đồng…).',
          'Tiền chuyển cho người đề nghị, trừ tiền thuê dịch vụ chuyển cho nhà cung cấp (ví dụ nhà xe): ghi rõ từng phần ở mục Hình thức thanh toán của Giấy đề nghị.',
        ],
        docs: ['Giấy đề nghị thanh toán (bản in từ phần mềm)', 'Hồ sơ thanh toán dịch vụ', 'Danh sách chi trả', 'Minh chứng'],
        next: 'Đề nghị thanh toán đã lưu trên phần mềm, có mã Jira "Thanh toán kinh phí".',
        forms: [
          { label: 'Phần mềm dự trù: tải Giấy đề nghị thanh toán', href: PHAN_MEM_DU_TRU },
          { label: 'Mẫu Bảng kê thù lao', href: '/soan-thao/template?loai=bang-ke-thu-lao' },
          { label: 'Mẫu Danh sách SV nhận hỗ trợ', href: '/soan-thao/template?loai=ds-ho-tro-sv' },
          { label: 'Mẫu Bảng kê công tác phí', href: '/soan-thao/template?loai=cu-di-cong-tac' },
        ],
      },
      {
        phase: '5. Thanh toán và quyết toán',
        title: 'Trình duyệt và nộp hồ sơ cho Phòng KH-TC',
        who: 'Đơn vị → Lãnh đạo đơn vị → Phòng KH-TC',
        when: 'Phòng KH-TC xử lý tối đa 11 ngày',
        detail: ['Gửi lãnh đạo đơn vị duyệt trên phần mềm, xuất bản in theo hướng dẫn, ký và nộp bản cứng.', 'Bị trả lại thì bổ sung đúng chứng từ còn thiếu rồi nộp lại.'],
        docs: ['Bộ hồ sơ thanh toán bản cứng đã ký'],
        next: 'Phòng KH-TC đã nhận đủ hồ sơ; dự trù đã được quyết toán trên phần mềm.',
      },
      {
        phase: '6. Thực nhận kinh phí – Đóng hồ sơ',
        title: 'Theo dõi giải ngân, xác nhận đã nhận kinh phí và đóng hồ sơ',
        who: 'Đơn vị',
        detail: [
          'Theo dõi đến khi tiền về tài khoản người nhận (cán bộ, sinh viên, nhà cung cấp).',
          'Ghi số tiền đã giải ngân, số còn chờ, ngày nhận vào việc theo dõi của hoạt động.',
          'Lưu bộ hồ sơ hoàn chỉnh vào tài liệu của không gian, đóng mã Jira.',
        ],
        docs: ['Xác nhận chuyển khoản / giấy báo có'],
        next: 'Không còn khoản chờ giải ngân. Chỉ khi đó mới đánh dấu hoàn thành toàn bộ hoạt động.',
      },
    ],
    rules: [
      'Tái sử dụng: mỗi hoạt động (kiến tập, hội thảo, sự kiện, công tác) tạo một không gian dự án, mỗi bước trên là một việc; trạng thái hoàn thành theo dõi ở việc đó.',
      'Bước có nhãn "Khi phát sinh" chỉ làm khi có thuê dịch vụ hoặc đi công tác; các bước còn lại là bắt buộc.',
      'Theo dõi kinh phí ở việc tổng của hoạt động: dự trù, được duyệt, chi thực tế, đề nghị thanh toán, đã giải ngân, còn chờ, ngày nhận, chứng từ còn thiếu.',
      'Phân biệt 3 mốc: hồ sơ đã duyệt, đã quyết toán, đã thực nhận kinh phí. Còn khoản chờ giải ngân thì chưa đóng hồ sơ.',
      'In phiếu: trước khi đi in Dự trù và Phiếu trình giải quyết công việc; sau khi đi về mới lập và in Đề nghị thanh toán.',
      'Mọi bước dự trù, tạm ứng, thanh quyết toán đều phải có mã Jira (CV 1140).',
      'Số văn bản: số văn bản của Trường và số quyết định cử đi công tác hỏi Phòng TCNS; số văn bản của Khoa hỏi chuyên viên Khoa.',
      'Đối tác yêu cầu ký thỏa thuận bảo mật (NDA): bộ hồ sơ trước chuyến đi có thêm NDA và Giấy xác nhận chữ ký của cán bộ tham gia.',
    ],
  },
  {
    key: 'ho-so-hop-dong',
    title: 'Bộ hồ sơ hợp đồng, thanh toán (dưới 100 triệu)',
    group: 'Tài chính',
    summary: 'Thuê dịch vụ, mua hàng có trả tiền (thuê xe, in ấn, hội trường…): giá trị hợp đồng quyết định cần bao nhiêu báo giá, có tờ trình, quyết định lựa chọn hay không. Nhập giá trị vào ô tra nhanh để ra đúng danh sách giấy tờ.',
    deadline: 'Hợp đồng dưới 100 triệu đồng',
    widget: 'contract',
    samples: [USI_SAMPLES[1]],
    sources: ['khtc-hop-dong', '4302', '4783'],
    steps: [
      {
        title: 'Xác định giá trị hợp đồng và hình thức thanh toán',
        who: 'Đơn vị',
        detail: ['Lấy giá trị theo dự toán đã duyệt; dưới 5 triệu chọn tiền mặt hoặc chuyển khoản, từ 5 triệu trở lên chuyển khoản.', 'Tra bảng bên dưới để biết mốc và danh sách giấy tờ.'],
        next: 'Đã biết mốc (1–4) và danh sách giấy tờ cần có.',
      },
      {
        title: 'Lấy báo giá',
        who: 'Đơn vị',
        only: 'Thanh toán chuyển khoản',
        detail: ['Dưới 10 triệu: 01 báo giá. Từ 10 triệu trở lên: 03 báo giá của 03 nhà cung cấp khác nhau.'],
        docs: ['Báo giá (01 hoặc 03)'],
        next: 'Đủ số báo giá theo mốc.',
      },
      {
        title: 'Lập tờ trình xét chọn nhà cung cấp',
        who: 'Đơn vị → lãnh đạo duyệt',
        only: 'Hợp đồng từ 10 triệu đồng',
        detail: ['Lập bảng so sánh 03 báo giá, nêu lý do chọn. Tờ trình có bốn ô ký: Người lập, Lãnh đạo Khoa, Đại diện Phòng KH-TC, Ban Giám hiệu phê duyệt.', 'Ngày tờ trình sau ngày báo giá và trước ngày ký hợp đồng.'],
        docs: ['Tờ trình xét chọn nhà cung cấp', '03 báo giá'],
        forms: [{ label: 'Mẫu Tờ trình xét chọn (điền trên web)', href: '/soan-thao/template?loai=to-trinh-xet-chon' }, { label: 'Tải bản trống Tờ trình xét chọn (Word)', href: '/mau/Mau_To_trinh_xet_chon_nha_cung_cap.docx' }],
        next: 'Tờ trình đã được ký duyệt.',
      },
      {
        title: 'Ra quyết định lựa chọn nhà cung cấp',
        who: 'Đơn vị → lãnh đạo ký',
        only: 'Hợp đồng từ 20 triệu đến dưới 100 triệu đồng',
        docs: ['Quyết định lựa chọn nhà cung cấp'],
        next: 'Quyết định đã ký.',
      },
      {
        title: 'Trình mẫu hợp đồng, biên bản lên Jira để Ban Giám hiệu duyệt',
        who: 'Đơn vị → Ban Giám hiệu',
        only: 'Hợp đồng từ 10 triệu đồng',
        detail: [
          'Soạn mẫu hợp đồng, biên bản nghiệm thu và thanh lý theo báo giá của đơn vị được chọn: tên công ty, số lượng, đơn giá, tổng tiền khớp báo giá và Tờ trình.',
          'Tạo mã Jira, đính kèm mẫu hợp đồng, mẫu biên bản, 03 báo giá và Tờ trình xét chọn; trình Ban Giám hiệu duyệt (kiến tập USI 12/2026: PGS.TS. Hoàng Khắc Lịch, Phó Hiệu trưởng).',
        ],
        docs: ['Mẫu hợp đồng', 'Mẫu biên bản nghiệm thu, thanh lý', '03 báo giá', 'Tờ trình xét chọn'],
        forms: [{ label: 'Mẫu Hợp đồng, BB nghiệm thu, thanh lý', href: '/soan-thao/template?loai=hop-dong-thue' }, { label: 'Tải bản trống Hợp đồng thuê xe (Word)', href: '/mau/Mau_Hop_dong_thue_xe.docx' }, { label: 'Tải bản trống Biên bản nghiệm thu và thanh lý (Word)', href: '/mau/Mau_Bien_ban_nghiem_thu_va_thanh_ly_hop_dong_thue_xe.docx' }],
        next: 'Ban Giám hiệu đã duyệt trên Jira.',
      },
      {
        title: 'Ký hợp đồng',
        who: 'Nhà cung cấp ký → đơn vị nộp bản cứng cho Phòng KH-TC → Phòng (kế toán) trình Ban Giám hiệu ký',
        only: 'Thanh toán chuyển khoản',
        detail: ['Hợp đồng từ 10 triệu: chỉ in, ký bản cứng sau khi mẫu đã được duyệt trên Jira.', 'Đại diện Bên A là Phó Hiệu trưởng, đóng dấu Trường; không ghi tên cán bộ Khoa.'],
        docs: ['Hợp đồng'],
        forms: [{ label: 'Mẫu Hợp đồng', href: '/soan-thao/template?loai=hop-dong-thue' }, { label: 'Tải bản trống Hợp đồng thuê xe (Word)', href: '/mau/Mau_Hop_dong_thue_xe.docx' }],
        next: 'Hợp đồng có đủ chữ ký hai bên.',
      },
      {
        title: 'Bàn giao, nghiệm thu',
        who: 'Đơn vị, nhà cung cấp',
        only: 'Khi có bàn giao hàng hóa hoặc nghiệm thu dịch vụ',
        docs: ['Biên bản bàn giao / nghiệm thu'],
        next: 'Biên bản đã ký.',
      },
      {
        title: 'Thanh lý hợp đồng',
        who: 'Đơn vị, nhà cung cấp',
        only: 'Thanh toán chuyển khoản',
        detail: ['Dùng đúng mẫu đã duyệt trên Jira; nộp bản cứng cho Phòng KH-TC trình Ban Giám hiệu ký như hợp đồng.'],
        docs: ['Biên bản thanh lý hợp đồng'],
        forms: [{ label: 'Biên bản in kèm mẫu Hợp đồng', href: '/soan-thao/template?loai=hop-dong-thue' }, { label: 'Tải bản trống Biên bản nghiệm thu và thanh lý (Word)', href: '/mau/Mau_Bien_ban_nghiem_thu_va_thanh_ly_hop_dong_thue_xe.docx' }],
        next: 'Biên bản thanh lý đã được phê duyệt, ký đủ.',
      },
      {
        title: 'Lấy hóa đơn điện tử',
        who: 'Nhà cung cấp xuất, đơn vị kiểm tra',
        detail: [
          'Tiền mặt: hóa đơn xuất trước khi mua hoặc đúng ngày sử dụng dịch vụ, mua bán.',
          'Chuyển khoản: có thể xuất sau ngày mua bán, theo ngày bàn giao hoặc nghiệm thu.',
          'Kiểm tra tên đơn vị, địa chỉ, mã số thuế của Trường; nội dung khớp hợp đồng, biên bản nghiệm thu và thanh lý.',
        ],
        docs: ['Hóa đơn điện tử'],
        next: 'Hóa đơn đúng thông tin, khớp hợp đồng.',
      },
      {
        title: 'Ghép bộ hồ sơ và nộp Phòng KH-TC',
        who: 'Đơn vị',
        when: 'Trong 20 ngày sau khi kết thúc hoạt động',
        detail: [DU_TRU_TRUOC, HOP_DONG_TRUOC, 'Kèm chủ trương/kế hoạch, dự toán đã duyệt và Giấy đề nghị thanh toán: có sẵn mẫu trên phần mềm dự trù, tải xuống rồi ký (xem quy trình Thanh toán, quyết toán).'],
        docs: ['Kế hoạch đã duyệt', 'Dự toán đã duyệt', 'Giấy đề nghị thanh toán', 'Các giấy tờ hợp đồng ở trên'],
        next: 'Phòng KH-TC nhận đủ hồ sơ.',
        forms: [{ label: 'Phần mềm dự trù: tải Giấy đề nghị thanh toán', href: PHAN_MEM_DU_TRU }],
      },
    ],
    phased: true,
    rules: ['Mua sắm, sửa chữa, cải tạo tài sản công qua Phòng HCTH: theo quy trình, biểu mẫu riêng của QĐ 4302.'],
  },
  {
    key: 'hpt',
    title: 'Ghi nhận điểm Hpt',
    group: 'Nhân sự',
    summary: 'Điểm hệ số đóng góp cho sự phát triển của Trường (Hpt) năm 2026: khai báo hằng tháng trên Jira, làm căn cứ chi thu nhập tăng thêm.',
    deadline: 'Khai báo hằng tháng trên Jira',
    sources: ['521-hpt', '2613-hpt'],
    steps: [
      {
        title: 'Thực hiện hoạt động đóng góp thêm',
        who: 'Cá nhân',
        detail: [
          'Chọn nội dung trong Danh mục (5 nhóm: Tài chính và nguồn lực; Truyền thông và thương hiệu; Đào tạo và hỗ trợ sinh viên; Phát triển tổ chức và đội ngũ; Chuyển đổi số và đổi mới sáng tạo).',
          'Chỉ tính hoạt động đóng góp thêm, không trùng nhiệm vụ thường xuyên của vị trí việc làm.',
          'Mỗi mục có cách tính điểm và mức trần riêng (thường tính theo 6 tháng): xem Danh mục kèm QĐ 521 và phần điều chỉnh ở QĐ 2613.',
        ],
      },
      {
        title: 'Khai báo kèm minh chứng trên Jira',
        who: 'Cá nhân',
        when: 'Hằng tháng',
        detail: ['Tạo mã Jira ghi nhận Hpt, đính kèm minh chứng theo đúng yêu cầu của mục (giấy báo có, biên bản, ảnh chụp, link bài viết…).'],
      },
      {
        title: 'Trưởng đơn vị xác nhận',
        who: 'Trưởng đơn vị',
        detail: ['Việc của tập thể: cấp trưởng chia tỷ lệ điểm cho từng cá nhân tham gia.'],
      },
    ],
    rules: [
      'Áp dụng cho viên chức, người lao động có hợp đồng và đóng BHXH tại Trường.',
      'QĐ 2613 (áp dụng từ 01/7/2026): mục 1 trần 15 điểm/6 tháng; mục 3 lên 4 điểm/chương trình mới, trần 15; mục 21 lên 10 điểm/trường hợp, trần 15; sửa mục 8, 9, 18; thêm mục 23 (giảng dạy học phần CORE 3).',
      'Cá nhân chịu trách nhiệm về tính trung thực của nội dung kê khai.',
    ],
  },
];

// Mốc thời gian chung, hiện ở đầu trang.
export const KEY_DEADLINES: { label: string; value: string }[] = [
  { label: 'Gửi hồ sơ dự trù', value: '≥ 30 ngày trước sự kiện' },
  { label: 'Gửi hồ sơ thanh quyết toán', value: '≤ 20 ngày sau khi kết thúc' },
  { label: 'Thời gian xử lý, phê duyệt', value: 'Tối đa 11 ngày' },
];
