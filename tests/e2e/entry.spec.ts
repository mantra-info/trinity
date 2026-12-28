import { test, expect } from './fixtures';

test.describe('Entry experiences on /homes', () => {
  test('generic traffic sees both neighbourhoods immediately and nothing is preselected', async ({ page }) => {
    await page.goto('/homes');
    await expect(page.locator('h1')).toHaveText('3 & 4 BHK apartments in Kakkanad and Kundannoor');
    const choices = page.getByRole('list', { name: 'Choose a location' }).getByRole('listitem');
    await expect(choices).toHaveCount(2);
    for (const [name, locality] of [
      ['Trinity Nova', 'Kakkanad'],
      ['Trinity Lakeview', 'Kundannoor'],
    ]) {
      const card = choices.filter({ hasText: name });
      await expect(card.getByRole('heading', { name: new RegExp(name) })).toBeInViewport();
      await expect(card.getByText(locality, { exact: false }).first()).toBeInViewport();
      await expect(card.getByRole('button', { name: `Explore ${name.split(' ')[1]}` })).toBeVisible();
    }
    // Equal weight: both cards have the same width.
    const [a, b] = await choices.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
    expect(Math.abs(a - b)).toBeLessThanOrEqual(1);
    await expect(page.getByRole('link', { name: 'Compare floor plans' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Help me choose' })).toBeVisible();
    // No project assigned silently.
    await expect(page.locator('[aria-pressed="true"].project-tab')).toHaveCount(0);
    await expect(page.locator('#enquire .selection-summary__value')).toHaveText('Help me choose');
    expect(new URL(page.url()).searchParams.get('project')).toBeNull();
  });

  test('picture cards show both buildings and open the chosen one', async ({ page }) => {
    await page.goto('/homes');
    const cards = page.locator('.project-card');
    await expect(cards).toHaveCount(2);
    for (const i of [0, 1]) await expect(cards.nth(i)).toContainText('Artist’s impression');
    await cards.nth(1).getByRole('button', { name: 'See Lakeview homes' }).click();
    await expect(page.locator('h1')).toContainText('Trinity Lakeview');
    await expect(cards).toHaveCount(0);
  });

  test('both names and locations fit on a 360 px screen without swiping', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/homes');
    for (const t of ['Trinity Nova', 'Trinity Lakeview', 'Kakkanad', 'Kundannoor']) {
      await expect(page.getByRole('list', { name: 'Choose a location' }).getByText(t).first()).toBeInViewport();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('Nova campaign opens with Nova, Kakkanad and its elevation', async ({ page }) => {
    await page.goto('/homes?project=nova&utm_source=google');
    await expect(page.locator('h1')).toContainText('Trinity Nova · Kakkanad, Kochi');
    await expect(page.locator('h1')).toContainText('Spacious 3 & 4 BHK homes near Infopark');
    await expect(page.getByRole('img', { name: /Trinity Nova tower at dusk/ }).first()).toBeVisible();
    await expect(page.locator('.hero-project__copy')).toContainText('Saleable area');
    await expect(page.getByRole('link', { name: 'Compare both projects' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'View floor plans' })).toBeVisible();
    await expect(page.locator('#hero-form .selection-summary__value')).toHaveText('Trinity Nova');
    await expect(page.locator('#hero-form').getByRole('button', { name: 'Get Nova pricing' })).toBeVisible();
  });

  test('Lakeview campaign opens with Lakeview, Kundannoor and the floor note', async ({ page }) => {
    await page.goto('/homes?project=lakeview');
    await expect(page.locator('h1')).toContainText('Trinity Lakeview · Kundannoor, Kochi');
    await expect(page.locator('h1')).toContainText('3 & 4 BHK homes near Crowne Plaza, Kundannoor');
    await expect(page.locator('.size-facts')).toContainText('approx. 2,378 sq. ft.');
    await expect(page.locator('.size-facts')).toContainText('approx. 3,102 sq. ft.');
    await expect(page.locator('.size-facts')).toContainText('Areas vary by floor');
    await expect(page.getByRole('link', { name: 'Compare both projects' })).toBeVisible();
    await expect(page.locator('#hero-form').getByRole('button', { name: 'Get Lakeview pricing' })).toBeVisible();
  });

  test('the right hero is in the first server response (no client switch)', async ({ request }) => {
    for (const [q, text] of [
      ['', '3 &amp; 4 BHK apartments in Kakkanad and Kundannoor'],
      ['?project=nova', 'Spacious 3 &amp; 4 BHK homes near Infopark'],
      ['?project=lakeview', '3 &amp; 4 BHK homes near Crowne Plaza, Kundannoor'],
      ['?project=unknown', '3 &amp; 4 BHK apartments in Kakkanad and Kundannoor'],
    ]) {
      const html = await (await request.get(`/homes${q}`)).text();
      const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '';
      expect(h1, q).toContain(text);
    }
  });

  test('#compare lands below the sticky header', async ({ page }) => {
    await page.goto('/homes#compare');
    await expect(page.getByRole('heading', { name: /like for like/ })).toBeInViewport();
    const headerBottom = await page.locator('.site-header').evaluate((e) => e.getBoundingClientRect().bottom);
    const top = await page.locator('#compare .kicker').first().evaluate((e) => e.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(headerBottom - 1);
    expect((await page.evaluate(() => (window.dataLayer ?? []).filter((e: any) => e?.event === 'project_compare'))).length).toBe(1);
  });

  test('root redirects to /homes keeping campaign parameters', async ({ page }) => {
    await page.goto('/?project=lakeview&utm_campaign=lv');
    expect(new URL(page.url()).pathname).toBe('/homes');
    expect(new URL(page.url()).searchParams.get('utm_campaign')).toBe('lv');
    await expect(page.locator('h1')).toContainText('Lakeview');
  });
});
