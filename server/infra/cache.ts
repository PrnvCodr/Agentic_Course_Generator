import { createHash, randomUUID } from 'node:crypto';
import Redis from 'ioredis';
import { ApiError, models } from '../ai/provider.ts';
import type { Scope } from '../rag/vectors.ts';

let redis: Redis | undefined;
const active = new Set<string>();
const unlock = 'if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) end';

function client() {
  if (!process.env.REDIS_URL) return undefined;
  if (!redis) {
    redis = new Redis(process.env.REDIS_URL, {
      lazyConnect: true, enableOfflineQueue: false, maxRetriesPerRequest: 0,
      connectTimeout: 2500, commandTimeout: 2500,
      retryStrategy: (attempt) => Math.min(attempt * 1000, 30000),
    });
    redis.on('error', () => {});
    if (process.env.NODE_ENV === 'production') redis.once('ready', () => console.info('[Cache] Redis connected'));
    void redis.connect().catch(() => {});
  }
  return redis.status === 'ready' ? redis : undefined;
}

export const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const scopedKey = (name: string, scope: Scope, revision: string, input: unknown) =>
  `ttl:v1:${name}:${digest([scope.owner, scope.courseId, models(), revision, input])}`;

export async function cached<T>(key: string, seconds: number, run: () => Promise<T>, dedupe = false): Promise<T> {
  const storage = client();
  const payload = await storage?.get(key).catch(() => null);
  if (payload) {
    try { return JSON.parse(payload) as T; } catch { /* Invalid cache entries are replaced. */ }
  }
  const lock = `${key}:lock`;
  const claim = randomUUID();
  let held = false;
  if (dedupe) {
    if (active.has(key)) throw new ApiError(409, 'duplicate_request', 'An identical request is already running.');
    active.add(key);
  }
  try {
    if (dedupe) {
      const acquired = await storage?.set(lock, claim, 'EX', 180, 'NX').catch(() => undefined);
      held = acquired === 'OK';
      if (acquired === null) throw new ApiError(409, 'duplicate_request', 'An identical request is already running.');
    }
    const result = await run();
    await storage?.setex(key, seconds, JSON.stringify(result)).catch(() => undefined);
    return result;
  } finally {
    if (dedupe) active.delete(key);
    if (held) await storage?.eval(unlock, 1, lock, claim).catch(() => undefined);
  }
}

export function closeCache() {
  redis?.disconnect();
}

const minuteWindow = 'local n = redis.call("incr", KEYS[1]); if n == 1 then redis.call("expire", KEYS[1], 65) end; return n';

export async function withinUserRate(owner: string, max: number) {
  const minute = Math.floor(Date.now() / 60000);
  const key = `ttl:v1:ai-rate:${digest(owner)}:${minute}`;
  const count = await client()?.eval(minuteWindow, 1, key).catch(() => undefined);
  return typeof count !== 'number' || count <= max;
}

export function warmCache() {
  client();
}
