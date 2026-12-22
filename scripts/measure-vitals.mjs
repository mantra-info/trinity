#!/usr/bin/env node
/**
 * Lab measurement of LCP, CLS and INP on a throttled mobile profile.
 * Usage: node scripts/measure-vitals.mjs [baseUrl] [runs]
 * Profile: 412×915 @2.625x, Slow 4G (150 ms RTT, 1.6 Mbps down, 750 kbps up), 4× CPU slowdown,
 * cold cache each run. Interactions: switch project tab, choose 4 BHK, open the enquiry dialog, type a name.
 */
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:3140';
const runs = Number(process.argv[3] ?? 3);
const routes = ['/homes', '/homes?project=nova', '/homes?project=lakeview'];

const observe = () => {
  window.__v = { lcp: 0, lcpEl: '', cls: 0, inp: new Map() };
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) {
      window.__v.lcp = e.startTime;
      window.__v.lcpEl = e.element ? `${e.element.tagName.toLowerCase()}${e.element.className ? '.' + String(e.element.className).split(' ')[0] : ''}` : '';
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (!e.hadRecentInput) window.__v.cls += e.value;
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) {
      if (!e.interactionId) continue;
      window.__v.inp.set(e.interactionId, Math.max(window.__v.inp.get(e.interactionId) ?? 0, e.duration));
    }
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
};

const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const browser = await chromium.launch({ channel: 'chrome' });
const results = [];

for (const route of routes) {
  const samples = [];
  for (let i = 0; i < runs; i++) {
    const ctx = await browser.newContext({
      viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    });
    // Measure with tags declined, as the page renders before any consent choice.
    await ctx.addInitScript(observe);
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(base + route, { waitUntil: 'load' });
    await page.waitForTimeout(1500);

    // Interactions (taps), as a visitor would.
    const tap = async (loc) => { await loc.scrollIntoViewIfNeeded(); await loc.tap(); await page.waitForTimeout(400); };
    const decline = page.getByRole('button', { name: 'Decline optional' }).first();
    if (await decline.isVisible().catch(() => false)) await tap(decline);
    await tap(page.locator('#plans .project-tab').last());
    await tap(page.locator('#compare .segmented__opt').last());
    await tap(page.locator('.mobile-bar').getByRole('button', { name: /Enquire/ }));
    const name = page.locator('dialog[open] input[autocomplete="name"]');
    if (await name.isVisible().catch(() => false)) { await name.pressSequentially('Asha', { delay: 80 }); await page.waitForTimeout(300); }

    const v = await page.evaluate(() => ({ lcp: window.__v.lcp, lcpEl: window.__v.lcpEl, cls: window.__v.cls, inp: Math.max(0, ...window.__v.inp.values()), n: window.__v.inp.size }));
    samples.push(v);
    await ctx.close();
  }
  results.push({
    route,
    lcp_ms: Math.round(median(samples.map((s) => s.lcp))),
    lcp_element: samples.at(-1).lcpEl,
    cls: Number(median(samples.map((s) => s.cls)).toFixed(3)),
    inp_ms: Math.round(median(samples.map((s) => s.inp))),
    interactions_over_16ms: samples.at(-1).n,
    runs: samples.map((s) => `${Math.round(s.lcp)}/${s.cls.toFixed(3)}/${Math.round(s.inp)}`).join(' '),
  });
}
await browser.close();
console.table(results);
