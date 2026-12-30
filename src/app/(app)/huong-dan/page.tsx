import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/PageHead';
import { Icon } from '@/components/NavLinks';

export const metadata: Metadata = { title: 'Hướng dẫn sử dụng' };

// Trang tĩnh: mỗi mục của hệ thống một thẻ, nói ngắn gọn làm được gì và mở ở đâu.
// Khi thêm mục mới vào thanh bên hoặc menu Tài khoản, thêm một thẻ ở đây.
type Guide = { href: string; icon: string; title: string; open: string; points: string[] };

const START: { title: string; text: string; href: string; open: string }[] = [
  { title: 'Xem việc hôm nay', text: 'Trang Hôm nay gom việc đến hạn, lịch trong ngày và các cảnh báo cần xử lý.', href: '/', open: 'Mở Hôm nay' },
  { title: 'Tạo việc đầu tiên', text: 'Bấm Tạo mới ở góc trên, chọn Việc mới, ghi tên việc, hạn và người thực hiện.', href: '/viec#tao-viec', open: 'Tạo việc' },
  { title: 'Vào nhóm của bạn', text: 'Mỗi nhóm, dự án có việc, lịch, tài liệu và thành viên riêng.', href: '/nhom', open: 'Mở Nhóm và Dự án' },
  { title: 'Hoàn thiện hồ sơ', text: 'Thêm họ tên, ảnh và thông tin liên hệ để đồng nghiệp nhận ra bạn.', href: '/tai-khoan', open: 'Mở Hồ sơ cá nhân' },
];

const MAIN: Guide[] = [
  { href: '/', icon: 'today', title: 'Hôm nay', open: 'Mở Hôm nay', points: [
    'Việc đến hạn, việc quá hạn và lịch trong ngày của bạn.',
    'Cảnh báo cần xử lý, ví dụ cuộc họp còn thiếu tài liệu.',
  ] },
  { href: '/viec?xem=gantt', icon: 'tasks', title: 'Việc', open: 'Mở Việc', points: [
    'Việc của bạn trong các nhóm và trong mục Cá nhân (chỉ bạn thấy).',
    'Xem dạng Gantt hoặc danh sách; đổi trạng thái, ghi tiến độ ngay trên từng việc.',
    'Gắn sản phẩm cho việc: kéo thả tệp (tối đa 25 MB), dán link Google Drive hoặc gõ ghi chú.',
    'Việc lặp lại: khi bấm Hoàn thành, lần kế tiếp tự được tạo.',
  ] },
  { href: '/lich', icon: 'calendar', title: 'Lịch', open: 'Mở Lịch', points: [
    'Lịch của nhóm và lịch cá nhân trên cùng một trang.',
    'Trang đặt lịch: gửi link để người khác chọn giờ trống; cuộc họp chỉ vào lịch khi bạn xác nhận.',
    'Chấm công: ghép máy chấm công, lịch, việc và worklog theo tháng, chỉ bạn xem được.',
  ] },
  { href: '/hop', icon: 'folder', title: 'Họp', open: 'Mở Họp', points: [
    'Hồ sơ từng cuộc họp: tài liệu trước họp (muộn nhất 24 giờ trước) và biên bản sau họp (muộn nhất 24 giờ sau).',
    'Kéo thả tệp vào ô của buổi họp hoặc gắn link Google Drive.',
    'Bảng tổng hợp: mỗi buổi họp một dòng, lọc theo mảng hoặc đầu mối, xuất Excel.',
  ] },
  { href: '/tin-nhan', icon: 'chat', title: 'Tin nhắn', open: 'Mở Tin nhắn', points: [
    'Bấm nút tròn ở góc phải dưới (có ở mọi trang) để nhắn cho bất kỳ ai có tài khoản, 1-1 hoặc theo nhóm chat.',
    'Gửi tệp: kéo thả vào hội thoại hoặc bấm Gửi tệp (tối đa 50 MB mỗi tệp).',
    'Lưu vào không gian: bấm nút dưới tệp nhận được, chọn không gian, tệp vào thẳng mục Tài liệu, không phải tải xuống.',
    'Xin tài liệu: chọn sẵn không gian rồi gửi khung cho người kia; họ thả tệp vào là tệp tự lưu đúng chỗ và khung khóa lại.',
    'Chỉ người trong hội thoại đọc được tin và tệp trên web, quản trị cũng không.',
  ] },
  { href: '/nhom', icon: 'explore', title: 'Nhóm và Dự án', open: 'Mở Nhóm và Dự án', points: [
    'Mỗi nhóm có các thẻ Việc, Lịch, Tài liệu, Không gian, Thành viên.',
    'Thẻ Việc có sơ đồ theo nhánh ở trên, chi tiết từng đầu việc ở dưới; bấm Tạo cả sơ đồ để nhập nhiều nhánh, nhiều việc cùng lúc.',
    'Tài liệu: tải tệp (tối đa 50 MB) hoặc dán link; có thể đặt một thư mục Drive chung cho nhóm.',
    'Không gian sự kiện, việc chung: chỉ người tham gia thấy việc bên trong.',
    'Trưởng nhóm, Văn thư thêm thành viên bằng email trường.',
  ] },
  { href: '/soan-thao', icon: 'pen', title: 'Soạn thảo', open: 'Mở Soạn thảo', points: [
    'Rà soát thể thức văn bản hành chính theo Nghị định 30/2020/NĐ-CP.',
    'Template: điền các ô, tải file Word đã trình bày sẵn (đề nghị thanh toán, hợp đồng, cử đi công tác…).',
    'Chuyển Word, ảnh sang PDF; ghi chú và ghi âm cuộc họp nằm trên máy của bạn.',
  ] },
  { href: '/nghien-cuu', icon: 'research', title: 'Công cụ nghiên cứu', open: 'Mở Công cụ nghiên cứu', points: [
    'Thêm bài báo, sách, đề tài, luận án: web tạo sẵn khung các mục cần viết kèm hướng dẫn.',
    'Viết từng mục, đổi trạng thái, đặt hạn. Tra tạp chí, hội thảo ở thẻ Nơi nhận bài.',
    'Chỉ bạn xem được công trình của mình, quản trị cũng không xem được.',
  ] },
  { href: '/hanh-chinh', icon: 'steps', title: 'Hành chính', open: 'Mở Hành chính', points: [
    'Quy trình thủ tục hành chính, tài chính, nhân sự: làm gì, ai làm, hạn bao lâu, dùng biểu mẫu nào.',
    'Quy trình vẽ thành lưu đồ: bấm vào từng ô để mở chi tiết bước, hồ sơ cần có và biểu mẫu.',
    'Văn bản, biểu mẫu, liên hệ và các điều cần nhớ.',
    'Danh bạ cán bộ của Trường.',
  ] },
];

const PERSONAL: Guide[] = [
  { href: '/jira', icon: 'tasks', title: 'Jira của tôi', open: 'Mở Jira của tôi', points: [
    'Việc cần làm, worklog, sản phẩm đã nộp và báo cáo Excel lấy từ Jira của Trường.',
    'Báo cáo ngày: giờ đã log theo từng mã, phần còn thiếu so với 8 giờ, bản nháp báo cáo và mã có khả năng không đạt.',
    'Cảnh báo mã thiếu comment hoặc thiếu file sản phẩm, mã chưa chuyển người nhận.',
    'Số liệu chỉ đổi sau khi bạn bấm Cập nhật dữ liệu.',
  ] },
  { href: '/core', icon: 'folder', title: 'Thông tin CORE', open: 'Mở Thông tin CORE', points: [
    'Các học phần CORE bạn đã đăng ký và tiêu chuẩn TC1–TC4 của từng học phần.',
    'Gắn tài liệu học phần (đề cương, slide, giáo trình), chỉ bạn xem được.',
    'Xếp lịch nháp theo kỳ để kiểm tra trùng giờ trước khi chốt.',
  ] },
  { href: '/chi-so', icon: 'folder', title: 'Bộ chỉ số giảng viên', open: 'Mở Bộ chỉ số giảng viên', points: [
    'Tự theo dõi điểm tuần: báo cáo ngày, giờ log, mã đúng hạn, chấm công web tự tính; phần còn lại bạn nhập khi có người xác nhận.',
    'Phân nhóm mã Jira theo chỉ số và theo dõi điều kiện, năng lực trên lộ trình lên giảng viên. Chỉ bạn xem được.',
  ] },
  { href: '/nckh', icon: 'explore', title: 'Cổng NCKH', open: 'Mở Cổng NCKH', points: [
    'Dữ liệu nghiên cứu khoa học dùng chung, xem theo đơn vị.',
  ] },
  { href: '/thong-bao', icon: 'bell', title: 'Thông báo', open: 'Mở Thông báo', points: [
    'Việc được giao, việc đổi trạng thái, việc đến hạn và các lời nhắc.',
    'Số trên chuông gồm thông báo chưa đọc và việc cần xử lý.',
  ] },
  { href: '/tim', icon: 'search', title: 'Tìm kiếm', open: 'Mở Tìm kiếm', points: [
    'Gõ ít nhất 2 ký tự vào ô tìm ở đầu trang: tên cuộc họp, mã Jira, tài liệu, nhóm, việc hoặc tên người.',
  ] },
  { href: '/moi', icon: 'plus', title: 'Mời đồng nghiệp', open: 'Mở Mời đồng nghiệp', points: [
    'Chỉ mời được email @vnu.edu.vn. Lời mời có hạn 30 ngày.',
    'Người được mời vào trang web, nhập email trường để nhận thư đăng nhập.',
  ] },
];

const FAQ: { q: string; a: string }[] = [
  { q: 'Ai xem được việc và tài liệu của tôi?', a: 'Mỗi tài khoản chỉ thấy chi tiết của nhóm mình tham gia. Việc trong mục Cá nhân, trang Jira của tôi, Thông tin CORE và Chấm công chỉ bạn xem được. Trong một không gian sự kiện, chỉ người tham gia (và lãnh đạo, quản trị) thấy việc bên trong.' },
  { q: 'Tôi không sửa được một việc, vì sao?', a: 'Người được giao việc đổi được trạng thái và tiến độ. Sửa tên, hạn, mô tả hoặc người thực hiện cần quyền Sửa trong nhóm đó; hãy nhờ Trưởng nhóm hoặc Văn thư.' },
  { q: 'Tệp nặng quá không tải lên được?', a: 'Sản phẩm của việc nhận tệp tối đa 25 MB, tài liệu của nhóm tối đa 50 MB. Tệp lớn hơn hãy để trên Google Drive rồi dán link.' },
  { q: 'Cảnh báo trên trang Jira của tôi không mất dù đã xử lý trên Jira?', a: 'Trang này dùng dữ liệu của lần cập nhật gần nhất. Bấm Cập nhật dữ liệu để lấy trạng thái mới.' },
  { q: 'Làm sao thêm người vào nhóm?', a: 'Mở nhóm, vào thẻ Thành viên, bấm Mời hoặc thêm thành viên và nhập email trường. Người chưa có tài khoản thì mời ở trang Mời đồng nghiệp trước.' },
  { q: 'Tôi gặp lỗi hoặc muốn đề xuất tính năng?', a: 'Bấm Báo cáo lỗi / Đề xuất ở cuối thanh bên hoặc trong menu Tài khoản. Quản trị hệ thống nhận thông báo và phản hồi lại cho bạn.' },
];

function GuideCard({ g }: { g: Guide }) {
  return (
    <section className="card flex flex-col">
      <h3 className="flex items-center gap-2 font-semibold"><span className="text-brand-600 dark:text-brand-300"><Icon name={g.icon} /></span>{g.title}</h3>
      <ul className="mt-2 flex-1 list-disc space-y-1 pl-5 text-sm">
        {g.points.map((p) => <li key={p}>{p}</li>)}
      </ul>
      <div className="mt-3"><Link href={g.href} className="btn-secondary px-3 py-1.5 text-sm">{g.open}</Link></div>
    </section>
  );
}

export default function GuidePage() {
  return (
    <>
      <PageHead title="Hướng dẫn sử dụng" sub="Mỗi mục của hệ thống làm được gì và mở ở đâu. Trên điện thoại, các mục Soạn thảo, Hành chính và Hướng dẫn nằm trong menu Tài khoản." />

      <section className="card mb-6" aria-labelledby="hd-bat-dau">
        <h2 id="hd-bat-dau" className="text-lg font-semibold">Bắt đầu trong 4 bước</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {START.map((s, i) => (
            <li key={s.title} className="flex flex-col rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <div className="flex items-center gap-2 font-medium"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-600 dark:bg-brand-900 dark:text-brand-100">{i + 1}</span>{s.title}</div>
              <p className="mt-1 flex-1 text-sm muted">{s.text}</p>
              <Link href={s.href} className="mt-2 text-sm link">{s.open}</Link>
            </li>
          ))}
        </ol>
      </section>

      <h2 className="mb-3 text-lg font-semibold">Các mục trên thanh bên</h2>
      <div className="mb-6 grid gap-3 md:grid-cols-2">{MAIN.map((g) => <GuideCard key={g.href} g={g} />)}</div>

      <h2 className="mb-3 text-lg font-semibold">Trong menu Tài khoản và đầu trang</h2>
      <div className="mb-6 grid gap-3 md:grid-cols-2">{PERSONAL.map((g) => <GuideCard key={g.href} g={g} />)}</div>

      <section className="card" aria-labelledby="hd-hoi-dap">
        <h2 id="hd-hoi-dap" className="mb-2 text-lg font-semibold">Câu hỏi thường gặp</h2>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {FAQ.map((f) => (
            <details key={f.q} className="py-2.5">
              <summary className="cursor-pointer text-sm font-medium">{f.q}</summary>
              <p className="mt-1.5 text-sm muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
