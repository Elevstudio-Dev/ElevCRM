import { createHash, timingSafeEqual } from 'node:crypto';
import { lstatSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { dirname } from 'node:path';
import type pg from 'pg';

const snapshotQuery = `
  SELECT
    (SELECT count(*) FROM pg_catalog.pg_stat_activity
     WHERE datname = current_database() AND backend_type = 'client backend' AND pid <> pg_backend_pid())::integer AS connections,
    (SELECT count(DISTINCT pid) FROM pg_catalog.pg_locks WHERE NOT granted)::integer AS "waitingLocks",
    (SELECT count(*) FROM public.job_queue WHERE status = 'pending')::integer AS "queueDepth",
    (SELECT count(*) FROM public.job_queue WHERE status = 'pending' AND run_after <= now())::integer AS "readyJobs",
    (SELECT count(*) FROM public.job_queue WHERE status = 'running')::integer AS "runningJobs",
    coalesce(1000 * extract(epoch FROM (
      now() - (SELECT min(run_after) FROM public.job_queue WHERE status = 'pending' AND run_after <= now())
    )), 0)::double precision AS "queueAgeMs",
    (SELECT count(*) FROM public.job_queue WHERE status IN ('failed', 'dead'))::integer AS "failedJobs",
    webhooks.processed AS "processedWebhooks", webhooks.failed AS "failedWebhooks",
    coalesce(1000 * extract(epoch FROM (
      now() - (SELECT min(received_at) FROM public.webhook_events_log WHERE status = 'received' AND received_at <= now())
    )), 0)::double precision AS "webhookAgeMs",
    (SELECT count(*) FROM public.cron_jobs WHERE enabled AND next_run_at <= now())::integer AS "pendingAutomations",
    coalesce(1000 * extract(epoch FROM (
      now() - (SELECT min(next_run_at) FROM public.cron_jobs WHERE enabled AND next_run_at <= now())
    )), 0)::double precision AS "automationAgeMs",
    (SELECT count(*) FROM public.cron_jobs
     WHERE updated_at >= now() - interval '15 minutes' AND last_error IS NOT NULL)::integer AS "failedAutomations"
  FROM (
    SELECT count(*) FILTER (WHERE status = 'processed')::integer AS processed,
           count(*) FILTER (WHERE status IN ('error', 'dead'))::integer AS failed
    FROM public.webhook_events_log
    WHERE status IN ('processed', 'error', 'dead')
      AND coalesce(processed_at, received_at) >= now() - interval '15 minutes'
  ) webhooks
`;

export async function readCutoverDb(pool: pg.Pool, signal: AbortSignal): Promise<Record<string, number> | undefined> {
  // Do not contend for a connection when all worker clients are occupied.
  if (pool.waitingCount > 0 || pool.idleCount === 0) {
    throw new Error('worker_pool_busy');
  }
  const client = await pool.connect();
  try {
    signal.throwIfAborted();
    const bounded = (text: string): pg.QueryConfig & { query_timeout: number } => ({ text, query_timeout: 2200 });
    await client.query(bounded("BEGIN READ ONLY; SET LOCAL statement_timeout = '1800ms'; SET LOCAL lock_timeout = '350ms'"));
    signal.throwIfAborted();
    const { rows } = await client.query<Record<string, number>>(bounded(snapshotQuery));
    signal.throwIfAborted();
    await client.query(bounded('COMMIT'));
    client.release();
    return rows[0];
  } catch (error) {
    // Drop the client rather than return a failed transaction to the worker.
    client.release(true);
    throw error;
  }
}

export function startCutoverDb(
  pool: pg.Pool,
  env: Readonly<Record<string, string | undefined>>,
  targets: { apiUrl: string; dbUrl: string },
  warn: (code: string) => void,
): Server | undefined {
  if (env.CUTOVER_MONITOR_ENABLED !== '1') return;
  const path = env.CUTOVER_MONITOR_DB_SOCKET;
  const token = env.CUTOVER_MONITOR_TOKEN;
  const projectRef = env.CUTOVER_MONITOR_PROJECT_REF;
  const environment = env.CUTOVER_MONITOR_ENVIRONMENT;
  const host = URL.canParse(targets.apiUrl) ? new URL(targets.apiUrl).hostname : '';
  const db = URL.canParse(targets.dbUrl) ? new URL(targets.dbUrl) : null;
  const hostedMatch = projectRef && host === `${projectRef}.supabase.co`
    && (db?.hostname === `db.${projectRef}.supabase.co`
      || (db?.hostname.endsWith('.pooler.supabase.com') && db.username.endsWith('.' + projectRef)));
  const loopback = (value?: string) => value === '127.0.0.1' || value === 'localhost';
  if (!path?.startsWith('/') || !token || !/^[\w-]{43,128}$/.test(token)
    || !projectRef || !/^[a-z0-9]{20}$/.test(projectRef)
    || (environment === 'production') !== (projectRef === 'fbmmxgjtoirsfholfuwg')
    || !(environment === 'local' ? loopback(host) && loopback(db?.hostname)
      : ['production', 'staging'].includes(environment ?? '') && hostedMatch)) {
    warn('cutover_db_invalid_configuration');
    return;
  }
  try {
    const directory = lstatSync(dirname(path));
    const uid = process.getuid?.();
    if (!uid || !directory.isDirectory() || directory.uid !== uid || (directory.mode & 0o077) !== 0) {
      throw new Error('unsafe_socket_directory');
    }
  } catch {
    warn('cutover_db_unsafe_socket_directory');
    return;
  }
  const digest = (value: string) => createHash('sha256').update(value).digest();
  const hash = digest('Bearer ' + token);
  let inFlight = false;
  let nextAt = 0;
  const server = createServer({ headersTimeout: 2000, requestTimeout: 4000 }, (req, res) => {
    function send(status: number, body: unknown) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    }
    if (req.method !== 'GET' || !['/cutover-db', '/cutover-worker-health'].includes(req.url ?? '')) {
      return send(404, { error: 'not_found' });
    }
    if (!timingSafeEqual(hash, digest(req.headers.authorization ?? ''))) return send(401, { error: 'unauthorized' });
    if (req.url === '/cutover-worker-health') {
      return send(200, { projectRef, environment, sampledAt: new Date().toISOString(), status: 'ok' });
    }
    if (inFlight || Date.now() < nextAt) return send(503, { error: 'sampling_limited' });
    inFlight = true;
    const sampledAt = new Date().toISOString();
    const abort = new AbortController();
    res.once('close', () => abort.abort());
    void readCutoverDb(pool, AbortSignal.any([abort.signal, AbortSignal.timeout(3500)])).then(
      (metrics) => { if (!res.destroyed) send(200, { projectRef, environment, sampledAt, metrics }); },
      () => { if (!res.destroyed) send(503, { error: 'database_unavailable' }); },
    ).finally(() => { inFlight = false; nextAt = Date.now() + 5000; });
  });
  server.maxConnections = 4;
  server.on('error', () => warn('cutover_db_listener_error'));
  server.listen(path);
  return server;
}
