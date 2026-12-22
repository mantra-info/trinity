import 'server-only';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDb } from './db';
import { isTestMode, serverConfig } from '@/config/server';

/**
 * Delivers queued jobs (CRM webhook, Meta Conversions API, GA4 Measurement Protocol)
 * with exponential backoff. Jobs are never deleted: after the last attempt they stay
 * as "dead" for manual replay (POST /api/outbox/run?replayDead=1).
 */

const BACKOFF_MINUTES = [1, 5, 15, 60, 180, 360, 720, 1440];
const MAX_ATTEMPTS = BACKOFF_MINUTES.length + 1;
const LOCK_MS = 60_000;
const TIMEOUT_MS = 10_000;

interface OutboxRow {
  id: number;
  lead_id: string;
  kind: string;
  dedupe_key: string;
  payload_json: string;
  attempts: number;
}

type Outcome = { ok: true; note?: string } | { ok: false; error: string; permanent?: boolean };

export interface DeliveryReport {
  claimed: number;
  delivered: number;
  failed: number;
  dead: number;
}

export async function deliverDue(limit = 25): Promise<DeliveryReport> {
  const db = getDb();
  const now = Date.now();
  // Claim due jobs atomically so concurrent runners never double-send.
  const rows = db
    .prepare(
      `UPDATE outbox SET locked_until = ?
       WHERE id IN (SELECT id FROM outbox WHERE status IN ('pending','failed') AND next_attempt_at <= ? AND locked_until < ? ORDER BY id LIMIT ?)
       RETURNING id, lead_id, kind, dedupe_key, payload_json, attempts`,
    )
    .all(now + LOCK_MS, now, now, limit) as unknown as OutboxRow[];

  const report: DeliveryReport = { claimed: rows.length, delivered: 0, failed: 0, dead: 0 };
  for (const row of rows) {
    let outcome: Outcome;
    try {
      outcome = await deliver(row);
    } catch (err) {
      outcome = { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
    const attempts = row.attempts + 1;
    if (outcome.ok) {
      db.prepare(`UPDATE outbox SET status='delivered', attempts=?, delivered_at=?, last_error=?, locked_until=0 WHERE id=?`).run(
        attempts,
        new Date().toISOString(),
        outcome.note ?? null,
        row.id,
      );
      report.delivered++;
    } else if (outcome.permanent || attempts >= MAX_ATTEMPTS) {
      db.prepare(`UPDATE outbox SET status='dead', attempts=?, last_error=?, locked_until=0 WHERE id=?`).run(attempts, outcome.error.slice(0, 500), row.id);
      report.dead++;
      console.error(`[outbox] job ${row.id} (${row.kind}) for ${row.lead_id} is dead: ${outcome.error}`);
    } else {
      const delay = BACKOFF_MINUTES[Math.min(attempts - 1, BACKOFF_MINUTES.length - 1)] * 60_000;
      db.prepare(`UPDATE outbox SET status='failed', attempts=?, next_attempt_at=?, last_error=?, locked_until=0 WHERE id=?`).run(
        attempts,
        Date.now() + delay,
        outcome.error.slice(0, 500),
        row.id,
      );
      report.failed++;
    }
  }
  return report;
}

export function replayDead(): number {
  const r = getDb().prepare(`UPDATE outbox SET status='pending', attempts=0, next_attempt_at=? WHERE status='dead'`).run(Date.now());
  return Number(r.changes);
}

export function outboxSummary(): Record<string, number> {
  const rows = getDb().prepare("SELECT kind || ':' || status AS k, COUNT(*) AS n FROM outbox GROUP BY kind, status").all() as { k: string; n: number }[];
  return Object.fromEntries(rows.map((r) => [r.k, r.n]));
}

async function deliver(row: OutboxRow): Promise<Outcome> {
  const payload = JSON.parse(row.payload_json);
  switch (row.kind) {
    case 'crm':
      return deliverCrm(row, payload);
    case 'meta_capi':
      return deliverMeta(payload);
    case 'ga4_mp':
      return deliverGa4(payload);
    default:
      return { ok: false, error: `Unknown job kind ${row.kind}`, permanent: true };
  }
}

async function post(url: string, body: string, headers: Record<string, string>): Promise<Outcome> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { method: 'POST', body, headers: { 'content-type': 'application/json', ...headers }, signal: ctrl.signal });
    if (res.ok) return { ok: true };
    const text = (await res.text().catch(() => '')).slice(0, 200);
    // 4xx other than 408/429 will not succeed on retry, but keep retrying a few times in case of misconfiguration being fixed.
    return { ok: false, error: `HTTP ${res.status} ${text}` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(t);
  }
}

async function deliverCrm(row: OutboxRow, payload: Record<string, unknown>): Promise<Outcome> {
  const url = serverConfig.crm.webhookUrl;
  if (!url || isTestMode()) {
    // Test mode: write to a local inbox file instead of Trinity's CRM.
    const file = path.resolve(serverConfig.dataDir, 'test-crm-inbox.jsonl');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, JSON.stringify({ received_at: new Date().toISOString(), ...payload }) + '\n');
    return { ok: true, note: 'test-mode sink' };
  }
  const body = JSON.stringify(payload);
  const headers: Record<string, string> = { 'idempotency-key': row.dedupe_key };
  if (serverConfig.crm.webhookSecret) {
    const ts = Math.floor(Date.now() / 1000).toString();
    const sig = crypto.createHmac('sha256', serverConfig.crm.webhookSecret).update(`${ts}.${body}`).digest('hex');
    headers['x-trinity-timestamp'] = ts;
    headers['x-trinity-signature'] = `sha256=${sig}`;
  }
  return post(url, body, headers);
}

async function deliverMeta(event: Record<string, unknown>): Promise<Outcome> {
  const { pixelId, capiToken, testEventCode } = serverConfig.meta;
  if (!pixelId || !capiToken) return { ok: false, error: 'Meta CAPI not configured', permanent: true };
  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events`;
  // Token in the body, not the URL, so it never appears in request logs.
  const body = JSON.stringify({ data: [{ action_source: 'website', ...event }], access_token: capiToken, ...(testEventCode ? { test_event_code: testEventCode } : {}) });
  return post(url, body, {});
}

async function deliverGa4(payload: { client_id: string; events: unknown[] }): Promise<Outcome> {
  const { measurementId, apiSecret } = serverConfig.ga4;
  if (!measurementId || !apiSecret) return { ok: false, error: 'GA4 Measurement Protocol not configured', permanent: true };
  const url = `https://www.google-analytics.com/mp/collect?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(apiSecret)}`;
  return post(url, JSON.stringify(payload), {});
}
