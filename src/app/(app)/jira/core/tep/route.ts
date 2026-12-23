import type { NextRequest } from 'next/server';
import { serveStoredFile } from '@/lib/file-route';

// Mở tệp tài liệu học phần (trang Đăng ký CORE): chỉ chủ tài khoản nhận được link.
export const GET = (req: NextRequest) => serveStoredFile(req, 'core_course_files', 'core-files');
