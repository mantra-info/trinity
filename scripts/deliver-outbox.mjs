#!/usr/bin/env node
/**
 * Delivers queued CRM / Meta CAPI / GA4 events that are due for a retry.
 * Leads are delivered straight after each enquiry; this catches anything that failed.
 *
 *   npm run worker                    # once
 *   npm run worker -- --replay-dead   # also re-queue deliveries that exhausted their retries
 *   npm run worker -- --every 60      # loop, every 60 seconds
 *
 * Reads SITE_URL and CRON_SECRET from the environment (or .env.local).
 * Exits with status 1 if the request fails or anything is in the "dead" state.
 */
import fs from 'node:fs';

if (fs.existsSync('.env.local')) process.loadEnvFile?.('.env.local');

const args = process.argv.slice(2);
const replayDead = args.includes('--replay-dead');
const everyIdx = args.indexOf('--every');
const every = everyIdx >= 0 ? Number(args[everyIdx + 1]) : 0;

const site = (process.env.SITE_URL ?? 'http://localhost:3140').replace(/\/$/, '');
const secret = process.env.CRON_SECRET;
if (!secret) {
  console.error('CRON_SECRET is not set.');
  process.exit(2);
}

async function runOnce(replay) {
  const url = `${site}/api/outbox/run${replay ? '?replayDead=1' : ''}`;
  const res = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${secret}` } });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  const data = await res.json();
  console.log(new Date().toISOString(), JSON.stringify({ replayed: data.replayed, report: data.report, summary: data.summary }));
  return Object.entries(data.summary ?? {}).some(([k, n]) => k.endsWith(':dead') && n > 0);
}

if (every > 0) {
  let first = true;
  for (;;) {
    try {
      await runOnce(first && replayDead);
    } catch (e) {
      console.error(new Date().toISOString(), e.message);
    }
    first = false;
    await new Promise((r) => setTimeout(r, every * 1000));
  }
} else {
  try {
    const dead = await runOnce(replayDead);
    if (dead) console.warn('Some deliveries are dead: fix the cause, then run with --replay-dead.');
    process.exit(dead ? 1 : 0);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
