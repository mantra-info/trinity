import { test, expect } from './fixtures';

const WIDTHS = [360, 390, 768, 1440, 1920];
const ROUTES = ['/homes', '/homes?project=nova', '/homes?project=lakeview'];

test.describe('layout at the required widths', () => {
  test.skip(({ isMobile, browserName }) => !!isMobile || browserName !== 'chromium', 'width sweep runs on desktop Chrome');

  for (const width of WIDTHS) {
    test(`no sideways scroll and 44 px targets at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 1024 ? 800 : 900 });
      for (const route of ROUTES) {
        await page.goto(route);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${route} @${width}`).toBeLessThanOrEqual(0);
        const small = await page.evaluate(() => {
          // Standalone controls; links inside a sentence are exempt (WCAG 2.5.8 inline exception).
          const sel = 'button, .btn, input:not([type=checkbox]):not([type=radio]), select, summary, .choice, .project-tab, .mobile-bar__btn, .site-header__nav a, .site-footer a:not(p a)';
          return [...document.querySelectorAll<HTMLElement>(sel)]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              const st = getComputedStyle(el);
              return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && !el.closest('.honeypot, .phone__popover');
            })
            .filter((el) => el.getBoundingClientRect().height < 43.5)
            .map((el) => `${el.tagName}.${el.className} "${el.textContent?.trim().slice(0, 30)}" h=${el.getBoundingClientRect().height}`);
        });
        expect(small, `${route} @${width}`).toEqual([]);
      }
    });
  }
});

test('sticky header and bottom bar never cover the focused form field', async ({ page, isMobile }) => {
  // Smooth scrolling animates the focus scroll; measure the settled position.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/homes?project=nova');
  const form = page.locator('#enquire form');
  const fields = form.locator('input:not([type=hidden]):not([tabindex="-1"]), select, textarea');
  const n = await fields.count();
  await form.locator('input').first().focus();
  for (let i = 0; i < n; i++) {
    const f = fields.nth(i);
    if (!(await f.isVisible())) continue;
    await f.focus();
    // wait for the (smooth) focus scroll to settle
    await page.waitForFunction(() => new Promise((r) => { const y = scrollY; setTimeout(() => r(scrollY === y), 120); }));
    const box = await f.boundingBox();
    const headerBottom = await page.locator('.site-header').evaluate((e) => e.getBoundingClientRect().bottom);
    const barTop = isMobile ? await page.locator('.mobile-bar').evaluate((e) => e.getBoundingClientRect().top) : await page.evaluate(() => innerHeight);
    expect(box!.y, `field ${i} under header`).toBeGreaterThanOrEqual(headerBottom - 1);
    expect(box!.y + box!.height, `field ${i} under bottom bar`).toBeLessThanOrEqual(barTop + 1);
  }
});

test('every link works and in-page anchors exist', async ({ page, request }) => {
  for (const route of ROUTES) {
    await page.goto(route);
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href')!));
    for (const href of hrefs) {
      expect(href, route).not.toBe('#');
      expect(href.trim(), route).not.toBe('');
      if (href.startsWith('#')) {
        expect(await page.locator(`[id="${href.slice(1)}"]`).count(), `${route} ${href}`).toBe(1);
      } else if (href.startsWith('/')) {
        expect((await request.get(href)).status(), href).toBeLessThan(400);
      } else {
        expect(href, route).toMatch(/^(https:\/\/|tel:\+|mailto:)/);
      }
    }
  }
});

test('public copy carries no unverified price, registration or placeholder', async ({ request }) => {
  for (const route of ROUTES) {
    const html = await (await request.get(route)).text();
    const text = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ');
    for (const banned of [/₹/, /\bRs\.?\s?\d/i, /\blakh/i, /\bcrore/i, /165\/2026/, /\bTODO\b/, /lorem/i, /placeholder/i, /\bTBD\b/, /starting from/i, /possession/i, /ready to move/i, /\breturns?\b/i, /water view/i, /lake access/i, /\b\d+(\.\d+)?\s?km\b/i, /\bminutes? (drive|away)\b/i, /metro (station|opening)/i]) {
      expect(text, `${route} contains ${banned}`).not.toMatch(banned);
    }
    // Every render is labelled.
    expect(text).toContain('Artist’s impression');
  }
});

test('keyboard users can reach the main actions with visible focus', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'keyboard check on desktop');
  await page.goto('/homes');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  const outline = await page.getByRole('link', { name: 'Skip to content' }).evaluate((e) => getComputedStyle(e).outlineStyle);
  expect(outline).not.toBe('none');
  for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement?.tagName);
  expect(['A', 'BUTTON', 'INPUT']).toContain(focused);
});
