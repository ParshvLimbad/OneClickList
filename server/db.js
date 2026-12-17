import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = path.join(ROOT, 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const SHOT_DIR = path.join(DATA_DIR, 'screenshots');
export const PROFILE_DIR = path.join(DATA_DIR, 'chrome-profile');
for (const d of [DATA_DIR, UPLOAD_DIR, SHOT_DIR, PROFILE_DIR]) fs.mkdirSync(d, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'listings.db'));
db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  data TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS directories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  url TEXT,
  submit_url TEXT NOT NULL UNIQUE,
  category TEXT DEFAULT 'General',
  auth TEXT DEFAULT 'unknown',      -- none | account | google | unknown
  captcha TEXT DEFAULT 'unknown',   -- none | yes | unknown
  cost TEXT DEFAULT 'free',         -- free | paid | freemium
  dofollow TEXT DEFAULT 'unknown',  -- yes | no | unknown
  dr INTEGER,
  notes TEXT DEFAULT '',
  enabled INTEGER DEFAULT 1,
  last_check TEXT,
  last_check_status TEXT
);
CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  directory_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued', -- queued | running | needs_you | submitted | live | failed | skipped
  message TEXT DEFAULT '',
  screenshot TEXT,
  listing_url TEXT,
  filled_fields TEXT,
  attempts INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT (datetime('now')),
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(product_id, directory_id)
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT DEFAULT (datetime('now')),
  submission_id INTEGER,
  text TEXT
);
`);

db.exec(`
CREATE TABLE IF NOT EXISTS inbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  uid INTEGER,
  received_at TEXT,
  from_addr TEXT,
  to_addr TEXT,
  subject TEXT,
  snippet TEXT,
  link TEXT,
  code TEXT,
  submission_id INTEGER,
  action TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now'))
);
`);
// Migrations for databases created by earlier versions.
const subCols = db.prepare('PRAGMA table_info(submissions)').all().map(c => c.name);
if (!subCols.includes('email_alias')) db.exec('ALTER TABLE submissions ADD COLUMN email_alias TEXT');

export function getSetting(key, fallback = null) {
  const r = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return r ? JSON.parse(r.value) : fallback;
}
export function setSetting(key, value) {
  db.prepare('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, JSON.stringify(value));
}

export function logEvent(submissionId, text) {
  db.prepare('INSERT INTO events(submission_id, text) VALUES(?, ?)').run(submissionId ?? null, text);
}

export function getProduct(id) {
  const r = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  return r ? { id: r.id, ...JSON.parse(r.data), created_at: r.created_at, updated_at: r.updated_at } : null;
}

export function updateSubmission(id, fields) {
  const keys = Object.keys(fields);
  if (!keys.length) return;
  const sql = `UPDATE submissions SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`;
  db.prepare(sql).run(...keys.map(k => fields[k] ?? null), id);
}
