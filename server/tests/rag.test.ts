import { describe, expect, it, vi } from 'vitest';
import { classify, makeWorkflow } from '../agents/workflows.ts';
import { citations } from '../agents/citations.ts';
import { RunBudget } from '../ai/provider.ts';
import { scopedKey } from '../infra/cache.ts';
import { generationId } from '../infra/jobs.ts';
import { chunkPages } from '../rag/chunking.ts';
import { parseDocument } from '../rag/parse.ts';
import { bm25, fuse } from '../rag/ranking.ts';
import { scopeFilter } from '../rag/vectors.ts';
import { educationalPdf } from './fixtures.ts';

const scope = { owner: 'first-user', courseId: 'course1' };
const evidence = { id: 'source-1', text: 'A queue delivers the oldest waiting item first under FIFO scheduling.', name: 'Queues.pdf', documentId: 'd1', offset: 0, page: 2 };

describe('documents and retrieval', () => {
  it('extracts and retains PDF page provenance', async () => {
    const pages = await parseDocument('notes.pdf', educationalPdf(['First educational page', evidence.text]));
    const chunks = await chunkPages(pages, 'revision');
    expect(chunks.map(({ page }) => page)).toEqual([1, 2]);
    expect(chunks[1].text).toBe(evidence.text);
    expect(chunks[1].id).not.toBe((await chunkPages(pages, 'next'))[1].id);
  });
  it('keeps structure and caps chunk size', async () => {
    const text = `# Queues\n${'Queue processing starts with the oldest waiting item. '.repeat(70)}\n\n## Stacks\nLast in first out.`;
    const chunks = await chunkPages([{ page: 4, text }], 'revision');
    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks.every((chunk) => chunk.page === 4 && chunk.text.length <= 850)).toBe(true);
  });
  it('rejects mislabeled and invalid UTF-8 files', async () => {
    await expect(parseDocument('notes.pdf', Buffer.from('not a PDF'))).rejects.toMatchObject({ status: 415 });
    await expect(parseDocument('notes.txt', Buffer.from([0xff]))).rejects.toMatchObject({ status: 415 });
  });
  it('ranks terms with BM25 and fuses shared hits', () => {
    expect(bm25('FIFO queue', [evidence, { ...evidence, id: 's2', text: 'Reefs grow in warm oceans.' }])[0].item.id).toBe(evidence.id);
    expect(fuse([['a', 'b', 'b'], ['c', 'b']])[0][0]).toBe('b');
  });
  it('requires both owner and course in Qdrant', () => {
    expect(scopeFilter(scope).must).toEqual([
      { key: 'owner', match: { value: scope.owner } },
      { key: 'courseId', match: { value: scope.courseId } },
    ]);
  });
  it('isolates cache keys and versioned job identities', () => {
    const other = { ...scope, owner: 'other' };
    expect(scopedKey('embedding', scope, 'v1', evidence.text)).not.toBe(scopedKey('embedding', other, 'v1', evidence.text));
    expect(scopedKey('retrieval', scope, 'v1', 'x')).not.toBe(scopedKey('retrieval', scope, 'v2', 'x'));
    expect(generationId(scope, 'Queues', 'v1')).toBe(generationId(scope, 'Queues ', 'v1'));
    expect(generationId(scope, 'Queues', 'v1')).not.toBe(generationId(other, 'Queues', 'v1'));
    expect(generationId(scope, 'Queues', 'v1')).not.toBe(generationId(scope, 'Queues', 'v2'));
  });
});

describe('grounded graph', () => {
  it('routes intent to specialized paths', () => {
    expect(classify('Generate a quiz on queues.')).toBe('quiz');
    expect(classify('What is my next lesson?')).toBe('study_plan');
    expect(classify('How does FIFO work?')).toBe('question');
  });
  it('rejects unknown sources and invented quotes', () => {
    const quote = 'oldest waiting item first';
    expect(citations([evidence], [{ id: evidence.id, quote }])[0]?.page).toBe(2);
    expect(citations([evidence], [{ id: 'unseen', quote }, { id: evidence.id, quote: 'All queues guarantee permanent storage.' }])).toEqual([null, null]);
  });
  it('rewrites an insufficient query once and returns a verified citation', async () => {
    const search = vi.fn().mockResolvedValueOnce({ evidence: [] }).mockResolvedValueOnce({ evidence: [evidence] });
    const structured = vi.fn().mockResolvedValueOnce({ query: 'FIFO oldest waiting queue' })
      .mockResolvedValueOnce({ claims: [{ text: 'FIFO delivers the oldest item first.', sources: [{ id: evidence.id, quote: 'oldest waiting item first' }] }] })
      .mockResolvedValueOnce({ supported: true });
    const graph = makeWorkflow('tutor', {
      structured,
      scopedTools: (() => ({ search: { invoke: search } })) as unknown as NonNullable<Parameters<typeof makeWorkflow>[1]>['scopedTools'],
    });
    const run = await graph.invoke({ input: { query: 'How are customers served?', scope }, budget: new RunBudget(), evidence: [], searches: 0, revisions: 0, feedback: '' });
    expect(search.mock.calls.map(([options]) => options.strategy)).toEqual(['hybrid', 'lexical']);
    expect(run.result?.reply).toMatch(/oldest item/);
    expect(run.result?.citations[0].id).toBe(evidence.id);
  });
});
