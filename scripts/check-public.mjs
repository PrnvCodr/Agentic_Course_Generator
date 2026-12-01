import assert from 'node:assert/strict';

const site = new URL(process.env.SITE_URL);
const api = new URL(process.env.API_URL);
assert.equal(site.protocol, 'https:');
assert.equal(api.protocol, 'https:');

async function check(subject, path, settings = {}) {
  const response = await fetch(new URL(path, subject), { ...settings, signal: AbortSignal.timeout(90000) });
  return response;
}

for (const path of ['/', '/demo']) {
  const page = await check(site, path);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /id="root"/);
  console.log(`Frontend ${path}: OK`);
}
const healthy = await check(api, '/health');
assert.equal(healthy.status, 200);
assert.equal((await healthy.json()).status, 'ok');
const ready = await check(api, '/ready');
const readiness = await ready.json();
console.log(`API health: OK. Database readiness: ${ready.status} (${readiness.status})`);

const preflight = await check(api, '/api/tutor', {
  method: 'OPTIONS',
  headers: { Origin: site.origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type' },
});
assert.equal(preflight.headers.get('access-control-allow-origin'), site.origin);
const privateCourse = await check(api, '/api/courses', { headers: { Origin: site.origin } });
assert.equal(privateCourse.status, 401);
console.log('Public CORS and guest isolation: OK');

assert.equal(ready.status, 200);
assert.equal(readiness.status, 'ready');
