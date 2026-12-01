import { ApiError } from '../ai/provider.ts';
import { MAX_TEXT } from './chunking.ts';
import type { Page } from './chunking.ts';

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_PAGES = 30;
const PARSE_TIMEOUT_MS = 10000;

export function fileType(name: string, bytes: Buffer) {
  const suffix = name.toLowerCase().split('.').at(-1);
  const pdf = bytes.subarray(0, 5).toString() === '%PDF-';
  if (suffix === 'pdf' && pdf) return 'pdf';
  if (!pdf && (suffix === 'txt' || suffix === 'md' || suffix === 'markdown') && !bytes.includes(0)) return 'text';
  throw new ApiError(415, 'unsupported_upload', 'Upload a valid PDF, UTF-8 TXT, or Markdown file.');
}

export async function parseDocument(name: string, bytes: Buffer): Promise<Page[]> {
  const type = fileType(name, bytes);
  if (type === 'text') {
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      if (text.length > MAX_TEXT) throw new ApiError(413, 'text_limit', 'This document has too much text. Split it into smaller files.');
      return [{ page: 1, text }];
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(415, 'invalid_encoding', 'The document must contain valid UTF-8 text.');
    }
  }
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({
    data: new Uint8Array(bytes),
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
    stopAtErrors: true,
    maxImageSize: 4_000_000,
    verbosity: 0,
  });
  const timer = setTimeout(() => { void task.destroy().catch(() => {}); }, PARSE_TIMEOUT_MS);
  try {
    const pdf = await task.promise;
    if (pdf.numPages > MAX_PAGES) throw new ApiError(413, 'page_limit', `Use PDFs with at most ${MAX_PAGES} pages.`);
    const pages: Page[] = [];
    let total = 0;
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      const content = await page.getTextContent();
      const text = content.items.map((item) => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim();
      total += text.length;
      if (total > MAX_TEXT) throw new ApiError(413, 'text_limit', 'This PDF has too much text. Split it into smaller files.');
      if (text) pages.push({ page: index, text });
      page.cleanup();
    }
    return pages;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(422, 'invalid_pdf', 'Could not extract text from this PDF. Use a smaller, text-based PDF.');
  } finally {
    clearTimeout(timer);
    await task.destroy().catch(() => {});
  }
}
