// Nhãn cho biết ai xem được phần thông tin này. Dùng cùng một câu ở mọi nơi để người dùng nhận ra ngay.
export function AiThay({ rieng, children }: { rieng?: boolean; children?: React.ReactNode }) {
  return (
    <span className={`inline-flex w-fit items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${rieng
      ? 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300' : 'bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300'}`}>
      <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {rieng ? <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>
          : <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></>}
      </svg>
      {children ?? (rieng ? 'Chỉ mình bạn thấy' : 'Đồng nghiệp xem được')}
    </span>
  );
}
