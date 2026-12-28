import type { Page } from '@playwright/test';
import { events, expect, fillContact, leadsByPhone, test, uniquePhone } from './fixtures';

const dialog = 'dialog[open]';

/** project_view fires once the page is interactive, which is when the 30 seconds start. */
async function ready(page: Page) {
  await expect.poll(async () => (await events(page, 'project_view')).length).toBeGreaterThan(0);
}

test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

test('the short form opens once, 30 seconds after arrival', async ({ page }) => {
  await page.goto('/homes?project=lakeview');
  await ready(page);
  await page.clock.runFor(27_000);
  await expect(page.locator(dialog)).toHaveCount(0);
  await page.clock.runFor(5_000);
  const box = page.getByRole('dialog', { name: /Lakeview/ });
  await expect(box).toBeVisible();
  await expect(box.getByLabel(/^Name/)).toBeVisible();
  await expect(box.getByLabel(/^Email/)).toHaveCount(0);
  await box.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator(dialog)).toHaveCount(0);

  await page.clock.runFor(60_000);
  await expect(page.locator(dialog)).toHaveCount(0);
  await page.reload();
  await ready(page);
  await page.clock.runFor(60_000);
  await expect(page.locator(dialog)).toHaveCount(0);
});

test('an enquiry sent from it is saved, and later visits are left alone', async ({ page }) => {
  await page.goto('/homes?project=nova');
  await ready(page);
  await page.clock.runFor(32_000);
  const box = page.getByRole('dialog');
  const phone = uniquePhone();
  await fillContact(box, 'Timed Buyer', phone);
  await box.getByRole('button', { name: 'Get Nova pricing' }).click();
  await expect(box.getByText('Thanks, Timed', { exact: false })).toBeVisible();
  expect(leadsByPhone(`+91${phone}`)).toHaveLength(1);
  expect((await events(page, 'generate_lead'))[0]).toMatchObject({ form_location: 'timed_popup', enquiry_project: 'nova' });

  await page.evaluate(() => sessionStorage.clear()); // a new visit
  await page.reload();
  await ready(page);
  await page.clock.runFor(60_000);
  await expect(page.locator(dialog)).toHaveCount(0);
});

test('it waits while the visitor is filling in a form on the page', async ({ page }) => {
  await page.goto('/homes?project=nova');
  await ready(page);
  const name = page.locator('#main form.enquiry').first().getByLabel(/^Name/);
  await name.fill('Asha');
  await page.clock.runFor(60_000);
  await expect(page.locator(dialog)).toHaveCount(0);
  await name.fill('');
  await name.blur();
  await page.clock.runFor(2_000);
  await expect(page.locator(dialog)).toHaveCount(1);
});

test('it does not appear after the visitor has opened the form themselves', async ({ page }) => {
  await page.goto('/homes?project=lakeview');
  await ready(page);
  await page.locator('#main').getByRole('button', { name: /site visit/i }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await page.clock.runFor(60_000);
  await expect(page.locator(dialog)).toHaveCount(0);
});
