import { test, expect, uniquePhone } from './fixtures';
import { randomUUID } from 'node:crypto';

// Server-side guarantees, exercised directly against the API (desktop project only).
test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || !!isMobile, 'API checks run once');

const ORIGIN = `http://localhost:${process.env.E2E_PORT ?? 3150}`;
const body = (over: Record<string, unknown> = {}) => ({
  idempotencyKey: randomUUID(),
  name: 'Api Tester',
  phoneCountry: 'IN',
  phone: uniquePhone(),
  email: '',
  delivery: 'call',
  project: 'nova',
  bhk: '',
  planId: null,
  intent: 'pricing',
  visitDate: '',
  visitTime: '',
  marketingConsent: false,
  context: { landingProject: 'general', viewProject: null, formLocation: 'api_test', utm: {}, clickIds: {}, landingPath: '/homes', landedAt: new Date().toISOString(), consent: { analytics: false, ads: false } },
  ...over,
});

test('rejects cross-site posts, honeypot fills and invalid input', async ({ request }) => {
  expect((await request.post('/api/leads', { data: body() })).status()).toBe(403); // no Origin
  expect((await request.post('/api/leads', { data: body(), headers: { origin: 'https://evil.example' } })).status()).toBe(403);
  expect((await request.post('/api/leads', { data: body({ website: 'spam' }), headers: { origin: ORIGIN } })).status()).toBe(400);
  const bad = await request.post('/api/leads', { data: body({ phone: '123' }), headers: { origin: ORIGIN } });
  expect(bad.status()).toBe(422);
  expect((await bad.json()).fieldErrors.phone).toBeTruthy();
});

test('idempotency key returns the same lead without a second conversion', async ({ request }) => {
  const data = body();
  const a = await request.post('/api/leads', { data, headers: { origin: ORIGIN } });
  const b = await request.post('/api/leads', { data, headers: { origin: ORIGIN } });
  expect(a.status()).toBe(201);
  expect(b.status()).toBe(200);
  const [ja, jb] = [await a.json(), await b.json()];
  expect(ja.leadId).toBe(jb.leadId);
  expect([ja.created, jb.created]).toEqual([true, false]);
  expect(ja.testMode).toBe(true);
});

test('rate-limits repeated enquiries from one phone number', async ({ request }) => {
  const phone = uniquePhone();
  const combos = [
    ['nova', 'pricing'],
    ['lakeview', 'pricing'],
    ['both', 'pricing'],
    ['help', 'pricing'],
    ['nova', 'brochure'],
    ['lakeview', 'brochure'],
  ];
  const statuses: number[] = [];
  for (const [project, intent] of combos) {
    const r = await request.post('/api/leads', { data: body({ phone, project, intent }), headers: { origin: ORIGIN } });
    statuses.push(r.status());
  }
  expect(statuses.slice(0, 5)).toEqual([201, 201, 201, 201, 201]);
  expect(statuses[5]).toBe(429);
});

test('brochure needs an accepted enquiry reference', async ({ request }) => {
  expect((await request.get('/api/brochure/nova')).status()).toBe(403);
  expect((await request.get('/api/brochure/nova?ref=TRN-AAAAA-AAAAA')).status()).toBe(403);
  const { leadId } = await (await request.post('/api/leads', { data: body(), headers: { origin: ORIGIN } })).json();
  const ok = await request.get(`/api/brochure/nova?ref=${leadId}`);
  expect(ok.status()).toBe(200);
  expect(ok.headers()['content-type']).toBe('application/pdf');
  expect((await request.get(`/api/brochure/lakeview?ref=${leadId}`)).status()).toBe(404); // not supplied yet
});

test('CRM stage webhook is authenticated, recorded once, and the export has no personal data', async ({ request }) => {
  const data = body({ context: { ...body().context, clickIds: { gclid: 'GCLID-EXPORT-1' } } });
  const { leadId } = await (await request.post('/api/leads', { data, headers: { origin: ORIGIN } })).json();
  expect((await request.post('/api/crm/status', { data: { lead_id: leadId, stage: 'qualified_lead' } })).status()).toBe(401);
  const auth = { authorization: 'Bearer test-crm' };
  const first = await request.post('/api/crm/status', { data: { lead_id: leadId, stage: 'qualified_lead' }, headers: auth });
  expect(await first.json()).toEqual({ ok: true, duplicate: false });
  const again = await request.post('/api/crm/status', { data: { lead_id: leadId, stage: 'qualified_lead' }, headers: auth });
  expect(await again.json()).toEqual({ ok: true, duplicate: true });
  expect((await request.post('/api/crm/status', { data: { lead_id: leadId, stage: 'site_visit_completed' }, headers: auth })).status()).toBe(200);

  expect((await request.get('/api/admin/offline-conversions')).status()).toBe(401);
  const csv = await (await request.get('/api/admin/offline-conversions?format=google_ads&includeTest=1', { headers: { authorization: 'Bearer test-admin' } })).text();
  expect(csv).toContain(`GCLID-EXPORT-1,,,generate_lead,`);
  expect(csv).toContain(`GCLID-EXPORT-1,,,qualified_lead,`);
  expect(csv).toContain(`GCLID-EXPORT-1,,,site_visit_completed,`);
  expect(csv).not.toContain(data.phone as string);
  expect(csv).not.toContain('Api Tester');

  const run = await request.post('/api/outbox/run', { headers: { authorization: 'Bearer test-cron' } });
  expect(run.status()).toBe(200);
  expect((await run.json()).ok).toBe(true);
});
