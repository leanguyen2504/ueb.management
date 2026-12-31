import { SectionTabs } from '@/components/PageHead';

export const NghienCuuTabs = ({ current }: { current: 'cong-trinh' | 'noi-nhan-bai' }) => (
  <SectionTabs current={current} tabs={[
    { key: 'cong-trinh', href: '/nghien-cuu', label: 'Công trình của tôi' },
    { key: 'noi-nhan-bai', href: '/nghien-cuu/noi-nhan-bai', label: 'Nơi nhận bài' },
    { key: 'nckh', href: '/nckh', label: 'Cổng NCKH' },
  ]} />
);
