/** Usage: node tools-suite/src/tests/http-smoke.mjs http://127.0.0.1:13021 */
import assert from 'node:assert/strict';
const base = process.argv[2];
if (!base) throw Error('Supply the exact verification server URL');
const headers = process.env.TOOLS_ACCESS_TOKEN ? { 'x-tools-token': process.env.TOOLS_ACCESS_TOKEN } : {};
// Optional bounded readiness wait for cold CLI boot; HTTP assertions below never retry failures.
const deadline = Date.now() + Number(process.env.WAIT_FOR_SERVER_MS || 0);
while (Date.now() < deadline) {
  try {
    const ready = await fetch(base + '/tools/api/health', { headers, signal: AbortSignal.timeout(2000) });
    const content = await ready.text();
    if (!ready.headers.get('content-type')?.includes('application/json') || ready.status !== 200 || JSON.parse(content).ok !== true) {
      throw Error('Tools plugin is not ready yet (web shell may already be listening)');
    }
    break;
  } catch (error) {
    if (Date.now() >= deadline) throw error;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
}
for (const path of ['/tools/api/health', '/tools', '/tools/api/engines/status']) {
  const response = await fetch(base + path, { headers, signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, 200, path); console.log(path + '=200');
  if (path !== '/tools') assert.equal(typeof await response.json(), 'object');
}
for (const body of ['{broken', 'null', '[]', '42', '{"engine":"not-an-engine"}']) {
  const response = await fetch(base + '/tools/api/engines/download', {
    method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, 400, body);
  assert.equal(typeof (await response.json()).error, 'string');
  console.log('Rejected invalid body: ' + body);
}
const invalid = await fetch(base + '/tools/%ZZ', { headers, signal: AbortSignal.timeout(15000) });
assert.equal(invalid.status, 400); console.log('Invalid URL=400');
assert.equal((await fetch(base + '/tools/api/health', { headers })).status, 200);
console.log('Healthy after invalid requests=200');
