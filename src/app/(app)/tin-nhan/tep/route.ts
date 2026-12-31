import type { NextRequest } from 'next/server';
import { serveStoredFile } from '@/lib/file-route';

// Mở tệp gửi trong tin nhắn: chỉ người trong hội thoại nhận được link.
export const GET = (req: NextRequest) => serveStoredFile(req, 'chat_messages', 'chat-files');
