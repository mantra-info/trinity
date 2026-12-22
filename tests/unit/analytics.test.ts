import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitiseParams } from '../../src/lib/client/analytics.ts';

test('tracking parameters are whitelisted and stripped of personal data', () => {
  const out = sanitiseParams({ project: 'nova', name: 'Anitha', phone: '+919847012345', ui_location: 'someone@example.com', bhk: 3, lead_id: 'TRN-ABCDE-12345' });
  assert.deepEqual(out, { project: 'nova', bhk: 3, lead_id: 'TRN-ABCDE-12345' });
});
