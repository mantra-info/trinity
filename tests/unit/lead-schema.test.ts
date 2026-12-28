import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLead, sanitiseCampaignValue, sanitiseContext, todayInIndia, addDays } from '../../src/lib/lead-schema.ts';

const base = {
  idempotencyKey: '3f1c9a3e-7a7e-4c1b-9d55-0c2f4c1d8e11',
  name: 'Anitha Menon',
  phoneCountry: 'IN',
  phone: '98470 12345',
  email: '',
  delivery: 'call',
  project: 'lakeview',
  bhk: '4',
  planId: 'lakeview-4-typical',
  intent: 'pricing',
  visitDate: '',
  visitTime: '',
  marketingConsent: false,
  context: { landingProject: 'nova', viewProject: 'lakeview', formLocation: 'floor_plan', utm: { utm_source: 'google' }, clickIds: { gclid: 'abc_123' }, landingPath: '/homes', landedAt: new Date().toISOString(), consent: { analytics: false, ads: false } },
};

test('accepts a valid pricing enquiry and keeps campaign and enquired project separate', () => {
  const r = validateLead(base);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.value.phoneE164, '+919847012345');
  assert.equal(r.value.project, 'lakeview');
  assert.equal(r.value.context.landingProject, 'nova');
  assert.equal(r.value.planId, 'lakeview-4-typical');
  assert.equal(r.value.floorVariantId, 'typical-3-5-7-9-11-13');
  assert.equal(r.value.bhk, 4);
});

test('requires name, phone and project', () => {
  const r = validateLead({ ...base, name: '', phone: '', project: '' });
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.ok(r.errors.name && r.errors.phone && r.errors.project);
});

test('rejects invalid international numbers and accepts valid ones', () => {
  assert.equal(validateLead({ ...base, phone: '12345' }).ok, false);
  assert.equal(validateLead({ ...base, phoneCountry: 'AE', phone: '050 123 4567' }).ok, true);
});

test('email is optional unless email is the delivery method', () => {
  assert.equal(validateLead({ ...base, delivery: 'call', email: '' }).ok, true);
  const r = validateLead({ ...base, delivery: 'email', email: '' });
  assert.equal(r.ok, false);
  assert.equal(validateLead({ ...base, delivery: 'email', email: 'a@b.in' }).ok, true);
});

test('plan must belong to the chosen project and match the BHK', () => {
  assert.equal(validateLead({ ...base, project: 'nova' }).ok, false); // lakeview plan on nova
  assert.equal(validateLead({ ...base, bhk: '3' }).ok, false); // 4 BHK plan with 3 BHK
  assert.equal(validateLead({ ...base, planId: 'lakeview-4-even' }).ok, true);
  assert.equal(validateLead({ ...base, planId: 'lakeview-4-unknown' }).ok, false);
});

test('visit requests need a date in the next 60 days (IST) and a listed slot', () => {
  const today = todayInIndia();
  assert.equal(validateLead({ ...base, intent: 'visit' }).ok, false);
  assert.equal(validateLead({ ...base, intent: 'visit', visitDate: addDays(today, -1), visitTime: '11:00' }).ok, false);
  assert.equal(validateLead({ ...base, intent: 'visit', visitDate: addDays(today, 61), visitTime: '11:00' }).ok, false);
  assert.equal(validateLead({ ...base, intent: 'visit', visitDate: addDays(today, 2), visitTime: '03:00' }).ok, false);
  assert.equal(validateLead({ ...base, intent: 'visit', visitDate: addDays(today, 2), visitTime: '11:00' }).ok, true);
});

test('campaign values never carry personal data', () => {
  assert.equal(sanitiseCampaignValue('someone@example.com'), undefined);
  assert.equal(sanitiseCampaignValue('call 9847012345'), undefined);
  assert.equal(sanitiseCampaignValue('kochi_3bhk_search'), 'kochi_3bhk_search');
  const c = sanitiseContext({ utm: { utm_source: 'x@y.com', utm_campaign: 'nova', evil: 'drop' }, clickIds: { gclid: 'ok-1', fbclid: '<script>' } });
  assert.deepEqual(c.utm, { utm_campaign: 'nova' });
  assert.deepEqual(c.clickIds, { gclid: 'ok-1' });
});

test('cookies for ad platforms are only kept with consent', () => {
  const c = sanitiseContext({ consent: { analytics: false, ads: false }, fbp: 'fb.1.1.2', gaClientId: '1.2' });
  assert.equal(c.fbp, null);
  assert.equal(c.gaClientId, null);
});
