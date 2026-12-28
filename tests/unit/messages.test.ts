import { test } from 'node:test';
import assert from 'node:assert/strict';
import { whatsappMessage, whatsappUrl } from '../../src/lib/client/whatsapp.ts';
import { parseSelection } from '../../src/lib/selection.ts';
import { visiblePlans, typicalPlans, findPlan } from '../../src/content/projects.ts';

test('WhatsApp message is built from the actual selection', () => {
  assert.equal(
    whatsappMessage({ project: 'lakeview', bhk: 3, planId: null }),
    'Hi Trinity, I’m interested in the 3 BHK at Lakeview in Kundannoor. Could you share the current price and available floors?',
  );
  assert.match(whatsappMessage({ project: 'nova', bhk: 3, planId: 'nova-d' }), /Plan D \(3 BHK\) at Nova in Kakkanad/);
  assert.match(whatsappMessage({ project: 'lakeview', bhk: 3, planId: 'lakeview-3-first' }), /Type B \(3 BHK, 1st floor, open terrace\) at Lakeview/);
  assert.match(whatsappMessage({ project: null, bhk: null, planId: null }), /comparing Trinity Nova .* Trinity Lakeview/);
  // a plan from the other project is ignored
  assert.match(whatsappMessage({ project: 'lakeview', bhk: null, planId: 'nova-c' }), /Trinity Lakeview in Kundannoor/);
});

test('wa.me link only pre-fills text', () => {
  assert.equal(whatsappUrl('919846011111', 'Hi & bye'), 'https://wa.me/919846011111?text=Hi%20%26%20bye');
});

test('URL selection: unknown project falls back to general; plan from another project is dropped', () => {
  assert.equal(parseSelection(new URLSearchParams('project=foo')).view, null);
  assert.equal(parseSelection(new URLSearchParams('project=lakeview&plan=nova-c')).planId, null);
  const s = parseSelection(new URLSearchParams('project=nova&plan=nova-c'));
  assert.deepEqual([s.view, s.bhk, s.planId], ['nova', 4, 'nova-c']);
});

test('project data: Nova plans and exact Lakeview values', () => {
  assert.deepEqual(visiblePlans('nova', 3).map((p) => [p.name, p.areas.carpet, p.areas.builtUp, p.areas.saleable]), [
    ['Plan B', 1340, 1623, 2030],
    ['Plan A', 1349, 1632, 2040],
    ['Plan D', 1415, 1772, 2216],
  ]);
  assert.equal(findPlan('nova-c')?.areas.saleable, 2742);
  assert.equal(findPlan('lakeview-3-typical')?.areas.saleable, 2378.13);
  assert.equal(findPlan('lakeview-4-typical')?.areas.saleable, 3101.64);
  assert.equal(findPlan('lakeview-3-typical')?.areas.builtUp, null); // never inferred
  assert.equal(findPlan('lakeview-4-even')?.areas.saleable, 3218.7);
  assert.equal(findPlan('lakeview-4-first')?.areas.openTerrace, 1057.71);
  // The odd typical floor stays first: it is the size quoted in the hero.
  assert.deepEqual(visiblePlans('lakeview', 3).map((p) => p.id), ['lakeview-3-typical', 'lakeview-3-even', 'lakeview-3-first']);
  assert.deepEqual(typicalPlans('lakeview', 3).map((p) => p.id), ['lakeview-3-typical']);
  assert.equal(typicalPlans('nova', 3).length, 3);
});
