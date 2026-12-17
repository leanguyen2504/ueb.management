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
  draft?: boolean; // Đang bổ sung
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
  { key: 'quy-trinh-ho-so', so: 'Ghi chú nội bộ', date: '', title: 'Quy trình trình hồ sơ (4 bước)', href: 'https://drive.google.com/file/d/12LcYfJBuKyTGeei8opL-GRDubq2seXoz/view' },
];

// Đường dẫn phần mềm dự trù kinh phí của Trường (theo HD 3803).
export const PHAN_MEM_DU_TRU = 'http://112.137.137.119/default.aspx';

const JIRA_PTTC = 'Khi tạo mã Jira bắt buộc chọn trường "Phương thức tài chính", rồi chọn';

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
        ],
        forms: [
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
          'In phiếu: Lập dự trù kinh phí, Phiếu trình giải quyết công việc.',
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
    ],
    rules: [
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
        title: 'Tổ chức và hoàn thiện hồ sơ, chứng từ',
        who: 'Đơn vị',
        when: 'Ngay sau khi thực hiện xong',
        detail: [
          'Thu đủ hoá đơn, hợp đồng, biên bản nghiệm thu, danh sách ký nhận, minh chứng (ảnh, danh sách tham dự…).',
          'Chi cho sinh viên do Phòng KH-TC chuyển khoản trực tiếp: lập danh sách chi trả, không cần sinh viên ký nhận (hướng dẫn Phòng KH-TC 17/12/2026).',
          'Chứng từ phải khớp với các mục trong dự trù đã duyệt.',
        ],
        forms: [{ label: 'Danh sách chi trả, ký nhận', href: '/soan-thao/template?loai=danh-sach-chi-tra' }],
      },
      {
        title: 'Tạo mã Jira thanh toán',
        who: 'Đơn vị',
        detail: [`${JIRA_PTTC} "Thanh toán kinh phí".`],
      },
      {
        title: 'Lập Đề nghị thanh toán trên phần mềm',
        who: 'Đơn vị',
        when: 'Trong 20 ngày sau khi kết thúc',
        detail: [
          'Chọn Đề nghị thanh toán, nhập Mã dự trù (hoặc tích "Không dự trù" nếu thanh toán không theo dự trù).',
          'Nhập Nội dung đề nghị, Thông tin chuyển khoản; tích "Cam kết hoá đơn" nếu có.',
          'Bấm Chọn dự trù để lấy từng mục, nhập Số lượng và Thành tiền thực chi.',
          'Lưu, In phiếu (Đề nghị thanh toán, Phiếu trình), rồi Gửi đi.',
        ],
        forms: [{ label: 'Giấy đề nghị thanh toán', href: '/soan-thao/template?loai=de-nghi-thanh-toan' }],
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
  },
  {
    key: 'hoat-dong-co-kinh-phi',
    title: 'Từ kế hoạch đến thực nhận kinh phí',
    group: 'Tài chính',
    summary: 'Quy trình trọn gói cho một hoạt động có chi kinh phí (kiến tập, hội thảo, sự kiện, đi công tác…): 6 giai đoạn, 10 bước, từ lập kế hoạch đến khi tiền về tài khoản và đóng hồ sơ. Chi tiết thao tác trên phần mềm xem ở các quy trình Lập dự trù, Đề nghị tạm ứng, Thanh toán, quyết toán.',
    deadline: 'Kế hoạch hơn 1 tháng trước · quyết toán ≤ 20 ngày sau',
    phased: true,
    sources: ['4783', '1140', '922', '3803', 'khtc-1712', 'quy-trinh-ho-so'],
    steps: [
      {
        phase: '1. Lập và phê duyệt kế hoạch',
        title: 'Xây dựng kế hoạch tổ chức hoạt động',
        who: 'Đơn vị (người phụ trách hoạt động)',
        when: 'Hơn 1 tháng trước khi tổ chức',
        detail: ['Họp thống nhất mục đích, thời gian, địa điểm, quy mô, người tham gia, phân công; lập biên bản họp nếu có.'],
        docs: ['Kế hoạch tổ chức', 'Biên bản họp (nếu có)', 'Đề cương học phần (với kiến tập)'],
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
        detail: ['Làm theo quy trình "Lập dự trù kinh phí": mẫu BM01, mã Jira chọn Phương thức tài chính "Dự trù kinh phí", nhập trên phần mềm dự trù.'],
        docs: ['Bảng dự trù (BM01)', 'Tờ trình phê duyệt kinh phí', 'Báo giá, danh sách kèm theo'],
        next: 'Dự trù đã gửi đi trên phần mềm và có mã Jira.',
        forms: [{ label: 'Dự toán, quyết toán kinh phí (Excel)', href: '/soan-thao/template?loai=du-toan' }],
      },
      {
        phase: '2. Lập và phê duyệt dự trù',
        title: 'Trình và phê duyệt dự trù',
        who: 'Phòng KHTC, Ban Giám hiệu',
        when: 'Tối đa 11 ngày',
        detail: ['Theo dõi trên phần mềm và Jira; bị trả lại thì sửa theo ý kiến từng dòng rồi gửi lại.', 'Nộp bản cứng dự trù đã duyệt; ghi Mã dự trù và số tiền được duyệt vào việc theo dõi của hoạt động.'],
        docs: ['Phiếu lập dự trù kinh phí (bản in)', 'Phiếu trình'],
        next: 'Dự trù được phê duyệt; ghi lại số tiền được duyệt.',
      },
      {
        phase: '3. Hồ sơ hợp đồng và thủ tục hành chính',
        title: 'Hồ sơ thuê dịch vụ: báo giá, tờ trình xét chọn, hợp đồng',
        who: 'Đơn vị',
        only: 'Khi phát sinh thuê dịch vụ (thuê xe, in ấn, hội trường…)',
        detail: ['Lấy 03 báo giá, lập tờ trình xét chọn đơn vị cung cấp, ký hợp đồng.', 'Hồ sơ thanh toán tiền xe (theo hướng dẫn Phòng KH-TC 17/12/2026): dự trù bản cứng được phê duyệt, 03 báo giá, tờ trình xét chọn, hợp đồng.'],
        docs: ['Dự trù bản cứng đã duyệt', '03 báo giá', 'Tờ trình xét chọn', 'Hợp đồng'],
        next: 'Hợp đồng đã ký, đủ bộ hồ sơ lựa chọn nhà cung cấp.',
      },
      {
        phase: '3. Hồ sơ hợp đồng và thủ tục hành chính',
        title: 'Hoàn thiện thủ tục hành chính trước khi tổ chức',
        who: 'Đơn vị → Phòng TCNS, Phòng Hành chính',
        when: 'Trước ngày tổ chức (kiến tập USI: trước 14h00 ngày 17/12/2026)',
        only: 'Khi có cán bộ đi công tác ngoài Trường',
        detail: [
          'Trình quyết định cử đi công tác tới Phòng TCNS, kèm kế hoạch đã phê duyệt và bản photo dự trù kinh phí.',
          'Ngày ban hành quyết định cử đi công tác phải trước ngày đi.',
          'Trình lãnh đạo lĩnh vực chuyên môn rà soát hồ sơ.',
          'Xin dấu giấy đi đường tại Phòng Hành chính.',
        ],
        docs: ['Quyết định cử đi công tác', 'Kế hoạch đã duyệt', 'Bản photo dự trù', 'Giấy đi đường'],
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
          'Lập giấy đề nghị thanh toán, quyết toán trên phần mềm Dự trù (xem quy trình "Thanh toán, quyết toán").',
          'Hoàn thiện hồ sơ thanh toán dịch vụ (hoá đơn, hợp đồng…).',
          'Danh sách chi trả cho sinh viên: không yêu cầu ký nhận khi Phòng KH-TC chuyển khoản trực tiếp.',
        ],
        docs: ['Giấy đề nghị thanh toán (bản in từ phần mềm)', 'Hồ sơ thanh toán dịch vụ', 'Danh sách chi trả', 'Minh chứng'],
        next: 'Đề nghị thanh toán đã lưu trên phần mềm, có mã Jira "Thanh toán kinh phí".',
        forms: [
          { label: 'Giấy đề nghị thanh toán', href: '/soan-thao/template?loai=de-nghi-thanh-toan' },
          { label: 'Danh sách chi trả', href: '/soan-thao/template?loai=danh-sach-chi-tra' },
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
      'Mọi bước dự trù, tạm ứng, thanh quyết toán đều phải có mã Jira (CV 1140).',
    ],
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
