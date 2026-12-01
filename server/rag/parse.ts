import { Worker } from 'node:worker_threads';
import { join } from 'node:path';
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
  return new Promise((resolve, reject) => {
    const worker = new Worker(join(__dirname, 'pdf-worker.js'), {
      execArgv: [], workerData: { bytes, maxPages: MAX_PAGES, maxText: MAX_TEXT },
      resourceLimits: { maxOldGenerationSizeMb: 80, maxYoungGenerationSizeMb: 16 },
    });
    const fail = () => reject(new ApiError(422, 'invalid_pdf', 'Could not extract text from this PDF. Use a smaller, text-based PDF.'));
    const timer = setTimeout(() => { fail(); void worker.terminate(); }, PARSE_TIMEOUT_MS);
    worker.once('message', (result) => {
      if (result.code === 'limit') reject(new ApiError(413, 'pdf_limit', 'Use a PDF with at most 30 pages and 58,000 characters.'));
      else if (result.pages) resolve(result.pages);
      else fail();
    });
    worker.once('error', fail);
    worker.once('exit', () => { clearTimeout(timer); fail(); });
  });
}
