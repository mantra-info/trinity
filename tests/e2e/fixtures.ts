import { test as base, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA = process.env.E2E_DATA_DIR ?? 'storage/test-data';

type Consent = 'declined' | 'accepted' | 'none';

/** Blocks every third-party tag/network call and sets a consent state before the page loads. */
export const test = base.extend<{ consent: Consent; thirdParty: string[] }>({
  consent: ['declined', { option: true }],
  thirdParty: async ({}, use) => use([]),
  page: async ({ page, consent, thirdParty }, use) => {
    await page.context().route(/googletagmanager\.com|facebook\.net|facebook\.com|google-analytics\.com|maps\.google|wa\.me/, (route) => {
      thirdParty.push(route.request().url());
      return route.abort();
    });
    if (consent !== 'none') {
      await page.addInitScript((c) => {
        if (!localStorage.getItem('trinity:consent:v1')) localStorage.setItem('trinity:consent:v1', JSON.stringify({ analytics: c === 'accepted', ads: c === 'accepted' }));
      }, consent);
    }
    await use(page);
  },
});
export { expect };

export function db(): DatabaseSync {
  return new DatabaseSync(path.join(DATA, 'leads.sqlite'), { readOnly: true });
}

export function leadsByPhone(e164: string): Record<string, any>[] {
  const d = db();
  try {
    return d.prepare('SELECT * FROM leads WHERE phone_e164 = ?').all(e164) as Record<string, any>[];
  } finally {
    d.close();
  }
}

export function inbox(): Record<string, any>[] {
  const f = path.join(DATA, 'test-crm-inbox.jsonl');
  if (!fs.existsSync(f)) return [];
  return fs
    .readFileSync(f, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

/** A valid Indian mobile number that is unique per test run (never a real prospect: test data only). */
export function uniquePhone(): string {
  return `9${String(Date.now()).slice(-6)}${Math.floor(100 + Math.random() * 899)}`;
}

export async function events(page: Page, name: string): Promise<Record<string, any>[]> {
  return page.evaluate((n) => (window.dataLayer ?? []).filter((e: any) => e && !Array.isArray(e) && e.event === n) as any[], name);
}

export async function fillContact(scope: ReturnType<Page['locator']>, name: string, phone: string) {
  await scope.getByLabel(/^Name/).fill(name);
  await scope.getByRole('textbox', { name: /^Phone/ }).fill(phone);
}

/** YYYY-MM-DD in India time, offset by n days. */
export function istDate(n: number): string {
  return new Date(Date.now() + 5.5 * 3600_000 + n * 86_400_000).toISOString().slice(0, 10);
}
