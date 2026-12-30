import { test, expect, events, leadsByPhone, inbox, uniquePhone, fillContact, istDate } from './fixtures';

test('a Nova ad visitor who switches to Lakeview 4 BHK keeps Nova as the campaign source', async ({ page }) => {
  await page.goto('/homes?project=nova&utm_source=google&utm_medium=cpc&utm_campaign=nova_kakkanad&gclid=GCLID-E2E-1');
  await page.getByRole('button', { name: 'See Trinity Lakeview, Kundannoor' }).click();
  const plans = page.locator('#plans');
  await plans.getByRole('radio', { name: '4 BHK' }).check();
  await plans.getByRole('button', { name: 'Request price for this plan' }).click();

  const dialog = page.getByRole('dialog', { name: 'Request Lakeview price list' });
  await expect(dialog.locator('.selection-summary__value')).toContainText('Trinity Lakeview · Type A · 4 BHK');
  const phone = uniquePhone();
  await fillContact(dialog, 'Test Buyer', phone);
  await dialog.getByRole('button', { name: 'Get pricing and availability' }).click();
  await expect(dialog.getByText('Thanks, Test. Trinity’s sales team will share the current quote and available floors for Trinity Lakeview.')).toBeVisible();

  const [lead] = leadsByPhone(`+91${phone}`);
  expect(lead).toMatchObject({
    landing_project: 'nova',
    view_project: 'lakeview',
    enquiry_project: 'lakeview',
    bhk: 4,
    plan_id: 'lakeview-4-typical',
    floor_variant_id: 'typical-3-5-7-9-11-13',
    intent: 'pricing',
    form_location: 'floor_plan',
    test_mode: 1,
  });
  expect(lead.id).toMatch(/^TRN-[0-9A-Z]{5}-[0-9A-Z]{5}$/);
  expect(JSON.parse(lead.utm_json)).toMatchObject({ utm_source: 'google', utm_campaign: 'nova_kakkanad' });
  expect(JSON.parse(lead.click_ids_json)).toEqual({ gclid: 'GCLID-E2E-1' });

  // Sales (test CRM inbox) receives Lakeview, 4 BHK and the correct plan, with Nova as campaign source.
  await expect.poll(() => inbox().find((m) => m.lead_id === lead.id), { timeout: 10_000 }).toBeTruthy();
  const msg = inbox().find((m) => m.lead_id === lead.id)!;
  expect(msg.test).toBe(true);
  expect(msg.enquiry).toMatchObject({ project: 'lakeview', bhk: 4, plan_id: 'lakeview-4-typical', floor_variant_id: 'typical-3-5-7-9-11-13', saleable_area_sqft: 3101.64 });
  expect(msg.attribution).toMatchObject({ campaign_project: 'nova', gclid: 'GCLID-E2E-1' });

  // One primary conversion, keyed by the lead id; no personal data in the data layer or URL.
  const leads = await events(page, 'generate_lead');
  expect(leads).toHaveLength(1);
  expect(leads[0]).toMatchObject({ event_id: lead.id, enquiry_project: 'lakeview', campaign_project: 'nova', bhk: '4', plan_id: 'lakeview-4-typical' });
  const dl = JSON.stringify(await page.evaluate(() => window.dataLayer));
  expect(dl).not.toContain(phone);
  expect(dl).not.toContain('Test Buyer');
  expect(page.url()).not.toContain(phone);
});

test('a double tap creates one lead and one conversion; a repeat within minutes is merged', async ({ page }) => {
  await page.goto('/homes?project=nova');
  const form = page.locator('#hero-form');
  const phone = uniquePhone();
  await fillContact(form, 'Double Tap', phone);
  // Two submits in the same tick, as a fast double tap would.
  await form.locator('form').evaluate((f: HTMLFormElement) => {
    f.requestSubmit();
    f.requestSubmit();
  });
  await expect(form.getByText(/Thanks, Double\./)).toBeVisible();
  await page.waitForTimeout(500);
  expect(leadsByPhone(`+91${phone}`)).toHaveLength(1);
  expect(await events(page, 'generate_lead')).toHaveLength(1);

  await form.getByRole('button', { name: 'Send another enquiry' }).click();
  await form.getByRole('button', { name: 'Get Nova pricing' }).click();
  await expect(form.getByText(/Thanks, Double\./)).toBeVisible();
  expect(leadsByPhone(`+91${phone}`)).toHaveLength(1);
  expect(await events(page, 'generate_lead')).toHaveLength(1);

  // Refreshing never re-counts the lead.
  await page.reload();
  expect(await events(page, 'generate_lead')).toHaveLength(0);
});

test('a failed submission shows an error, keeps the values and fires no conversion', async ({ page }) => {
  await page.goto('/homes?project=lakeview');
  const form = page.locator('#hero-form');
  const phone = uniquePhone();
  await page.route('**/api/leads', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'We could not save your enquiry. Your details are still in the form.' }) }));
  await fillContact(form, 'Retry Person', phone);
  await form.getByRole('button', { name: 'Get Lakeview pricing' }).click();
  await expect(form.getByRole('alert')).toContainText('We could not save your enquiry');
  await expect(form.getByLabel(/^Name/)).toHaveValue('Retry Person');
  await expect(form.getByRole('textbox', { name: /^Phone/ })).toHaveValue(new RegExp(phone.slice(0, 3)));
  expect(await events(page, 'generate_lead')).toHaveLength(0);
  expect(leadsByPhone(`+91${phone}`)).toHaveLength(0);

  // Offline
  await page.unroute('**/api/leads');
  await page.route('**/api/leads', (r) => r.abort());
  await form.getByRole('button', { name: 'Get Lakeview pricing' }).click();
  await expect(form.getByRole('alert')).toContainText('could not reach our server');
  expect(await events(page, 'generate_lead')).toHaveLength(0);

  // Recovery: the retry succeeds once and converts once.
  await page.unroute('**/api/leads');
  await form.getByRole('button', { name: 'Get Lakeview pricing' }).click();
  await expect(form.getByText(/Thanks, Retry\./)).toBeVisible();
  expect(leadsByPhone(`+91${phone}`)).toHaveLength(1);
  expect(await events(page, 'generate_lead')).toHaveLength(1);
});

test('field errors are announced, focused and linked', async ({ page }) => {
  await page.goto('/homes?project=nova');
  const form = page.locator('#hero-form');
  await form.getByRole('button', { name: 'Get Nova pricing' }).click();
  const alert = form.getByRole('alert');
  await expect(alert).toBeFocused();
  await expect(alert).toContainText('Enter your name.');
  await expect(alert).toContainText('Enter your phone number.');
  await expect(form.getByLabel(/^Name/)).toHaveAttribute('aria-invalid', 'true');
  const describedBy = await form.getByLabel(/^Name/).getAttribute('aria-describedby');
  await expect(page.locator(`[id="${describedBy}"]`)).toHaveText('Enter your name.');
});

test.describe('with analytics declined', () => {
  test.use({ consent: 'none' });
  test('declining optional cookies loads no tags and still allows an enquiry', async ({ page, thirdParty }) => {
    await page.goto('/homes?project=nova');
    await page.getByRole('region', { name: 'Cookie choices' }).getByRole('button', { name: 'Decline optional' }).click();
    await expect(page.getByRole('region', { name: 'Cookie choices' })).toHaveCount(0);
    const form = page.locator('#hero-form');
    const phone = uniquePhone();
    await fillContact(form, 'No Cookies', phone);
    await form.getByRole('button', { name: 'Get Nova pricing' }).click();
    await expect(form.getByText(/Thanks, No\./)).toBeVisible();
    expect(leadsByPhone(`+91${phone}`)).toHaveLength(1);
    expect(thirdParty.filter((u) => /googletagmanager|facebook/.test(u))).toEqual([]);
    const [lead] = leadsByPhone(`+91${phone}`);
    expect(JSON.parse(lead.consent_json)).toEqual({ analytics: false, ads: false });
  });

  test('accepting loads GTM and the Pixel only after consent', async ({ page, thirdParty }) => {
    await page.goto('/homes');
    await page.waitForTimeout(500);
    expect(thirdParty.filter((u) => /googletagmanager|facebook/.test(u))).toEqual([]);
    await page.getByRole('region', { name: 'Cookie choices' }).getByRole('button', { name: 'Accept all' }).click();
    await expect.poll(() => thirdParty.some((u) => u.includes('googletagmanager.com/gtm.js'))).toBe(true);
    await expect.poll(() => thirdParty.some((u) => u.includes('connect.facebook.net'))).toBe(true);
    const consent = await page.evaluate(() => (window.dataLayer ?? []).filter((e: any) => e && e[0] === 'consent').map((e: any) => [e[1], e[2].ad_storage]));
    expect(consent[0]).toEqual(['default', 'denied']);
    expect(consent.at(-1)).toEqual(['update', 'granted']);
  });
});

test('a site visit request records a preference and confirms by project', async ({ page }) => {
  await page.goto('/homes?project=nova');
  const form = page.locator('#enquire');
  await form.scrollIntoViewIfNeeded();
  await expect(form.getByRole('radio', { name: 'Visit the site' })).toBeChecked();
  const phone = uniquePhone();
  await fillContact(form, 'Visit Planner', phone);
  await form.getByLabel(/^Preferred date/).fill(istDate(3));
  await form.getByLabel(/^Preferred time/).selectOption('11:00');
  await form.getByRole('button', { name: 'Request a site visit' }).click();
  await expect(form.getByText('Thanks, Visit. Trinity’s sales team will contact you to confirm your visit to Trinity Nova.')).toBeVisible();
  const [lead] = leadsByPhone(`+91${phone}`);
  expect(lead).toMatchObject({ intent: 'visit', visit_time: '11:00', enquiry_project: 'nova' });
  expect(await events(page, 'generate_lead')).toHaveLength(1);
  expect(await events(page, 'site_visit_request')).toHaveLength(1);
});

test('a visit for an undecided buyer gets a neutral confirmation', async ({ page }) => {
  await page.goto('/homes');
  const form = page.locator('#enquire');
  await form.scrollIntoViewIfNeeded();
  const phone = uniquePhone();
  await fillContact(form, 'Undecided Buyer', phone);
  await form.getByLabel(/^Preferred date/).fill(istDate(5));
  await form.getByLabel(/^Preferred time/).selectOption('15:00');
  await form.getByRole('button', { name: 'Request a site visit' }).click();
  await expect(form.getByText('Thanks, Undecided. Trinity’s sales team will contact you to confirm your visit.')).toBeVisible();
  expect(leadsByPhone(`+91${phone}`)[0].enquiry_project).toBe('help');
});

test('email becomes required only when it is the chosen delivery method', async ({ page }) => {
  await page.goto('/homes');
  const form = page.locator('#enquire');
  await form.scrollIntoViewIfNeeded();
  await form.getByRole('radio', { name: 'Get pricing' }).check();
  await form.getByRole('radio', { name: 'Email' }).check();
  await fillContact(form, 'Mail Only', uniquePhone());
  await form.getByRole('button', { name: 'Get pricing and availability' }).click();
  await expect(form.getByRole('alert')).toContainText('Enter your email address');
  await form.getByRole('textbox', { name: /^Email/ }).fill('buyer@example.com');
  await form.getByRole('button', { name: 'Get pricing and availability' }).click();
  await expect(form.getByText(/Thanks, Mail\./)).toBeVisible();
});

test('brochure: both approved PDFs download after an enquiry; a request to sales still works', async ({ page }) => {
  await page.goto('/homes');
  const form = page.locator('#enquire');
  await form.scrollIntoViewIfNeeded();
  await form.getByRole('radio', { name: 'Get the brochure' }).check();
  await form.getByRole('button', { name: 'Edit' }).click();
  await form.getByRole('radio', { name: 'Both projects' }).check();
  await fillContact(form, 'Brochure Reader', uniquePhone());
  await form.getByRole('button', { name: 'Get the brochure' }).click();
  await expect(form.getByText(/Thanks, Brochure\./)).toBeVisible();

  const download = page.waitForEvent('download');
  await form.getByRole('link', { name: 'Download the Trinity Nova brochure (PDF)' }).click();
  expect((await download).suggestedFilename()).toBe('Trinity-Nova-Brochure.pdf');
  expect(await events(page, 'brochure_download')).toHaveLength(1);
  expect(await events(page, 'generate_lead')).toHaveLength(1);

  const second = page.waitForEvent('download');
  await form.getByRole('link', { name: 'Download the Trinity Lakeview brochure (PDF)' }).click();
  expect((await second).suggestedFilename()).toBe('Trinity-Lakeview-Brochure.pdf');

  // The request route stays as the fallback for a project whose PDF is missing.
  const status = await page.evaluate(async () => {
    const leadId = localStorage.getItem('trinity:lead-ref');
    const res = await fetch('/api/brochure-request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ leadId, project: 'lakeview' }) });
    return res.status;
  });
  expect(status).toBe(200);
  await expect.poll(() => inbox().some((m) => m.type === 'brochure.requested' && m.project === 'lakeview')).toBe(true);

  // Repeat downloads elsewhere reuse the same lead reference.
  await page.goto('/homes?project=nova');
  const link = page.locator('#plans').getByRole('link', { name: 'Download brochure' });
  await expect(link).toHaveAttribute('href', /\/api\/brochure\/nova\?ref=TRN-/);
});
