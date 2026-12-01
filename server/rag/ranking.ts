export type Chunk = {
  id: string;
  page: number;
  offset: number;
  text: string;
};

export type Evidence = Chunk & {
  documentId: string;
  name: string;
};

export const terms = (text: string) =>
  (text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((term) => term.length > 2 && !stopWords.has(term));

const stopWords = new Set('the a an and are with for from that this how what when where which why does did can could should would were have has into about please explain compare describe'.split(' '));

export function bm25<T extends Chunk>(query: string, corpus: T[]) {
  const keywords = [...new Set(terms(query))];
  const documents = corpus.map((item) => ({ item, words: terms(item.text) }));
  const avgLength = documents.reduce((total, { words }) => total + words.length, 0) / (documents.length || 1) || 1;
  const frequencies = new Map(keywords.map((word) => [
    word, documents.filter(({ words }) => words.includes(word)).length,
  ]));
  const k1 = 1.2;
  const b = 0.75;
  return documents.map(({ item, words }) => {
    const counts = new Map<string, number>();
    for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
    const score = keywords.reduce((sum, word) => {
      const tf = counts.get(word) ?? 0;
      const df = frequencies.get(word) ?? 0;
      const idf = Math.log(1 + (documents.length - df + 0.5) / (df + 0.5));
      return sum + idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * words.length / avgLength));
    }, 0);
    return { item, score };
  }).filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id));
}

export function fuse(rankings: string[][], k = 60) {
  const scores = new Map<string, number>();
  for (const ranking of rankings) {
    [...new Set(ranking)].forEach((id, position) => {
      scores.set(id, (scores.get(id) ?? 0) + 1 / (k + position + 1));
    });
  }
  return [...scores].sort(([idA, a], [idB, b]) => b - a || idA.localeCompare(idB));
}

export function rerank(query: string, corpus: Evidence[], rankings: string[][], count: number) {
  const items = new Map(corpus.map((item) => [item.id, item]));
  const keywords = [...new Set(terms(query))];
  const scores = fuse(rankings).flatMap(([id, score]) => {
    const item = items.get(id);
    if (!item) return [];
    const words = new Set(terms(item.text));
    const matched = keywords.filter((word) => words.has(word)).length;
    return [{ item, score: score * (1 + 0.4 * matched / (keywords.length || 1)) }];
  });
  const seen = new Set<string>();
  return scores.sort((a, b) => b.score - a.score)
    .filter(({ item }) => {
      const key = item.text.toLowerCase().replace(/\s+/g, ' ').trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, count).map(({ item }) => item);
}
