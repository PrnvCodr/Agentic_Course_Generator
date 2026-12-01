import { randomUUID } from 'node:crypto';
import { Queue, Worker, UnrecoverableError } from 'bullmq';
import type { Job } from 'bullmq';
import CourseGeneration from '../models/CourseGeneration.js';
import KnowledgeDocument from '../models/KnowledgeDocument.js';
import { ApiError } from '../ai/provider.ts';
import { indexDocument, ownedCourse } from '../rag/documents.ts';
import type { Scope } from '../rag/vectors.ts';
import { documentRevision } from '../agents/tutoring.ts';
import { runWorkflow } from '../agents/workflows.ts';
import { digest, scopedKey } from './cache.ts';

type IndexData = { type: 'index'; scope: Scope; documentId: string; version: string };
type CourseData = { type: 'course'; scope: Scope; id: string; runId: string };
type Payload = IndexData | CourseData;

export const queueEnabled = () => process.env.QUEUE_ENABLED === '1' && Boolean(process.env.REDIS_URL);
const queueName = 'text-to-learn-v1';
let queue: Queue<Payload> | undefined;
let worker: Worker<Payload> | undefined;
let active = false;
const cancellations = new Map<string, AbortController>();

export function generationId(scope: Scope, topic: string, version: string) {
  return digest(scopedKey('course', scope, version, topic.trim().normalize('NFKC')));
}

function connection() {
  const url = new URL(process.env.REDIS_URL!);
  return {
    host: url.hostname, port: Number(url.port || 6379),
    username: decodeURIComponent(url.username) || undefined,
    password: decodeURIComponent(url.password) || undefined,
    db: Number(url.pathname.slice(1) || 0),
    tls: url.protocol === 'rediss:' ? { servername: url.hostname } : undefined,
    connectTimeout: 4000,
  };
}

function getQueue() {
  if (queue) return queue;
  queue = new Queue<Payload>(queueName, {
    connection: { ...connection(), maxRetriesPerRequest: 0, enableOfflineQueue: false, commandTimeout: 5000, retryStrategy: (n: number) => n < 3 ? n * 250 : null },
    defaultJobOptions: { removeOnComplete: true, removeOnFail: { age: 86400, count: 50 } },
  });
  queue.on('error', handleError);
  return queue;
}
function handleError() { console.warn('[Jobs] Queue connection unavailable'); }

export async function processJob(payload: Payload, job?: Job<Payload>) {
  if (payload.type === 'index') {
    const { scope, documentId, version } = payload;
    try {
      await indexDocument(scope, documentId, version, async (progress) => { await job?.updateProgress(progress); }, Boolean(job));
    } catch (error) {
      if (error instanceof ApiError && error.status < 500) throw new UnrecoverableError(error.message);
      throw new Error('Document indexing failed.');
    }
    return;
  }
  const { id, scope, runId } = payload;
  const key = { _id: id, ...scope, runId };
  const record = await CourseGeneration.findOneAndUpdate({ ...key, status: 'queued' }, { status: 'running' });
  if (!record) return;
  const abort = new AbortController();
  cancellations.set(id, abort);
  const timeout = setTimeout(() => abort.abort(), 90000);
  const timeline: { agent: string; detail: string }[] = [];
  const interval = setInterval(() => {
    void CourseGeneration.exists({ ...key, status: 'running' }).then((stillRunning) => {
      if (!stillRunning) abort.abort();
    }).catch(() => {});
  }, 3000);
  try {
    const result = await runWorkflow('course', {
      query: record.topic, scope, signal: abort.signal,
      status: (agent, detail) => {
        timeline.push({ agent, detail });
        void CourseGeneration.updateOne({ ...key, status: 'running' }, {
          $push: { timeline: { agent, detail } },
        }).catch(() => {});
      },
    });
    if (!result.course) throw new ApiError(422, 'insufficient_evidence', result.reply);
    await CourseGeneration.updateOne({ ...key, status: 'running' }, {
      status: 'completed', course: result.course, usage: result.usage, timeline,
    });
  } catch (error) {
    await CourseGeneration.updateOne({ ...key, status: 'running' }, {
      status: 'failed',
      code: error instanceof ApiError ? error.code : 'job_failed',
      error: error instanceof ApiError ? error.message : 'Course generation was interrupted.',
      timeline,
    });
  } finally {
    clearTimeout(timeout);
    clearInterval(interval);
    cancellations.delete(id);
  }
}

export async function dispatch(payload: Payload) {
  if (queueEnabled()) {
    const api = getQueue();
    await api.waitUntilReady();
    const id = payload.type === 'index' ? `${payload.documentId}-${payload.version}` : `${payload.id}-${payload.runId}`;
    await api.add(payload.type, payload, {
      jobId: id, attempts: payload.type === 'index' ? 2 : 1, backoff: { type: 'fixed', delay: 2500 },
    });
    return;
  }
  if (active) throw new ApiError(429, 'worker_busy', 'The server is busy. Retry shortly.');
  active = true;
  try {
    await processJob(payload);
  } finally {
    active = false;
  }
}

export async function dispatchDocument(scope: Scope, documentId: string, version: string) {
  try {
    await dispatch({ type: 'index', scope, documentId, version });
  } catch (error) {
    await KnowledgeDocument.updateOne({ ...scope, _id: documentId, version, status: 'queued' }, {
      status: 'failed', failure: 'Could not start indexing. Re-index to retry.',
    });
    if (error instanceof ApiError) throw error;
    if (queueEnabled()) throw new ApiError(503, 'queue_unavailable', 'Indexing is temporarily unavailable.');
  }
}

export async function createGeneration(scope: Scope, topic: string) {
  await ownedCourse(scope);
  const version = await documentRevision(scope);
  if (!version) throw new ApiError(422, 'no_ready_documents', 'Index at least one document first.');
  const id = generationId(scope, topic, version);
  const key = { _id: id, ...scope };
  const existing = await CourseGeneration.findOne(key).lean();
  if (existing && !['failed', 'cancelled'].includes(existing.status ?? '')) return existing;
  const runId = randomUUID();
  try {
    const created = await CourseGeneration.findOneAndUpdate(
      { ...key, status: { $in: ['failed', 'cancelled'] } },
      {
        $setOnInsert: { topic, revision: version }, $set: { status: 'queued', runId, timeline: [], expiresAt: new Date(Date.now() + 86400000) },
        $unset: { course: 1, error: 1, code: 1 },
      },
      { upsert: true, new: true },
    );
    await dispatch({ type: 'course', scope, id, runId });
    return queueEnabled() ? created : CourseGeneration.findOne(key).lean();
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return CourseGeneration.findOne(key).lean();
    await CourseGeneration.updateOne({ ...key, runId, status: 'queued' }, { status: 'failed', error: 'Could not start generation.' });
    if (error instanceof ApiError) throw error;
    throw new ApiError(503, 'queue_unavailable', 'Course generation is temporarily unavailable.');
  }
}

export async function findGeneration(scope: Scope, id: string) {
  await ownedCourse(scope);
  const key = { _id: id, ...scope };
  await CourseGeneration.updateOne(
    { ...key, status: { $in: ['queued', 'running'] }, updatedAt: { $lt: new Date(Date.now() - 600000) } },
    { status: 'failed', error: 'The job timed out. Start generation again.' },
  );
  const result = await CourseGeneration.findOne(key).lean();
  if (!result) throw new ApiError(404, 'job_not_found', 'Generation job not found.');
  return result;
}

export async function cancelGeneration(scope: Scope, id: string) {
  await findGeneration(scope, id);
  const outcome = await CourseGeneration.updateOne({ _id: id, ...scope, status: { $in: ['queued', 'running'] } }, { status: 'cancelled' });
  if (outcome.modifiedCount) cancellations.get(id)?.abort();
}

export function startWorker() {
  if (!queueEnabled() || worker) return;
  worker = new Worker<Payload>(queueName, (job) => processJob(job.data, job), {
    connection: { ...connection(), maxRetriesPerRequest: null },
    concurrency: 1, lockDuration: 120000, drainDelay: 30, stalledInterval: 120000,
  });
  worker.on('error', handleError);
}

export async function closeJobs() {
  for (const abort of cancellations.values()) abort.abort();
  await Promise.all([worker?.close(), queue?.close()]);
}
