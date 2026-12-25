import { SectionTabs } from '@/components/PageHead';

export function CoreTabs({ current }: { current: 'dang-ky' | 'tkb' }) {
  return (
    <SectionTabs current={current} tabs={[
      { key: 'dang-ky', href: '/core', label: 'Đăng ký CORE' },
      { key: 'tkb', href: '/core/tkb', label: 'Xếp lịch nháp theo kỳ' },
    ]} />
  );
}
