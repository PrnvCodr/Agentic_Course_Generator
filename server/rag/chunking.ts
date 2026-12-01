import { createHash } from 'node:crypto';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import type { Chunk } from './ranking.ts';

export const MAX_CHUNKS = 80;
export const MAX_TEXT = 58_000;
export type Page = { page: number; text: string };

export function pointId(value: string) {
  const hex = createHash('sha256').update(value).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export async function chunkPages(pages: Page[], version: string): Promise<Chunk[]> {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 850, chunkOverlap: 100,
    separators: ['\n# ', '\n## ', '\n### ', '\n\n', '\n', '. ', ' ', ''],
  });
  const chunks: Chunk[] = [];
  for (const { page, text } of pages) {
    let cursor = 0;
    for (const part of await splitter.splitText(text)) {
      const offset = text.indexOf(part, cursor);
      cursor = offset < 0 ? cursor : offset + 1;
      if (part.trim()) chunks.push({
        id: pointId(`${version}:${page}:${chunks.length}`), page, offset, text: part.trim(),
      });
    }
  }
  return chunks;
}
