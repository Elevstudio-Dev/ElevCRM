// @vitest-environment node
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'vitest';
import { caddyTraffic, createFeed, readConfig } from './cutover-monitor.mjs';

const token = 'a'.repeat(43);
const config = { token, projectRef: 'fbmmxgjtoirsfholfuwg', environment: 'production', timeoutMs: 150, minTrafficRequests: 10 };
const db = {
  connections: 3, waitingLocks: 0, queueDepth: 0, readyJobs: 0, runningJobs: 0, queueAgeMs: 0,
  failedJobs: 0, processedWebhooks: 0, failedWebhooks: 0, webhookAgeMs: 0, pendingAutomations: 0,
  automationAgeMs: 0, failedAutomations: 0,
};
const health = {
  data: { status: 'healthy', checks: { supabase: { status: 'ok' }, redis: { status: 'ok' }, waha: { status: 'ok' } } },
};

async function fixture(t, overrides = {}) {
  const now = Date.now();
  const inputs = {
    db: async () => db,
    app: async () => ({ body: health, latencyMs: 42 }),
    worker: async () => ({ status: 'ok', db: 'ok', sessions: ['not for export'] }),
    capacity: async () => ({ cpuPressure: 0.12, memoryPressure: 0.2, diskPressure: 0.3 }),
    traffic: async () => ({ ...config, sampledAt: new Date(now).toISOString(), requests: 100, errors: 2, payload: 'secret' }),
    ...overrides,
  };
  const server = createFeed(config, inputs, () => now);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.onTestFinished(() => { server.closeAllConnections(); server.close(); });
  const url = `http://127.0.0.1:${server.address().port}/cutover-health`;
  const get = (options = {}) => fetch(url, { headers: { Authorization: 'Bearer ' + token }, ...options });
  return { get, url };
}

test('disabled unless explicitly enabled', () => {
  assert.equal(readConfig({}), null);
  assert.equal(readConfig({ CUTOVER_MONITOR_ENABLED: '0' }), null);
  assert.throws(() => readConfig({ CUTOVER_MONITOR_ENABLED: '1' }));
});

test('pins the production target and private worker socket independently of the traffic sample', () => {
  const options = {
    CUTOVER_MONITOR_ENABLED: '1', CUTOVER_MONITOR_TOKEN: token, CUTOVER_MONITOR_ENVIRONMENT: 'production',
    CUTOVER_MONITOR_PROJECT_REF: config.projectRef, CUTOVER_MONITOR_DB_SOCKET: '/private/worker.sock',
    CUTOVER_MONITOR_DISK_PATH: '/srv', CUTOVER_MONITOR_TRAFFIC_FILE: '/private/sample.json',
    CUTOVER_MONITOR_MIN_TRAFFIC_REQUESTS: '10',
  };
  assert.equal(readConfig(options).projectRef, config.projectRef);
  assert.throws(() => readConfig({ ...options, CUTOVER_MONITOR_MIN_TRAFFIC_REQUESTS: '' }));
  assert.throws(() => readConfig({ ...options, CUTOVER_MONITOR_ENVIRONMENT: 'local' }));
  assert.throws(() => readConfig({ ...options, CUTOVER_MONITOR_DB_SOCKET: 'http://example.com' }));
  assert.throws(() => readConfig({ ...options, CUTOVER_MONITOR_CADDY_METRICS: 'http://127.0.0.1:2019/metrics' }));
  const caddy = { ...options, CUTOVER_MONITOR_TRAFFIC_FILE: '',
    CUTOVER_MONITOR_CADDY_SERVER: 'srv0', CUTOVER_MONITOR_CADDY_METRICS: 'http://127.0.0.1:9188/metrics' };
  assert.throws(() => readConfig(caddy));
  assert.throws(() => readConfig({ ...caddy, CUTOVER_MONITOR_CADDY_TOKEN: token }));
  assert.equal(readConfig({ ...caddy, CUTOVER_MONITOR_CADDY_TOKEN: 'b'.repeat(43) }).caddyUrl.port, '9188');
});

test('authenticates before sampling, shares one sample and emits only aggregates', async (t) => {
  let queries = 0;
  const { get } = await fixture(t, { db: async () => { queries++; return { ...db, raw_body: 'secret' }; } });
  assert.equal((await get({ headers: {} })).status, 401);
  assert.equal((await get({ method: 'POST' })).status, 405);
  assert.equal(queries, 0);
  const responses = await Promise.all([get(), get(), get()]);
  const bodies = await Promise.all(responses.map((r) => r.json()));
  assert.equal(queries, 1);
  assert.deepEqual(bodies[0], bodies[1]);
  assert.equal(bodies[0].metrics.queueAgeMs, 0);
  assert.equal(bodies[0].metrics.errorRate, .02);
  assert.equal(bodies[0].metrics.trafficRequests, 100);
  assert.equal(bodies[0].metrics.trafficErrors, 2);
  assert.doesNotMatch(JSON.stringify(bodies[0]), /secret|sessions|token|raw_body/);
});

test('reports congestion, delayed jobs and webhook failures without normalizing them away', async (t) => {
  const { get } = await fixture(t, {
    db: async () => ({ ...db, queueDepth: 250, queueAgeMs: 240_000, failedJobs: 4, failedWebhooks: 2 }),
  });
  const r = await get();
  assert.equal(r.status, 200);
  const { metrics } = await r.json();
  assert.deepEqual([metrics.queueDepth, metrics.queueAgeMs, metrics.failedJobs, metrics.failedWebhooks], [250, 240_000, 4, 2]);
});

test('fails closed on degraded dependencies, stale or foreign data, or an empty HTTP window', async (t) => {
  for (const inputs of [
    { app: async () => ({ body: { data: { ...health.data, status: 'degraded' } }, latencyMs: 1 }) },
    { worker: async () => ({ status: 'degraded' }) },
    { db: async () => { throw new Error('hidden credentials'); } },
    ...[
      { sampledAt: new Date(Date.now() - 90_000).toISOString() },
      { environment: 'staging' }, { projectRef: 'wrong' }, { requests: 0 }, { requests: 9 }, { errors: 101 },
    ].map((partial) => ({
      traffic: async () => ({ ...config, sampledAt: new Date(Date.now() - 10).toISOString(), requests: 100, errors: 2, ...partial }),
    })),
  ]) {
    const { get } = await fixture(t, inputs);
    const response = await get();
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.valid, false);
    assert.equal(body.metrics, undefined);
    assert.ok(body.unavailable.length > 0);
    assert.doesNotMatch(JSON.stringify(body), /hidden credentials/);
  }
});

test('aborts a slow source, returns 503 and does not start another overlapping query', async (t) => {
  let started = 0;
  let cancelled = false;
  let complete;
  const { get } = await fixture(t, {
    db: (signal) => new Promise((resolve) => {
      started++;
      complete = () => resolve(db);
      signal.addEventListener('abort', () => { cancelled = true; }, { once: true });
    }),
  });
  assert.equal((await get()).status, 503);
  assert.equal((await get()).status, 503);
  assert.ok(cancelled);
  assert.equal(started, 1);
  complete();
});

test('counts only the CRM outer route, including proxy-generated 502s, and rejects resets', async () => {
  let ok = 101;
  let fail = 4;
  const row = (host, code, n, handler = 'subroute') => `caddy_http_request_duration_seconds_count{code="${code}",handler="${handler}",host="${host}",method="GET",server="srv0"} ${n}`;
  const read = caddyTraffic(async () => [
    row('elevcrm.elevstudio.com.br', 200, Number(ok).toExponential()), row('elevcrm.elevstudio.com.br', 502, fail),
    row('elevcrm.elevstudio.com.br', 200, ok, 'reverse_proxy'),
    row('unrelated.example', 503, 300),
  ].join('\n'), { ...config, caddyServer: 'srv0' });
  await assert.rejects(read(), /no_traffic_interval/);
  ok += 12;
  fail += 2;
  const { requests, errors } = await read();
  assert.deepEqual([requests, errors], [14, 2]);
  ok = 0;
  await assert.rejects(read(), /traffic_counter_reset/);
});
