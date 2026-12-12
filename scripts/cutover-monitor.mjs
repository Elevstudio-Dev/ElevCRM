import { createHash, timingSafeEqual } from 'node:crypto';
import { constants } from 'node:fs';
import { open, readFile, statfs } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import { cpus, totalmem } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const crmRef = 'fbmmxgjtoirsfholfuwg';
const maxAge = 60_000;
const dbKeys = [
  'connections', 'waitingLocks', 'queueDepth', 'readyJobs', 'runningJobs', 'queueAgeMs', 'failedJobs',
  'processedWebhooks', 'failedWebhooks', 'webhookAgeMs', 'pendingAutomations', 'automationAgeMs', 'failedAutomations',
];
const capacityKeys = ['cpuPressure', 'memoryPressure', 'diskPressure'];
const digest = (value) => createHash('sha256').update(value).digest();
const number = (value, limit = Number.MAX_SAFE_INTEGER) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= limit;

export function readConfig(env) {
  if (env.CUTOVER_MONITOR_ENABLED !== '1') return null;
  const {
    CUTOVER_MONITOR_TOKEN: token, CUTOVER_MONITOR_DB_SOCKET: dbSocket,
    CUTOVER_MONITOR_PROJECT_REF: projectRef, CUTOVER_MONITOR_ENVIRONMENT: environment,
    CUTOVER_MONITOR_TRAFFIC_FILE: trafficFile, CUTOVER_MONITOR_DISK_PATH: diskPath,
    CUTOVER_MONITOR_CADDY_METRICS: caddyMetrics, CUTOVER_MONITOR_CADDY_SERVER: caddyServer,
    CUTOVER_MONITOR_CADDY_TOKEN: caddyToken,
    CUTOVER_MONITOR_MIN_TRAFFIC_REQUESTS: minRequests,
  } = env;
  const minTrafficRequests = Number(minRequests ?? (environment === 'production' ? NaN : 1));
  if (!/^[a-zA-Z0-9_-]{43,128}$/.test(token ?? '') || !/^[a-z0-9]{20}$/.test(projectRef ?? '')
    || !['production', 'staging', 'local'].includes(environment) || !diskPath || !dbSocket?.startsWith('/')
    || Boolean(trafficFile) === Boolean(caddyMetrics) || (caddyMetrics && !/^[\w.-]+$/.test(caddyServer ?? ''))
    || (caddyMetrics && environment === 'production' && (!/^[\w-]{43,128}$/.test(caddyToken ?? '') || caddyToken === token))
    || !Number.isSafeInteger(minTrafficRequests) || minTrafficRequests < 1
    || (environment === 'production' ? projectRef !== crmRef : projectRef === crmRef)) {
    throw new Error('invalid_monitor_configuration');
  }
  function probe(value, port, path) {
    const url = new URL(value ?? `http://127.0.0.1:${port}${path}`);
    if (url.pathname !== path || url.search || url.hash || url.username || url.password
      || !((url.protocol === 'http:' && url.hostname === '127.0.0.1')
        || (path === '/api/v1/health' && environment === 'production'
          && url.origin === 'https://elevcrm.elevstudio.com.br'))) throw new Error('invalid_probe_url');
    return url;
  }
  return {
    token, projectRef, environment, dbSocket, trafficFile, diskPath, caddyServer, caddyToken, minTrafficRequests,
    caddyUrl: caddyMetrics ? probe(caddyMetrics, 9188, '/metrics') : undefined,
    appUrl: probe(env.CUTOVER_MONITOR_APP_HEALTH, 3000, '/api/v1/health'),
  };
}

function select(value, keys, limit) {
  if (!keys.every((key) => number(value?.[key], limit))) throw new Error('invalid_metric');
  return Object.fromEntries(keys.map((key) => [key, value[key]]));
}

export function createFeed(config, inputs, now = Date.now) {
  const hash = digest('Bearer ' + config.token);
  let current;
  let cached;
  async function collect(signal) {
    const sampled = now();
    const sources = {};
    const metrics = {};
    let oldest = sampled;
    function read(source, parse) {
      return Promise.resolve().then(() => inputs[source](signal)).then((result) => {
        Object.assign(metrics, parse(result));
        sources[source] = 'ok';
      }).catch(() => { sources[source] = 'unavailable'; });
    }
    await Promise.all([
      read('db', (row) => select(row, dbKeys)),
      read('capacity', (row) => select(row, capacityKeys, 1)),
      read('app', ({ body, latencyMs }) => {
        const data = body?.data;
        if (data?.status !== 'healthy' || ['supabase', 'redis', 'waha'].some((key) => data.checks?.[key]?.status !== 'ok')
          || !number(latencyMs)) throw new Error('unhealthy_app');
        return { latencyMs };
      }),
      read('worker', (row) => {
        if (row?.status !== 'ok') throw new Error('unhealthy_worker');
        return {};
      }),
      read('traffic', (row) => {
        const time = Date.parse(row?.sampledAt);
        if (row?.environment !== config.environment || row.projectRef !== config.projectRef
          || !Number.isFinite(time) || time > now() || now() - time > maxAge
          || !Number.isSafeInteger(row.requests) || row.requests < (config.minTrafficRequests ?? 1)
          || !Number.isSafeInteger(row.errors) || !number(row.errors, row.requests)) throw new Error('invalid_traffic');
        oldest = Math.min(oldest, time);
        return { errorRate: row.errors / row.requests, trafficRequests: row.requests, trafficErrors: row.errors };
      }),
    ]);
    const unavailable = Object.keys(sources).filter((key) => sources[key] !== 'ok');
    return { sampledAt: new Date(oldest).toISOString(), sources, unavailable, metrics };
  }
  function sample(refresh = false) {
    if (!refresh && cached && now() < cached.expires) return Promise.resolve(cached.value);
    if (current) return current;
    const signal = AbortSignal.timeout(config.timeoutMs ?? 4200);
    const work = collect(signal);
    const timeout = new Promise((resolve) => signal.addEventListener('abort',
      () => resolve({ unavailable: ['timeout'] }), { once: true }));
    current = Promise.race([work, timeout]).then((value) => {
      cached = { value, expires: now() + 15_000 };
      return value;
    });
    // Keep the in-flight slot until every source settles, even after a timeout.
    void work.finally(() => { current = undefined; });
    return current;
  }
  const server = createServer({ headersTimeout: 3000, requestTimeout: 5000, keepAliveTimeout: 1000 }, async (req, res) => {
    function send(status, body) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    }
    if (req.url !== '/cutover-health') return send(404, { error: 'not_found' });
    if (req.method !== 'GET') return send(405, { error: 'method_not_allowed' });
    if (!timingSafeEqual(hash, digest(req.headers.authorization ?? ''))) {
      return send(401, { error: 'unauthorized' });
    }
    const value = await sample();
    const age = now() - Date.parse(value.sampledAt);
    const unavailable = [...value.unavailable];
    if (unavailable.length === 0 && !(age >= 0 && age <= maxAge)) unavailable.push('stale');
    const valid = unavailable.length === 0;
    return send(valid ? 200 : 503, {
      contractVersion: 1, environment: config.environment, projectRef: config.projectRef, valid,
      sampledAt: value.sampledAt ?? null, sources: value.sources ?? {}, unavailable,
      ...(valid ? { metrics: value.metrics } : {}),
    });
  });
  if (config.continuous) server.once('listening', () => {
    void sample(true);
    const timer = setInterval(() => void sample(true), 15_000);
    timer.unref();
    server.once('close', () => clearInterval(timer));
  });
  return server;
}

async function readJson(url, signal) {
  const response = await fetch(url, { signal, redirect: 'error', cache: 'no-store' });
  if (!response.ok) { await response.body?.cancel(); throw new Error('probe_failed'); }
  return response.json();
}

function readWorkerSocket(config, path, signal, now = Date.now) {
  return new Promise((resolve, reject) => {
    const req = request({
      socketPath: config.dbSocket, path, method: 'GET', signal,
      headers: { Authorization: 'Bearer ' + config.token },
    }, (res) => {
      res.once('error', reject);
      if (res.statusCode !== 200) { res.resume(); reject(new Error('worker_db_unavailable')); return; }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (part) => {
        body += part;
        if (body.length > 4096) req.destroy(new Error('invalid_worker_sample'));
      });
      res.on('end', () => {
        try {
          const row = JSON.parse(body);
          const age = now() - Date.parse(row.sampledAt);
          if (row.projectRef !== config.projectRef || row.environment !== config.environment || !(age >= 0 && age <= 5000)) {
            throw new Error('invalid_worker_sample');
          }
          resolve(row);
        } catch (error) { reject(error); }
      });
    });
    req.once('error', reject);
    req.end();
  });
}

async function trafficSnapshot(path) {
  const file = await open(path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0) | (constants.O_NOFOLLOW ?? 0));
  try {
    if (!(await file.stat()).isFile()) throw new Error('invalid_traffic_file');
    const bytes = Buffer.alloc(4097);
    const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
    if (bytesRead === bytes.length) throw new Error('invalid_traffic_size');
    return JSON.parse(bytes.toString('utf8', 0, bytesRead));
  } finally {
    await file.close();
  }
}

// A single server + handler avoids counting a request once per middleware.
export function caddyTraffic(read, config, now = Date.now) {
  let previous;
  return async (signal) => {
    const series = new Map();
    const text = await read(signal);
    for (const line of text.split('\n')) {
      const row = /^caddy_http_request_duration_seconds_count\{([^{}]*)\}\s+(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s*$/.exec(line);
      if (!row) continue;
      const labels = Object.fromEntries([...row[1].matchAll(/([a-z_]+)="([^"\\]*)"/g)].map(([, key, val]) => [key, val]));
      if (labels.server !== config.caddyServer || labels.handler !== 'subroute'
        || (config.environment === 'production' && labels.host !== 'elevcrm.elevstudio.com.br')
        || !/^[1-5][0-9]{2}$/.test(labels.code ?? '') || !/^[A-Z]+$/.test(labels.method ?? '')) continue;
      const key = `${labels.code}:${labels.method}`;
      const value = Number(row[2]);
      if (!Number.isSafeInteger(value) || series.has(key)) throw new Error('ambiguous_traffic_series');
      series.set(key, value);
    }
    const before = previous;
    const time = now();
    previous = { time, series };
    if (!before || !before.series.size || !series.size || time - before.time > maxAge
      || [...before.series.keys()].some((key) => !series.has(key))) throw new Error('no_traffic_interval');
    let requests = 0;
    let errors = 0;
    for (const [key, count] of series) {
      const diff = count - (before.series.get(key) ?? 0);
      if (diff < 0) throw new Error('traffic_counter_reset');
      requests += diff;
      if (key.startsWith('5')) errors += diff;
    }
    return { projectRef: config.projectRef, environment: config.environment, sampledAt: new Date(time).toISOString(), requests, errors };
  };
}

async function readCaddy(url, token, signal) {
  const response = await fetch(url, { signal, redirect: 'error', cache: 'no-store',
    headers: token ? { 'X-Cutover-Scrape-Token': token } : {} });
  if (!response.ok || !response.body) { await response.body?.cancel(); throw new Error('caddy_probe_failed'); }
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 512 * 1024) throw new Error('caddy_sample_too_large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function capacity(diskPath, signal) {
  const cpu = () => cpus().reduce(([idle, sum], entry) =>
    [idle + entry.times.idle, sum + Object.values(entry.times).reduce((a, b) => a + b, 0)], [0, 0]);
  const [idleBefore, totalBefore] = cpu();
  const [mem, disk] = await Promise.all([
    readFile('/proc/meminfo', { encoding: 'utf8', signal }),
    statfs(diskPath),
    delay(250, undefined, { signal }),
  ]);
  const [idleAfter, totalAfter] = cpu();
  const available = Number(/^MemAvailable:\s+(\d+) kB$/m.exec(mem)?.[1]) * 1024;
  return {
    cpuPressure: 1 - (idleAfter - idleBefore) / (totalAfter - totalBefore),
    memoryPressure: 1 - available / totalmem(), diskPressure: 1 - disk.bavail / disk.blocks,
  };
}

async function start() {
  const config = readConfig(process.env);
  if (!config) return;
  if (process.getuid?.() === 0) throw new Error('monitor_requires_unprivileged_user');
  const server = createFeed({ ...config, continuous: true }, {
    db: async (signal) => (await readWorkerSocket(config, '/cutover-db', signal)).metrics,
    app: async (signal) => {
      const start = performance.now();
      const body = await readJson(config.appUrl, signal);
      return { body, latencyMs: Math.round(performance.now() - start) };
    },
    worker: (signal) => readWorkerSocket(config, '/cutover-worker-health', signal),
    capacity: (signal) => capacity(config.diskPath, signal),
    traffic: config.caddyUrl
      ? caddyTraffic((signal) => readCaddy(config.caddyUrl, config.caddyToken, signal), config)
      : () => trafficSnapshot(config.trafficFile),
  });
  server.maxConnections = 16;
  server.on('error', () => { console.error('cutover_monitor_listener_error'); process.exitCode = 1; });
  server.listen(8788, '127.0.0.1');
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
    server.close();
    server.closeAllConnections();
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  start().catch(() => { console.error('cutover_monitor_start_failed'); process.exitCode = 1; });
}
