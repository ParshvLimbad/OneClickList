import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { db, getSetting, setSetting, getProduct, UPLOAD_DIR, SHOT_DIR, logEvent } from './db.js';
import { seedDirectories } from './seed.js';
import { start, stop, runnerStatus, userAction, openBrowser, closeBrowser, openVerificationLink, fillCodeInTab } from './runner.js';
import { inboxStatus, checkInbox, startInboxLoop } from './inbox.js';
import { aiAvailable, writeListingKit } from './llm.js';
import { checkDirectories } from './verify-urls.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 4321);
const app = express();
app.use(express.json({ limit: '5mb' }));

seedDirectories();

const wrap = fn => (req, res) => Promise.resolve(fn(req, res)).catch(e => res.status(500).json({ error: e.message }));

// ---------- Products ----------
app.get('/api/products', (req, res) => {
  const rows = db.prepare('SELECT id FROM products ORDER BY id').all();
  res.json(rows.map(r => getProduct(r.id)));
});
app.post('/api/products', (req, res) => {
  const r = db.prepare('INSERT INTO products(data) VALUES(?)').run(JSON.stringify(req.body || {}));
  res.json(getProduct(Number(r.lastInsertRowid)));
});
app.put('/api/products/:id', (req, res) => {
  const cur = getProduct(Number(req.params.id));
  if (!cur) return res.status(404).json({ error: 'Not found' });
  const { id, created_at, updated_at, ...data } = { ...cur, ...req.body };
  db.prepare("UPDATE products SET data = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(data), cur.id);
  res.json(getProduct(cur.id));
});
app.delete('/api/products/:id', (req, res) => {
  db.prepare('DELETE FROM submissions WHERE product_id = ?').run(req.params.id);
  db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^a-z0-9._-]/gi, '_')}`),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
});
app.post('/api/products/:id/files', upload.single('file'), (req, res) => {
  const p = getProduct(Number(req.params.id));
  if (!p || !req.file) return res.status(400).json({ error: 'Missing product or file' });
  const { id, created_at, updated_at, ...data } = p;
  if (req.body.kind === 'logo') data.logo = req.file.filename;
  else data.screenshots = [...(data.screenshots || []), req.file.filename];
  db.prepare("UPDATE products SET data = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify(data), p.id);
  res.json(getProduct(p.id));
});
app.delete('/api/products/:id/files/:name', (req, res) => {
  const p = getProduct(Number(req.params.id));
  const { id, created_at, updated_at, ...data } = p;
  if (data.logo === req.params.name) delete data.logo;
  data.screenshots = (data.screenshots || []).filter(s => s !== req.params.name);
  db.prepare('UPDATE products SET data = ? WHERE id = ?').run(JSON.stringify(data), p.id);
  fs.rm(path.join(UPLOAD_DIR, path.basename(req.params.name)), () => {});
  res.json(getProduct(p.id));
});

app.post('/api/products/:id/write-kit', wrap(async (req, res) => {
  const p = getProduct(Number(req.params.id));
  if (!p?.url) throw new Error('Add the website URL first');
  const r = await fetch(p.url, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36' } });
  const html = await r.text();
  const meta = [...html.matchAll(/<meta[^>]+(?:name|property)="(?:description|og:description|og:title)"[^>]+content="([^"]*)"/gi)].map(m => m[1]).join('\n');
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  const kit = await writeListingKit(p, `${meta}\n${text}`);
  res.json(kit);
}));

// ---------- Directories ----------
app.get('/api/directories', (req, res) => {
  const rows = db.prepare(`SELECT d.*,
    (SELECT COUNT(*) FROM submissions s WHERE s.directory_id = d.id AND s.status IN ('submitted','live')) AS accepted
    FROM directories d ORDER BY COALESCE(d.dr, 0) DESC, d.name`).all();
  res.json(rows);
});
const DIR_FIELDS = ['name', 'url', 'submit_url', 'category', 'auth', 'captcha', 'cost', 'dofollow', 'dr', 'notes', 'enabled'];
app.post('/api/directories', wrap((req, res) => {
  const d = req.body;
  if (!d.name || !d.submit_url) throw new Error('Name and submit URL are required');
  const r = db.prepare(`INSERT INTO directories(${DIR_FIELDS.join(',')}) VALUES(${DIR_FIELDS.map(() => '?').join(',')})`)
    .run(...DIR_FIELDS.map(k => d[k] ?? (k === 'enabled' ? 1 : k === 'dr' ? null : k === 'url' ? d.submit_url : k === 'notes' ? '' : k === 'category' ? 'General' : k === 'cost' ? 'free' : 'unknown')));
  res.json({ id: Number(r.lastInsertRowid) });
}));
app.put('/api/directories/:id', wrap((req, res) => {
  const keys = Object.keys(req.body).filter(k => DIR_FIELDS.includes(k));
  if (keys.length) db.prepare(`UPDATE directories SET ${keys.map(k => `${k} = ?`).join(',')} WHERE id = ?`).run(...keys.map(k => req.body[k]), req.params.id);
  res.json({ ok: true });
}));
app.delete('/api/directories/:id', (req, res) => {
  db.prepare('DELETE FROM submissions WHERE directory_id = ?').run(req.params.id);
  db.prepare('DELETE FROM directories WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});
// Import lines of "name, submit_url, category"
app.post('/api/directories/import', wrap((req, res) => {
  let added = 0;
  const ins = db.prepare('INSERT OR IGNORE INTO directories(name, url, submit_url, category) VALUES(?, ?, ?, ?)');
  for (const line of String(req.body.text || '').split(/\r?\n/)) {
    const parts = line.split(/\t|,(?=\s*https?:)|,/).map(s => s.trim()).filter(Boolean);
    const url = parts.find(p => /^https?:\/\//.test(p));
    if (!url) continue;
    const name = parts.find(p => p !== url && !/^https?:/.test(p)) || new URL(url).hostname.replace(/^www\./, '');
    const category = parts.filter(p => p !== url && p !== name)[0] || 'General';
    added += ins.run(name, new URL(url).origin, url, category).changes;
  }
  res.json({ added });
}));
let checking = null;
app.post('/api/directories/check', wrap(async (req, res) => {
  if (!checking) checking = checkDirectories(req.body?.ids).finally(() => { checking = null; });
  res.json({ started: true });
}));
app.get('/api/directories/check', (req, res) => res.json({ running: !!checking }));

// ---------- Launches / submissions ----------
app.post('/api/launch', wrap(async (req, res) => {
  const { product_id, directory_ids } = req.body;
  if (!getProduct(product_id)) throw new Error('Pick a product');
  const ins = db.prepare('INSERT OR IGNORE INTO submissions(product_id, directory_id) VALUES(?, ?)');
  let queued = 0;
  for (const d of directory_ids || []) queued += ins.run(product_id, d).changes;
  logEvent(null, `Queued ${queued} directories for product #${product_id}`);
  if (req.body.start !== false) start();
  res.json({ queued });
}));
app.get('/api/submissions', (req, res) => {
  const pid = req.query.product_id;
  const rows = db.prepare(`SELECT s.*, d.name AS directory, d.submit_url, d.category, d.dr, d.dofollow
    FROM submissions s JOIN directories d ON d.id = s.directory_id
    ${pid ? 'WHERE s.product_id = ?' : ''} ORDER BY s.updated_at DESC`).all(...(pid ? [pid] : []));
  res.json(rows);
});
app.post('/api/submissions/:id/:action', wrap(async (req, res) => {
  await userAction(Number(req.params.id), req.params.action);
  res.json({ ok: true });
}));
app.post('/api/submissions/bulk', wrap(async (req, res) => {
  const { product_id, action } = req.body;
  if (action === 'retry_failed') db.prepare("UPDATE submissions SET status='queued', message='Queued again' WHERE product_id = ? AND status = 'failed'").run(product_id);
  if (action === 'clear_queue') db.prepare("DELETE FROM submissions WHERE product_id = ? AND status = 'queued'").run(product_id);
  res.json({ ok: true });
}));

// ---------- Runner ----------
app.get('/api/runner', (req, res) => res.json(runnerStatus()));
app.post('/api/runner/start', (req, res) => { start(); res.json({ ok: true }); });
app.post('/api/runner/stop', (req, res) => { stop(); res.json({ ok: true }); });
app.post('/api/browser/open', wrap(async (req, res) => { await openBrowser(req.body?.url); res.json({ ok: true }); }));
app.post('/api/browser/close', wrap(async (req, res) => { await closeBrowser(); res.json({ ok: true }); }));

// ---------- Stats, events, settings ----------
app.get('/api/stats', (req, res) => {
  const pid = req.query.product_id;
  const where = pid ? 'WHERE product_id = ?' : '';
  const rows = db.prepare(`SELECT status, COUNT(*) n FROM submissions ${where} GROUP BY status`).all(...(pid ? [pid] : []));
  const by = Object.fromEntries(rows.map(r => [r.status, r.n]));
  const daily = db.prepare(`SELECT date(updated_at) day, COUNT(*) n FROM submissions ${where ? where + ' AND' : 'WHERE'} status IN ('submitted','live') GROUP BY day ORDER BY day DESC LIMIT 14`).all(...(pid ? [pid] : []));
  res.json({
    by, daily: daily.reverse(),
    directories: db.prepare('SELECT COUNT(*) n FROM directories WHERE enabled = 1').get().n,
  });
});
app.get('/api/events', (req, res) => {
  res.json(db.prepare(`SELECT e.*, d.name AS directory FROM events e
    LEFT JOIN submissions s ON s.id = e.submission_id LEFT JOIN directories d ON d.id = s.directory_id
    ORDER BY e.id DESC LIMIT 60`).all());
});
const SETTING_KEYS = { auto_submit: false, auto_accept_terms: false, use_ai: true, close_finished_tabs: true, max_open_tabs: 8, delay_ms: 1500, chrome_path: '', catchall_domain: '', inbox_user: '', inbox_host: 'imap.gmail.com', inbox_open_links: true, guide_dismissed: false };
// Everything the Setup guide checks, in one call.
const CHROME_CANDIDATES = [
  process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
  process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Google/Chrome/Application/chrome.exe'),
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
].filter(Boolean);
app.get('/api/setup', (req, res) => {
  const custom = getSetting('chrome_path', '');
  const chrome = custom ? fs.existsSync(custom) : CHROME_CANDIDATES.some(p => fs.existsSync(p));
  const products = db.prepare('SELECT id, data FROM products').all().map(r => ({ id: r.id, ...JSON.parse(r.data) }));
  const st = inboxStatus();
  res.json({
    chrome, chrome_custom: !!custom,
    products: products.length,
    product: products[0] ? { id: products[0].id, name: products[0].name, logo: !!products[0].logo, screenshots: (products[0].screenshots || []).length } : null,
    directories: db.prepare('SELECT COUNT(*) n FROM directories WHERE enabled = 1').get().n,
    catchall_domain: getSetting('catchall_domain', ''),
    inbox_user: getSetting('inbox_user', ''),
    inbox_password_set: !!getSetting('inbox_password', ''),
    inbox_ok: st.lastRun ? !st.lastError : !!getSetting('inbox_last_ok', null), inbox_error: st.lastError || null,
    inbox_emails: db.prepare('SELECT COUNT(*) n FROM inbox').get().n,
    ai: aiAvailable(),
    auto_submit: getSetting('auto_submit', false),
    submissions: db.prepare('SELECT COUNT(*) n FROM submissions').get().n,
    submitted: db.prepare("SELECT COUNT(*) n FROM submissions WHERE status IN ('submitted','live')").get().n,
    guide_dismissed: getSetting('guide_dismissed', false),
  });
});
app.get('/api/settings', (req, res) => {
  const out = Object.fromEntries(Object.entries(SETTING_KEYS).map(([k, d]) => [k, getSetting(k, d)]));
  const key = getSetting('anthropic_api_key', '');
  out.anthropic_key_set = !!key || !!process.env.ANTHROPIC_API_KEY;
  out.anthropic_key_hint = key ? `…${key.slice(-4)}` : (process.env.ANTHROPIC_API_KEY ? 'from environment' : '');
  out.ai_available = aiAvailable();
  out.inbox_password_set = !!getSetting('inbox_password', '');
  res.json(out);
});
app.put('/api/settings', (req, res) => {
  for (const [k, v] of Object.entries(req.body)) {
    if (k in SETTING_KEYS) setSetting(k, v);
    if (k === 'anthropic_api_key') setSetting(k, String(v).trim());
    if (k === 'inbox_password') setSetting(k, String(v).replace(/\s+/g, ''));
  }
  res.json({ ok: true });
});

// A fake directory form for testing the engine safely (add http://localhost:PORT/test-directory as a directory).
app.get('/test-directory', (req, res) => res.send(`<!doctype html><html><body style="font-family:sans-serif;max-width:640px;margin:40px auto">
<h1>Submit your tool</h1>
<form method="post" action="/test-directory">
  <p><label for="tn">Tool name *</label><br><input id="tn" name="tool_name" required></p>
  <p><label>Website URL *<br><input name="website" type="url" required></label></p>
  <p><label for="tl">Short tagline</label><br><input id="tl" name="tagline" maxlength="60"></p>
  <p><label for="d">Description *</label><br><textarea id="d" name="description" rows="5" required></textarea></p>
  <p><label for="c">Category</label><br><select id="c" name="category"><option value="">Choose…</option><option>Productivity</option><option value="video">Video &amp; Media</option><option>Marketing</option></select></p>
  <p><label for="p">Pricing</label><br><select id="p" name="pricing"><option value="">Choose…</option><option>Free</option><option>Freemium</option><option>Paid</option></select></p>
  <p><label for="e">Your email *</label><br><input id="e" name="email" type="email" required></p>
  <p><label for="n">Your name</label><br><input id="n" name="maker"></p>
  <p><label for="logo">Logo</label><br><input id="logo" name="logo" type="file" accept="image/*"></p>
  <p><label><input type="checkbox" name="newsletter"> Send me the newsletter</label></p>
  <button type="submit">Submit tool</button>
</form></body></html>`));
app.post('/test-directory', express.urlencoded({ extended: true }), (req, res) => {
  console.log('[test-directory] received:', req.body);
  res.send(`<!doctype html><html><body style="font-family:sans-serif;max-width:640px;margin:40px auto"><h1>Thank you!</h1><p>Your tool "${String(req.body.tool_name || '').replace(/</g, '&lt;')}" has been submitted and is pending review.</p></body></html>`);
});

// ---------- Inbox ----------
app.get('/api/inbox', (req, res) => {
  const rows = db.prepare(`SELECT i.*, d.name AS directory FROM inbox i
    LEFT JOIN submissions s ON s.id = i.submission_id LEFT JOIN directories d ON d.id = s.directory_id
    ORDER BY i.id DESC LIMIT 200`).all();
  res.json({ status: inboxStatus(), emails: rows });
});
app.post('/api/inbox/check', wrap(async (req, res) => {
  await checkInbox(openVerificationLink, fillCodeInTab);
  res.json(inboxStatus());
}));
startInboxLoop(openVerificationLink, fillCodeInTab);

app.use('/files/screenshots', express.static(SHOT_DIR));
app.use('/files/uploads', express.static(UPLOAD_DIR));

// ---------- Dashboard (Vite in dev, built files otherwise) ----------
const dist = path.join(ROOT, 'dist');
if (process.env.NODE_ENV === 'production' && fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({ root: ROOT, server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
}

app.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  One Click Listings dashboard → http://localhost:${PORT}\n`);
});
