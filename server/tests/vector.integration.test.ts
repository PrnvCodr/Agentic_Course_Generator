import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { findVectors, putVectors, removeVectors } from '../rag/vectors.ts';

it.skipIf(!process.env.TEST_QDRANT_URL)('persists dense vectors and filters each owner, course and index version in Qdrant', async () => {
  vi.stubEnv('QDRANT_URL', process.env.TEST_QDRANT_URL);
  const scope = { owner: randomUUID(), courseId: randomUUID() };
  const other = { owner: randomUUID(), courseId: scope.courseId };
  const version = randomUUID();
  const point = { id: randomUUID(), vector: [1, ...Array<number>(383).fill(0)] };
  const otherPoint = { ...point, id: randomUUID() };
  try {
    await putVectors(scope, 'test-doc', version, [point]);
    await putVectors(other, 'test-doc', version, [otherPoint]);
    expect(await findVectors(scope, [version], point.vector)).toEqual([point.id]);
    expect(await findVectors(other, [version], point.vector)).toEqual([otherPoint.id]);
    expect(await findVectors({ ...scope, courseId: 'elsewhere' }, [version], point.vector)).toEqual([]);
    expect(await findVectors(scope, ['obsolete-version'], point.vector)).toEqual([]);
  } finally {
    await removeVectors(scope, 'test-doc');
    await removeVectors(other, 'test-doc');
    vi.unstubAllEnvs();
  }
}, 20000);
