// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';

it('loads the real worker registry and renders an LGPD PDF under the Node/tsx entrypoint', () => {
  const script = `
    const registry = await import('./lib/event-log/register-handlers.ts');
    (registry.ensureHandlersRegistered ?? registry.default.ensureHandlersRegistered)();
    const renderer = await import('./lib/lgpd/pdf-renderer.tsx');
    const render = renderer.renderLgpdPdf ?? renderer.default.renderLgpdPdf;
    const pdf = await render({
      request_id: 'fixture', organization_legal_name: 'Synthetic Controller',
      organization_display_name: 'Synthetic Controller', generated_at: '2026-12-07T00:00:00Z',
      contact: null, no_local_footprint: true, consents: [], conversations: [],
      messages_count_total: 0, messages_recent: [], leads: [], orders: [], activities: [],
      appointments: [], webhook_captures: [], audit_log_extract: [],
    });
    if (!pdf.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw Error('Missing PDF signature');
  `;
  const child = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '--eval', script], {
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:9',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'fixture', SUPABASE_SERVICE_ROLE_KEY: 'fixture', SENTRY_DSN: 'off' },
    encoding: 'utf8',
    timeout: 12_000,
  });
  expect(child.error).toBeUndefined();
  const errors = child.stderr.split('\n').filter(line => /(?:Error|ERR_)/.test(line)).slice(0, 5).join('\n');
  expect(child.status, errors).toBe(0);
});
