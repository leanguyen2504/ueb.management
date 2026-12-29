// Logo chính thức của Trường (khiên đỏ VNU - UEB 1974), dùng chung tệp với bộ slide. Đặt chiều cao bằng className.
export function UebLogo({ className = 'h-11' }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/ueb-slide/logo.png" alt="Logo UEB" width={480} height={593} className={`${className} w-auto shrink-0`} />;
}
