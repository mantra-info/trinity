import { test, expect, events } from './fixtures';

test('switching projects updates every related view, keeps campaign parameters and history', async ({ page }) => {
  await page.goto('/homes?project=nova&utm_source=google&utm_medium=cpc&utm_campaign=nova_search&gclid=TEST-GCLID-1');
  await expect(page.locator('h1')).toContainText('Infopark');
  await expect(page.locator('#plans h2')).toHaveText('Trinity Nova floor plans');

  await page.getByRole('button', { name: 'See Trinity Lakeview, Kundannoor' }).click();
  await expect(page.locator('h1')).toContainText('Crowne Plaza');

  const url = new URL(page.url());
  expect(url.searchParams.get('project')).toBe('lakeview');
  expect(url.searchParams.get('utm_source')).toBe('google');
  expect(url.searchParams.get('utm_campaign')).toBe('nova_search');
  expect(url.searchParams.get('gclid')).toBe('TEST-GCLID-1');

  // Every related element follows the switch.
  await expect(page.getByRole('img', { name: /Trinity Lakeview tower in daylight/ }).first()).toBeVisible();
  await expect(page.locator('#plans h2')).toHaveText('Trinity Lakeview floor plans');
  await expect(page.locator('#plans .plan-explorer__details')).toContainText('Type B · 3 BHK');
  await expect(page.locator('#plans .plan-explorer__details')).toContainText('2,378.13');
  await expect(page.locator('#plans').getByRole('button', { name: 'Get the brochure' })).toBeVisible();
  await expect(page.locator('#gallery h2')).toHaveText('Inside Trinity Lakeview');
  await expect(page.locator('#gallery .gallery__caption').first()).toContainText('planted balconies');
  await expect(page.locator('#location h2')).toContainText('Kundannoor');
  await expect(page.locator('#location')).toContainText('Crowne Plaza Kochi');
  await expect(page.locator('#hero-form .selection-summary__value')).toHaveText('Trinity Lakeview');
  await expect(page.locator('#enquire .selection-summary__value')).toHaveText('Trinity Lakeview');

  await page.locator('#enquire').getByRole('button', { name: 'WhatsApp' }).click();
  const wa = page.getByRole('dialog', { name: 'Message Trinity on WhatsApp' });
  await expect(wa.getByRole('textbox')).toHaveValue(/Trinity Lakeview in Kundannoor/);
  await wa.getByRole('button', { name: 'Close' }).click();

  expect((await events(page, 'project_view')).map((e) => e.project)).toEqual(['nova', 'lakeview']);

  // Back, forward and refresh restore the intended view.
  await page.goBack();
  await expect(page.locator('h1')).toContainText('Infopark');
  await expect(page.locator('#plans h2')).toHaveText('Trinity Nova floor plans');
  expect(new URL(page.url()).searchParams.get('utm_campaign')).toBe('nova_search');
  await page.goForward();
  await expect(page.locator('h1')).toContainText('Crowne Plaza');
  await page.reload();
  await expect(page.locator('h1')).toContainText('Crowne Plaza');
});

test('bedroom preference is kept across projects and a plan from the old project is cleared', async ({ page }) => {
  await page.goto('/homes?project=nova');
  const plans = page.locator('#plans');
  await plans.getByRole('radio', { name: '4 BHK' }).check();
  await expect(plans.getByRole('button', { name: /Plan C · 4 BHK/ })).toHaveAttribute('aria-pressed', 'true');
  await plans.getByRole('button', { name: /Plan C · 4 BHK/ }).click();
  expect(new URL(page.url()).searchParams.get('plan')).toBe('nova-c');

  await plans.getByRole('button', { name: /Lakeview/ }).first().click();
  await expect(plans.locator('h2')).toHaveText('Trinity Lakeview floor plans');
  await expect(plans.getByRole('radio', { name: '4 BHK' })).toBeChecked();
  await expect(plans.locator('.plan-explorer__details')).toContainText('Type A · 4 BHK');
  await expect(plans.locator('.plan-explorer__details')).toContainText('3,101.64');
  const u = new URL(page.url());
  expect(u.searchParams.get('plan')).toBeNull();
  expect(u.searchParams.get('bhk')).toBe('4');
});

test('compare shows both projects for the chosen BHK with one pricing action each', async ({ page }) => {
  await page.goto('/homes');
  const compare = page.locator('#compare');
  await compare.scrollIntoViewIfNeeded();
  await expect(compare).toContainText('2,030 / 2,040 / 2,216 sq. ft.');
  await expect(compare).toContainText('Approx. 2,378.13 / 2,451.05 sq. ft.');
  await compare.getByRole('radio', { name: '4 BHK' }).check();
  await expect(compare).toContainText('2,742 sq. ft.');
  await expect(compare).toContainText('Approx. 3,101.64 / 3,218.7 sq. ft.');
  await expect(compare.getByRole('button', { name: /price list/ })).toHaveCount(2);
  await expect(compare.getByRole('button', { name: 'Request Nova price list' })).toBeVisible();
  await expect(compare.getByRole('button', { name: 'Request Lakeview price list' })).toBeVisible();
  expect((await events(page, 'project_compare')).some((e) => e.bhk === 4)).toBe(true);
});
