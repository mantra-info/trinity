import { test, expect, events } from './fixtures';

test('floor plan drawing opens full screen with zoom, without registration', async ({ page }) => {
  await page.goto('/homes?project=nova');
  await page.locator('#plans').getByRole('button', { name: /Plan D · 3 BHK/ }).click();
  await page.locator('#plans').getByRole('button', { name: /Open Plan D drawing/ }).click();
  const viewer = page.getByRole('dialog', { name: /Trinity Nova · Plan D · 3 BHK/ });
  await expect(viewer).toBeVisible();
  await expect(viewer).toContainText('2,216 sq. ft. saleable');
  await viewer.getByRole('button', { name: 'Zoom in' }).click();
  await expect(viewer.locator('output')).toHaveText('140%');
  await viewer.getByRole('button', { name: 'Reset' }).click();
  await expect(viewer.locator('output')).toHaveText('100%');
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  const views = await events(page, 'floor_plan_view');
  expect(views.map((v) => v.ui_location)).toEqual(['plan_selector', 'drawing_open']);
  expect(views[1]).toMatchObject({ project: 'nova', plan_id: 'nova-d', bhk: 3 });
});

test('general view opens a plan from either project, switching to it', async ({ page }) => {
  await page.goto('/homes');
  const plans = page.locator('#plans');
  await expect(plans.locator('h2')).toHaveText('Choose a project to open its floor plans');
  // Every drawing is here without choosing a building or a bedroom count first.
  await expect(plans.locator('.plan-group--nova .plan-card')).toHaveCount(4);
  await expect(plans.locator('.plan-group--lakeview .plan-card')).toHaveCount(6);
  await expect(plans.locator('.floor-layouts--nova .floor-layout')).toHaveCount(4);
  await expect(plans.locator('.floor-layouts--lakeview .floor-layout')).toHaveCount(7);
  await plans.getByRole('button', { name: /Upper ground floor/ }).click();
  const viewer = page.getByRole('dialog', { name: 'Trinity Nova · Upper ground floor' });
  await expect(viewer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await plans.getByRole('button', { name: /Type B · 3 BHK.*Odd floors/ }).click();
  await expect(plans.locator('h2')).toHaveText('Trinity Lakeview floor plans');
  expect(new URL(page.url()).searchParams.get('plan')).toBe('lakeview-3-typical');
});

test('Nova plans show the balcony areas Trinity supplied', async ({ page }) => {
  await page.goto('/homes?project=nova');
  await expect(page.locator('#plans .plan-explorer__details')).toContainText('162 sq. ft.');
  await expect(page.locator('#compare')).toContainText('162 / 160 / 229 sq. ft.');
  await expect(page.locator('#amenities').getByText('EV charging spots')).toBeVisible();
});

test('Lakeview shows every floor variant and the whole-floor layouts', async ({ page }) => {
  await page.goto('/homes?project=lakeview&bhk=4');
  const plans = page.locator('#plans');
  await expect(plans.locator('.plan-option')).toHaveCount(6);
  await plans.getByRole('button', { name: /Type A · 4 BHK.*1st floor/ }).click();
  await expect(plans.locator('.plan-explorer__details')).toContainText('3,218.7 sq. ft.');
  await expect(plans.locator('.plan-explorer__details')).toContainText('1,057.71 sq. ft.');
  await expect(plans.locator('.floor-layout')).toHaveCount(7);
  await plans.getByRole('button', { name: /^Terrace/ }).click();
  await expect(page.getByRole('dialog', { name: 'Trinity Lakeview · Terrace' })).toBeVisible();
});

test('amenities and specifications are on show, with nothing to open', async ({ page, isMobile }) => {
  await page.goto('/homes?project=lakeview');
  if (!isMobile) await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Amenities' }).click();
  const section = page.locator('#amenities');
  await expect(section.locator('h2')).toHaveText('What you get at Trinity Lakeview');
  await expect(section.getByText('Drivers’ room')).toBeVisible();
  // Every amenity has an icon, and each one exists in the icon file.
  const sprite = await (await page.request.get('/media/amenity-icons.svg')).text();
  const icons = await section.locator('.amenity-grid use').evaluateAll((els) => els.map((e) => e.getAttribute('href')!.split('#')[1]));
  expect(icons).toHaveLength(await section.locator('.amenity-grid li').count());
  for (const id of icons) expect(sprite).toContain(`<symbol id="${id}"`);
  await expect(section.getByText('Two automatic lifts.')).toBeVisible();
  await expect(section.getByText('Two coats of interior emulsion', { exact: false })).toBeVisible();
  await section.getByRole('button', { name: /Nova/ }).click();
  await expect(section.locator('h2')).toHaveText('What you get at Trinity Nova');
  await expect(section.getByText('Drivers’ room')).toBeVisible();
  await expect(section.getByText('Centralised gas supply', { exact: true })).toBeVisible();
  await expect(section.getByText('Terrace garden')).toHaveCount(0);
  // All 18 common amenities in the Nova brochure, and an existing icon beside every specification.
  await expect(section.locator('.amenity-grid li')).toHaveCount(18);
  await expect(section.getByText('Round-the-clock power backup')).toBeVisible();
  await expect(section.getByText('Pile foundation.')).toBeVisible();
  const specIcons = await section.locator('.specs use').evaluateAll((els) => els.map((e) => e.getAttribute('href')!.split('#')[1]));
  expect(specIcons).toHaveLength(await section.locator('.specs dt').count());
  for (const id of specIcons) expect(sprite).toContain(`<symbol id="${id}"`);
});

test('the general view also lists what only one building has', async ({ page }) => {
  await page.goto('/homes');
  const section = page.locator('#amenities');
  await expect(section.getByRole('heading', { name: 'Also at Trinity Nova' })).toBeVisible();
  await expect(section.locator('.amenity-grid').getByText('Table tennis')).toBeVisible();
  await expect(section.getByRole('heading', { name: 'Also at Trinity Lakeview' })).toBeVisible();
});

test('gallery lightbox: keyboard, captions, labels and close', async ({ page }) => {
  await page.goto('/homes?project=lakeview');
  const gallery = page.locator('#gallery');
  await gallery.getByRole('button', { name: /View larger: Daylight façade/ }).click();
  const box = page.getByRole('dialog');
  await expect(box).toContainText('1 of 17');
  await expect(box).toContainText('Artist’s impression');
  await page.keyboard.press('ArrowRight');
  await expect(box).toContainText('2 of 17');
  await expect(box).toContainText('Entrance · Trinity Lakeview');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(box).toContainText('17 of 17');
  await box.getByRole('button', { name: 'Close' }).click();
  await expect(box).toBeHidden();
});

test('film opens in a player with sound and closes back to its button', async ({ page, browserName }) => {
  await page.goto('/homes?project=lakeview');
  const play = page.locator('#gallery').getByRole('button', { name: /Play The Lakeview film/ });
  await play.click();
  const box = page.getByRole('dialog');
  await expect(box).toContainText('The Lakeview film');
  const video = box.locator('video');
  await expect(video).toHaveAttribute('controls', '');
  expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(false);
  // H.264 is always offered, so every browser has a file it can play.
  await expect(video.locator('source[type="video/mp4"]')).toHaveAttribute('src', '/media/films/lakeview-film.mp4');
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  // Safari never focuses a button on click, so there is no focus to hand back there.
  if (browserName !== 'webkit') await expect(play).toBeFocused();
  // Nova's film has no soundtrack and says so; the general view offers Trinity's brand film.
  await page.goto('/homes?project=nova');
  await expect(page.locator('#gallery').getByRole('button', { name: 'Play The Nova film (0:34, no sound)' })).toBeVisible();
  for (const f of ['nova.mp4', 'nova.av1.mp4', 'films/nova-film.mp4', 'films/nova-film.av1.mp4', 'films/nova-film.jpg']) expect((await page.request.head(`/media/${f}`)).status(), f).toBe(200);
  await page.goto('/homes');
  await expect(page.locator('#gallery').getByRole('button', { name: /Play Ideas for Living/ })).toBeVisible();
});

test('gallery swipes on touch screens', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only');
  await page.goto('/homes?project=nova');
  await page.locator('#gallery').getByRole('button', { name: /View larger/ }).first().click();
  const stage = page.locator('.lightbox__stage');
  const b = (await stage.boundingBox())!;
  await stage.dispatchEvent('pointerdown', { clientX: b.x + b.width * 0.8, clientY: b.y + b.height / 2, pointerType: 'touch' });
  await stage.dispatchEvent('pointerup', { clientX: b.x + b.width * 0.2, clientY: b.y + b.height / 2, pointerType: 'touch' });
  await expect(page.getByRole('dialog')).toContainText('2 of 17');
});

test('WhatsApp message is previewable and never sent automatically', async ({ page }) => {
  await page.goto('/homes?project=lakeview&bhk=3');
  await page.locator('#enquire').getByRole('button', { name: 'WhatsApp' }).click();
  const d = page.getByRole('dialog', { name: 'Message Trinity on WhatsApp' });
  await expect(d.getByRole('textbox')).toHaveValue(
    'Hi Trinity, I’m interested in the 3 BHK at Lakeview in Kundannoor. Could you share the current price and available floors?',
  );
  await d.getByRole('textbox').fill('Hi Trinity, edited message');
  const link = d.getByRole('link', { name: 'Open WhatsApp' });
  await expect(link).toHaveAttribute('href', 'https://wa.me/919846011111?text=Hi%20Trinity%2C%20edited%20message');
  await link.click();
  expect(await events(page, 'whatsapp_click')).toHaveLength(1);
});

test('phone taps are tracked without personal data', async ({ page }) => {
  await page.goto('/homes?project=nova');
  await page.locator('#enquire a[href^="tel:"]').evaluate((a: HTMLAnchorElement) => {
    a.addEventListener('click', (e) => e.preventDefault(), { once: true });
    a.click();
  });
  const ev = await events(page, 'phone_click');
  expect(ev).toEqual([{ event: 'phone_click', project: 'nova', ui_location: 'visit_section' }]);
});

test('country code is searchable with India as default', async ({ page }) => {
  await page.goto('/homes?project=nova');
  const form = page.locator('#hero-form');
  await expect(form.getByRole('button', { name: /Country code: India \+91/ })).toBeVisible();
  await form.getByRole('button', { name: /Country code/ }).click();
  await page.getByRole('combobox', { name: 'Search countries' }).fill('emir');
  await page.keyboard.press('Enter');
  await expect(form.getByRole('button', { name: /Country code: United Arab Emirates \+971/ })).toBeVisible();
});

test('desktop has a floating WhatsApp button; phones use the bottom bar', async ({ page, isMobile }) => {
  await page.goto('/homes?project=nova');
  const float = page.getByRole('button', { name: 'Chat on WhatsApp' });
  if (isMobile) return expect(float).toBeHidden();
  await expect(float).toBeInViewport();
  await page.locator('#amenities').scrollIntoViewIfNeeded();
  await expect(float).toBeInViewport();
  await float.click();
  const d = page.getByRole('dialog', { name: 'Message Trinity on WhatsApp' });
  await expect(d.getByRole('textbox')).toHaveValue(/Trinity Nova in Kakkanad/);
  await d.getByRole('link', { name: 'Open WhatsApp' }).click();
  expect((await events(page, 'whatsapp_click'))[0]).toMatchObject({ ui_location: 'floating_button' });
});

test.describe('before a cookie choice', () => {
  test.use({ consent: 'none' });
  test('the cookie banner leaves the floating WhatsApp button clear', async ({ page, isMobile }) => {
    test.skip(isMobile, 'desktop only');
    await page.goto('/homes');
    await expect(page.getByRole('region', { name: 'Cookie choices' })).toBeVisible();
    await page.getByRole('button', { name: 'Chat on WhatsApp' }).click();
    await expect(page.getByRole('dialog', { name: 'Message Trinity on WhatsApp' })).toBeVisible();
  });
});

test('mobile bar offers Call, WhatsApp and Enquire', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile only');
  await page.goto('/homes?project=nova');
  const bar = page.getByRole('region', { name: 'Quick contact' });
  await expect(bar.getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:+919846011111');
  await expect(bar.getByRole('button', { name: 'WhatsApp' })).toBeVisible();
  await bar.getByRole('button', { name: 'Enquire' }).click();
  await expect(page.getByRole('dialog', { name: 'Request Nova price list' })).toBeVisible();
});
