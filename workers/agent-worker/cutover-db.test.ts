// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type pg from 'pg';
import { readCutoverDb, startCutoverDb } from './cutover-db';

describe('worker cutover operation', () => {
  const signal = new AbortController().signal;
  const fixture = () => {
    const client = { query: vi.fn(), release: vi.fn() };
    const pool = { connect: vi.fn(async () => client), idleCount: 1, waitingCount: 0 };
    return { client, pool, db: pool as unknown as pg.Pool };
  };

  it('does not check out a worker connection when the pool is busy', async () => {
    const { db, pool } = fixture();
    pool.idleCount = 0;
    await expect(readCutoverDb(db, signal)).rejects.toThrow('worker_pool_busy');
    expect(pool.connect).not.toHaveBeenCalled();
  });

  it('only sends bounded read-only aggregates and releases the connection', async () => {
    const { db, client } = fixture();
    client.query.mockResolvedValue({ rows: [{ queueDepth: 4 }] });
    await expect(readCutoverDb(db, signal)).resolves.toEqual({ queueDepth: 4 });
    const [begin, projection, end] = client.query.mock.calls.map(([query]) => query);
    expect(begin.text).toMatch(/BEGIN READ ONLY.*statement_timeout.*lock_timeout/);
    expect(projection.query_timeout).toBe(2200);
    expect(projection.text).toContain('public.webhook_events_log');
    expect(projection.text).not.toMatch(/raw_body|payload|conversations/);
    expect(end.text).toBe('COMMIT');
    expect(client.release).toHaveBeenCalledExactlyOnceWith();
  });

  it('discards the checked-out client on failure and does not commit', async () => {
    const { db, client } = fixture();
    client.query.mockResolvedValueOnce({ rows: [] }).mockRejectedValueOnce(new Error('timeout'));
    await expect(readCutoverDb(db, signal)).rejects.toThrow('timeout');
    expect(client.query).toHaveBeenCalledTimes(2);
    expect(client.release).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('does not bind a socket when disabled or when the db is from another project', () => {
    const { db } = fixture();
    const warn = vi.fn();
    const targets = { apiUrl: 'https://fbmmxgjtoirsfholfuwg.supabase.co', dbUrl: 'postgresql://db.other.example/postgres' };
    expect(startCutoverDb(db, {}, targets, warn)).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
    expect(startCutoverDb(db, {
      CUTOVER_MONITOR_ENABLED: '1', CUTOVER_MONITOR_TOKEN: 'a'.repeat(43),
      CUTOVER_MONITOR_ENVIRONMENT: 'production', CUTOVER_MONITOR_DB_SOCKET: '/private/worker.sock',
      CUTOVER_MONITOR_PROJECT_REF: 'fbmmxgjtoirsfholfuwg',
    }, targets, warn)).toBeUndefined();
    expect(warn).toHaveBeenCalledExactlyOnceWith('cutover_db_invalid_configuration');
  });
});
