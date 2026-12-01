import { z } from 'zod';
import type { Evidence } from '../rag/ranking.ts';

export const reference = z.object({ id: z.string().max(80), quote: z.string().min(20).max(400) });
const normalize = (text: string) => text.normalize('NFKC').replace(/\s+/g, ' ').trim();
export type Reference = z.infer<typeof reference>;

export function citations(evidence: Evidence[], references: Reference[]) {
  const lookup = new Map(evidence.map((item) => [item.id, item]));
  return references.map(({ id, quote }) => {
    const source = lookup.get(id);
    const excerpt = normalize(quote);
    if (!source || excerpt.length < 20 || !normalize(source.text).includes(excerpt)) return null;
    return { id, name: source.name, page: source.page, excerpt };
  });
}
