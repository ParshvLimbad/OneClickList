import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, getSetting, setSetting } from './db.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SEED_VERSION = 2;

// Adds the verified directory list. Runs once per seed version; your own edits and additions are kept.
export function seedDirectories() {
  if (getSetting('seed_version', db.prepare("SELECT 1 FROM settings WHERE key = 'seeded_v1'").get() ? 1 : 0) >= SEED_VERSION) return;
  const rows = JSON.parse(fs.readFileSync(path.join(HERE, 'directories.seed.json'), 'utf8'));
  const urls = new Set(rows.map(r => r.submit_url));
  const ins = db.prepare(`INSERT INTO directories(name, url, submit_url, category, auth, captcha, cost, notes, last_check, last_check_status)
    VALUES(?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?)
    ON CONFLICT(submit_url) DO UPDATE SET auth = excluded.auth, captcha = excluded.captcha, last_check = excluded.last_check, last_check_status = excluded.last_check_status`);
  for (const r of rows) {
    ins.run(r.name, new URL(r.submit_url).origin, r.submit_url, r.category, r.auth, r.captcha, r.cost,
      'Verified list', r.auth === 'none' ? 'Verified: form found' : 'Verified: login needed');
  }
  // Starter entries from the old list that failed the browser check get switched off (not deleted).
  const old = db.prepare("SELECT id, submit_url FROM directories WHERE notes LIKE 'Starter list%'").all();
  const off = db.prepare("UPDATE directories SET enabled = 0, notes = 'No working form found in browser check' WHERE id = ?");
  for (const d of old) if (!urls.has(d.submit_url)) off.run(d.id);
  setSetting('seed_version', SEED_VERSION);
}
