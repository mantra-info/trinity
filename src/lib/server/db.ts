import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { serverConfig } from '@/config/server';

/**
 * Durable lead store. SQLite (WAL, synchronous=FULL) on local disk: an enquiry
 * is committed before the browser is told it succeeded.
 *
 * For serverless hosting without a persistent disk, replace this module with a
 * Postgres implementation exposing the same functions (see docs/HANDOVER.md).
 */

let db: DatabaseSync | null = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  test_mode INTEGER NOT NULL,
  name TEXT NOT NULL,
  phone_e164 TEXT NOT NULL,
  phone_country TEXT NOT NULL,
  email TEXT,
  delivery TEXT NOT NULL,
  enquiry_project TEXT NOT NULL,
  bhk INTEGER,
  plan_id TEXT,
  floor_variant_id TEXT,
  intent TEXT NOT NULL,
  visit_date TEXT,
  visit_time TEXT,
  marketing_consent INTEGER NOT NULL,
  landing_project TEXT NOT NULL,
  view_project TEXT,
  form_location TEXT NOT NULL,
  utm_json TEXT NOT NULL,
  click_ids_json TEXT NOT NULL,
  landing_path TEXT NOT NULL,
  landed_at TEXT NOT NULL,
  consent_json TEXT NOT NULL,
  ga_client_id TEXT,
  meta_ids_json TEXT,
  ip_hash TEXT,
  stage TEXT NOT NULL DEFAULT 'new',
  stage_updated_at TEXT
);
CREATE INDEX IF NOT EXISTS leads_dedupe ON leads (phone_e164, enquiry_project, intent, created_at);

CREATE TABLE IF NOT EXISTS outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id TEXT NOT NULL REFERENCES leads(id),
  kind TEXT NOT NULL,
  dedupe_key TEXT NOT NULL UNIQUE,
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL,
  locked_until INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  delivered_at TEXT
);
CREATE INDEX IF NOT EXISTS outbox_due ON outbox (status, next_attempt_at);

CREATE TABLE IF NOT EXISTS lead_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id TEXT NOT NULL REFERENCES leads(id),
  type TEXT NOT NULL,
  detail_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS lead_events_lead ON lead_events (lead_id, type);

CREATE TABLE IF NOT EXISTS rate_hits (
  bucket TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rate_hits_bucket ON rate_hits (bucket, at);
`;

export function getDb(): DatabaseSync {
  if (db) return db;
  const dir = path.resolve(serverConfig.dataDir);
  fs.mkdirSync(dir, { recursive: true });
  db = new DatabaseSync(path.join(dir, 'leads.sqlite'));
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

/** Additive migrations for databases created by earlier builds. */
function migrate(d: DatabaseSync): void {
  const cols = new Set((d.prepare('PRAGMA table_info(leads)').all() as { name: string }[]).map((c) => c.name));
  // Meta browser IDs (_fbp/_fbc), kept only with advertising consent, so CRM stage events can be matched.
  if (!cols.has('meta_ids_json')) d.exec('ALTER TABLE leads ADD COLUMN meta_ids_json TEXT');
}

/** Runs fn inside BEGIN IMMEDIATE … COMMIT, rolling back on any error. */
export function transaction<T>(fn: (db: DatabaseSync) => T): T {
  const d = getDb();
  d.exec('BEGIN IMMEDIATE');
  try {
    const result = fn(d);
    d.exec('COMMIT');
    return result;
  } catch (err) {
    d.exec('ROLLBACK');
    throw err;
  }
}
