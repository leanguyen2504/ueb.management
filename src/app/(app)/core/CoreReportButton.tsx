'use client';

// Nút tải báo cáo Đăng ký CORE nhiều trang tính (Tổng quan, CORE 1/2/3) để gửi các thầy cô trong khoa.
import { buildCoreReport, type ReportReg } from '@/lib/core-report';
import { buildXlsx, XLSX_MIME } from '@/lib/xlsx';

export function CoreReportButton({ regs, teacher }: { regs: ReportReg[]; teacher: string }) {
  const download = () => {
    const bytes = buildXlsx(buildCoreReport(regs, { teacher }));
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: XLSX_MIME }));
    const a = document.createElement('a');
    a.href = url;
    const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
    a.download = `Bao-cao-dang-ky-CORE-${day}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <button type="button" className="btn-secondary" onClick={download} disabled={!regs.length}
      title="Tổng quan và danh sách CORE 1, CORE 2, CORE 3 theo bộ môn phụ trách, kèm tiêu chuẩn TC1–TC4">
      Tải báo cáo Excel
    </button>
  );
}
