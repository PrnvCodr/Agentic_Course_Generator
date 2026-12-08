import { createServer } from 'node:http';
import { createHmac, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { educationalPdf } from './fixtures.ts';

const require = createRequire(import.meta.url);
require('tsx/cjs');
const app = require('../server.js');
const testMongo = process.env.TEST_MONGO_URI;

it('serves health and rejects live, document and private course requests from guests', async () => {
  await request(app).get('/health').expect(200, { status: 'ok' });
  await request(app).post('/api/generate-course').send({ topic: 'Queues' }).expect(401);
  await request(app).post('/api/billing/checkout').send({ amount: 1 }).expect(401);
  await request(app).get('/api/courses').set('X-Demo-Mode', '1').expect(401);
  await request(app).get('/api/courses/000000000000000000000001/documents').expect(401);
  await request(app).post('/api/generate-course').set('X-Demo-Mode', '1').send({ topic: 'Queues' }).expect(200);
  const sse = await request(app).post('/api/tutor').set('X-Demo-Mode', '1').set('Accept', 'text/event-stream').send({ question: 'What is a queue?' }).expect(200);
  expect(sse.headers['content-type']).toMatch(/text\/event-stream/);
  expect(sse.text).toMatch(/event: delta/);
  expect(sse.text).toMatch(/event: result/);
});

it('permits only configured browser origins', async () => {
  const allowed = await request(app).options('/api/tutor').set('Origin', 'http://localhost:5173').set('Access-Control-Request-Method', 'POST');
  const denied = await request(app).options('/api/tutor').set('Origin', 'https://another-tenant.vercel.app').set('Access-Control-Request-Method', 'POST');
  expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  expect(denied.headers['access-control-allow-origin']).toBeUndefined();
});

describe.skipIf(!testMongo)('JWT, storage and workflow integration', () => {
  let issuerServer: ReturnType<typeof createServer>;
  let ownerToken = '';
  let strangerToken = '';
  const audience = 'https://text-to-learn.integration.test';
  const fixtureText = 'A FIFO queue delivers the oldest waiting item first. Items enter at the tail and leave at the head.';
  let providerCalls = 0;
  let insufficientCredits = false;

  beforeAll(async () => {
    await mongoose.connect(testMongo!, { dbName: `ttl_ci_${randomUUID().replace(/-/g, '')}`, maxPoolSize: 5 });
    const keys = await generateKeyPair('RS256');
    const jwk = { ...(await exportJWK(keys.publicKey)), kid: 'local-test', alg: 'RS256', use: 'sig' };
    let issuer = '';
    issuerServer = createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(req.url === '/jwks' ? { keys: [jwk] } : { issuer, jwks_uri: issuer + 'jwks' }));
    });
    issuerServer.listen(0, '127.0.0.1');
    await once(issuerServer, 'listening');
    const address = issuerServer.address();
    if (!address || typeof address === 'string') throw new Error('Local test issuer is unavailable');
    issuer = `http://127.0.0.1:${address.port}/`;
    vi.stubEnv('AUTH0_ISSUER_BASE_URL', issuer);
    vi.stubEnv('AUTH0_AUDIENCE', audience);
    vi.stubEnv('AICREDITS_API_KEY', 'integration-placeholder');
    const hybrid = process.env.TEST_EMBEDDING_LOCAL === '1' && process.env.TEST_QDRANT_URL;
    vi.stubEnv('EMBEDDING_MODE', hybrid ? 'local' : 'lexical');
    if (hybrid) vi.stubEnv('QDRANT_URL', process.env.TEST_QDRANT_URL);
    if (process.env.TEST_REDIS_URL) {
      vi.stubEnv('REDIS_URL', process.env.TEST_REDIS_URL);
      vi.stubEnv('QUEUE_ENABLED', '1');
      require('../infra/jobs.ts').startWorker();
    }
    const token = (sub: string) => new SignJWT({ sub }).setProtectedHeader({ alg: 'RS256', kid: 'local-test' })
      .setIssuedAt().setIssuer(issuer).setAudience(audience).setExpirationTime('10m').sign(keys.privateKey);
    ownerToken = await token('auth0|owner');
    strangerToken = await token('auth0|stranger');

    const nativeFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      if (!String(input).startsWith('https://api.aicredits.in/')) return nativeFetch(input, init);
      providerCalls++;
      if (insufficientCredits) return Response.json({ error: { message: 'private upstream details' } }, { status: 402 });
      const { messages, stream } = JSON.parse(String(init?.body));
      const [prompt, data] = messages;
      const args = JSON.parse(data.content);
      const source = args.evidence?.[0];
      const sources = source ? [{ id: source.id, quote: 'delivers the oldest waiting item first' }] : [];
      let output: unknown;
      if (prompt.content.includes('Create a course')) {
        output = { title: 'Queues', description: 'Study FIFO.', tags: ['Queue'], modules: [{ title: 'FIFO', lessons: ['First in, first out'] }], sources };
      } else if (prompt.content.includes('Check that the evidence')) {
        output = { supported: true };
      } else if (prompt.content.includes('Translate')) {
        output = 'Queue mein oldest item first jata hai.';
      } else {
        output = { claims: [{ text: 'FIFO delivers the oldest waiting item first.', sources }] };
      }
      const content = typeof output === 'string' ? output : JSON.stringify(output);
      if (stream) {
        const frame = { choices: [{ delta: { content }, finish_reason: 'stop' }], usage: { prompt_tokens: 80, completion_tokens: 35 } };
        return new Response(`data: ${JSON.stringify(frame)}\n\ndata: [DONE]\n\n`, { headers: { 'Content-Type': 'text/event-stream' } });
      }
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content } }], usage: { prompt_tokens: 80, completion_tokens: 35 } });
    });
  });

  afterAll(async () => {
    await require('../infra/jobs.ts').closeJobs();
    require('../infra/cache.ts').closeCache();
    if (issuerServer) await new Promise<void>((resolve) => issuerServer.close(() => resolve()));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('indexes PDF, deduplicates generation, streams verified tutor evidence and isolates Mongo records', async () => {
    const owner = { Authorization: `Bearer ${ownerToken}` };
    const other = { Authorization: `Bearer ${strangerToken}` };
    const draft = await request(app).post('/api/courses/workspaces').set(owner).send({ topic: 'FIFO queues' }).expect(201);
    const id = draft.body.course._id;
    const prefix = `/api/courses/${id}`;
    await request(app).get(prefix).set(other).expect(404);
    await request(app).post(`${prefix}/documents`).set(other).attach('file', Buffer.from('isolated fixture'), 'notes.txt').expect(404);
    const pdf = educationalPdf([fixtureText]);
    const first = await request(app).post(`${prefix}/documents`).set(owner).attach('file', pdf, 'Queues.pdf').expect(201);
    const same = await request(app).post(`${prefix}/documents`).set(owner).attach('file', pdf, 'Copy.pdf').expect(200);
    expect(same.body.document.id).toBe(first.body.document.id);
    const waitFor = async (read: () => Promise<string>, accepted: string) => {
      let current = await read();
      for (let count = 0; current !== accepted && count < 35; count++) {
        if (current === 'failed') throw new Error('Background job failed.');
        await new Promise((resolve) => setTimeout(resolve, 200));
        current = await read();
      }
      expect(current).toBe(accepted);
    };
    await waitFor(async () => (await request(app).get(`${prefix}/documents`).set(owner).expect(200)).body.documents[0].status, 'ready');
    const indexed = await request(app).get(`${prefix}/documents`).set(owner).expect(200);
    expect(indexed.body.documents[0].progress).toBe(100);
    expect(indexed.body.documents[0].mode).toBe(process.env.TEST_EMBEDDING_LOCAL === '1' && process.env.TEST_QDRANT_URL ? 'hybrid' : 'lexical');
    const generated = await request(app).post(`${prefix}/generation`).set(owner).send({ topic: 'FIFO queues' }).expect(202);
    const jobId = generated.body.job.id;
    await waitFor(async () => (await request(app).get(`${prefix}/generation/${jobId}`).set(owner).expect(200)).body.job.status, 'completed');
    const calls = providerCalls;
    const duplicate = await request(app).post(`${prefix}/generation`).set(owner).send({ topic: 'FIFO queues' }).expect(202);
    expect(duplicate.body.job.id).toBe(jobId);
    expect(providerCalls).toBe(calls);
    await request(app).get(`${prefix}/generation/${jobId}`).set(other).expect(404);

    const saved = await request(app).put(`${prefix}/curriculum`).set(owner).send({ jobId }).expect(200);
    expect(saved.body.course.citations[0]).toMatchObject({ name: 'Queues.pdf', page: 1 });

    const tutor = await request(app).post('/api/tutor').set(owner).set('Accept', 'text/event-stream').send({ courseId: id, question: 'What does the FIFO queue deliver first?' }).expect(200);
    expect(tutor.text).toContain('event: status');
    expect(tutor.text).toContain('event: delta');
    expect(tutor.text).toContain('Queues.pdf');
    expect(tutor.text).toContain('delivers the oldest waiting item first');
    await request(app).get(`${prefix}/memory`).set(other).expect(404);
    const memory = await request(app).get(`${prefix}/memory`).set(owner).expect(200);
    expect(memory.body.turns).toHaveLength(1);
    await request(app).delete(`${prefix}/memory`).set(owner).expect(204);
    const cleared = await request(app).get(`${prefix}/memory`).set(owner).expect(200);
    expect(cleared.body.turns).toHaveLength(0);

    await request(app).put(`/api/progress/${id}`).set(owner).send({ completedLessons: ['0-0'], quizScores: { '0-0': { correct: 1, total: 3 } } }).expect(200);
    await request(app).get(`/api/progress/${id}`).set(other).expect(404);
    const progress = await request(app).get(`/api/progress/${id}`).set(owner).expect(200);
    expect(progress.body.progress.completedLessons).toEqual(['0-0']);
    await request(app).delete(`${prefix}/documents/${first.body.document.id}`).set(owner).expect(204);
  }, 20000);

  it('returns safe errors for insufficient credits and enforces the per-user daily request limit', async () => {
    vi.stubEnv('AI_DAILY_REQUESTS_PER_USER', '1');
    insufficientCredits = true;
    const auth = { Authorization: `Bearer ${strangerToken}` };
    const error = await request(app).post('/api/tts').set(auth).send({ text: 'The queue serves its oldest item first.' }).expect(503);
    expect(error.body.code).toBe('insufficient_credits');
    expect(JSON.stringify(error.body)).not.toContain('private upstream');
    await request(app).post('/api/tts').set(auth).send({ text: 'Try another translation.' }).expect(429);
    insufficientCredits = false;
  });

  it('grants an account-bound pass only after a verified full payment and handles webhook retries', async () => {
    vi.stubEnv('BILLING_MODE', 'test');
    vi.stubEnv('BILLING_PRICE_PAISE', '29900');
    vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_example');
    vi.stubEnv('RAZORPAY_KEY_SECRET', 'test-key');
    vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'test-webhook');
    vi.stubEnv('AI_DAILY_REQUESTS_PER_USER', '12');
    const owner = { Authorization: `Bearer ${ownerToken}` };
    const other = { Authorization: `Bearer ${strangerToken}` };
    const originalFetch = globalThis.fetch;
    const links = new Map<string, Record<string, unknown>>();
    vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const base = 'https://api.razorpay.com/v1/payment_links';
      if (String(input) === base && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        expect(body).toMatchObject({ amount: 29900, currency: 'INR', accept_partial: false });
        const id = 'plink_CoursePass' + links.size;
        const link = { ...body, id, short_url: 'https://rzp.io/rzp/' + id, status: 'created', amount_paid: 0 };
        links.set(id, link);
        return Response.json(link);
      }
      if (String(input).startsWith(base + '/')) return Response.json(links.get(String(input).slice(base.length + 1)));
      return originalFetch(input, init);
    });
    try {
      await request(app).get('/api/billing/plan').expect(200, { enabled: true, testMode: true, amount: 29900, currency: 'INR', days: 30 });
      const blocked = await request(app).post('/api/generate-course').set(owner).send({ topic: 'Queues' }).expect(402);
      expect(blocked.body.code).toBe('pass_required');
      const checkout = () => request(app).post('/api/billing/checkout').set(owner).send({ amount: 1 });
      const [first, second] = await Promise.all([checkout().expect(200), checkout().expect(200)]);
      expect(first.body.url).toBe(second.body.url);
      const id = first.body.url.split('/').at(-1);
      const link = links.get(id)!;
      const webhook = (payment: Record<string, unknown>, signed = true) => {
        const body = JSON.stringify({ event: 'payment_link.paid', payload: { payment_link: { entity: payment } } });
        const signature = createHmac('sha256', signed ? 'test-webhook' : 'wrong-key').update(body).digest('hex');
        return request(app).post('/api/billing/webhook').set('X-Razorpay-Signature', signature).type('json').send(body);
      };
      const payment = { ...link, status: 'paid', amount_paid: 29900 };
      await webhook(payment, false).expect(400);
      await webhook({ ...payment, amount_paid: 1 }).expect(204);
      const pending = await request(app).post('/api/billing/refresh').set(owner).send({ id, status: 'paid' }).expect(200);
      expect(pending.body).toMatchObject({ active: false, pending: true });

      await webhook(payment).expect(204);
      const active = await request(app).get('/api/billing/status').set(owner).expect(200);
      expect(active.body).toMatchObject({ active: true, pending: false });
      expect(Date.parse(active.body.activeUntil) - Date.now()).toBeGreaterThan(29 * 86400000);
      await webhook(payment).expect(204);
      await request(app).get('/api/billing/status').set(owner).expect(200, active.body);
      await request(app).get('/api/billing/status').set(other).expect(200, {
        active: false, activeUntil: null, pending: false, pendingAmount: null,
      });
      await request(app).post('/api/generate-course').set(owner).send({ topic: 'Queues' }).expect(200);
      await request(app).post('/api/generate-course').set(other).send({ topic: 'Queues' }).expect(402);

      // Returning from checkout must also confirm payment if the webhook is delayed.
      const otherCheckout = await request(app).post('/api/billing/checkout').set(other).expect(200);
      const otherId = otherCheckout.body.url.split('/').at(-1);
      links.set(otherId, { ...links.get(otherId), status: 'paid', amount_paid: 29900 });
      const recovered = await request(app).post('/api/billing/refresh').set(other).expect(200);
      expect(recovered.body).toMatchObject({ active: true, pending: false });
      await mongoose.model('BillingPass').updateOne({ linkId: otherId }, { $set: { activeUntil: new Date(0) } });
      await expect(require('../billing/passes').assertPaidAccess('auth0|stranger')).rejects.toMatchObject({
        status: 402,
        code: 'pass_required',
      });
      vi.stubEnv('BILLING_MODE', 'live');
      const live = await request(app).get('/api/billing/status').set(owner).expect(200);
      expect(live.body.active).toBe(false);
    } finally {
      vi.stubGlobal('fetch', originalFetch);
    }
  });
});
