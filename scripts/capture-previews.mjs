#!/usr/bin/env node
/** Full-page previews: node scripts/capture-previews.mjs [baseUrl]  → docs/previews/*.jpg */
import fs from 'node:fs';
import { chromium, webkit } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:3140';
const out = 'docs/previews';
fs.mkdirSync(out, { recursive: true });
const variants = { general: '/homes', nova: '/homes?project=nova', lakeview: '/homes?project=lakeview' };
const shots = [
  ...[360, 390, 768, 1440, 1920].map((w) => ({ engine: 'chrome', width: w, mobile: w < 768 })),
  { engine: 'webkit', width: 390, mobile: true },
];

for (const { engine, width, mobile } of shots) {
  const browser = engine === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
  for (const [name, route] of Object.entries(variants)) {
    const ctx = await browser.newContext({ viewport: { width, height: mobile ? 800 : 900 }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile && engine === 'chrome', hasTouch: mobile, reducedMotion: 'reduce' });
    await ctx.addInitScript(() => localStorage.setItem('trinity:consent:v1', JSON.stringify({ analytics: false, ads: false, at: Date.now() })));
    const page = await ctx.newPage();
    await page.goto(base + route, { waitUntil: 'networkidle' });
    for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += 600) {
      await page.evaluate((v) => scrollTo(0, v), y);
      await page.waitForTimeout(60);
    }
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(300);
    const file = `${out}/${name}-${width}${engine === 'webkit' ? '-webkit' : ''}.jpg`;
    await page.screenshot({ path: file, fullPage: true, type: 'jpeg', quality: 70 });
    // First screen, as a visitor sees it on arrival.
    await page.screenshot({ path: file.replace('.jpg', '-fold.jpg'), type: 'jpeg', quality: 80 });
    console.log(file);
    await ctx.close();
  }
  await browser.close();
}
