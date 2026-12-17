// Opens each candidate in headless Chrome and decides whether it has a usable listing form.
// Usage: node server/deep-check.js <candidates.tsv> <results.jsonl> [concurrency]
// TSV columns: count, host, name, url
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { extractPageScript, focusMainForm } from './formfill.js';

const [, , inFile, outFile, conc = '6'] = process.argv;
const done = new Set();
if (fs.existsSync(outFile)) for (const l of fs.readFileSync(outFile, 'utf8').split('\n')) { try { done.add(JSON.parse(l).host); } catch {} }
const rows = fs.readFileSync(inFile, 'utf8').split('\n').filter(Boolean).map(l => {
  const [count, host, name, url] = l.split('\t');
  const u = new URL(url);
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|ref$|via$|source$)/.test(k)) u.searchParams.delete(k);
  return { count: Number(count), host, name, url: u.toString() };
}).filter(r => !done.has(r.host));
console.log(`${rows.length} to check (${done.size} already done)`);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL_FIELD = /url|website|web site|link|domain|homepage|site address/i;

async function read(page) {
  let best = null;
  for (const fr of page.frames()) {
    try { const i = await fr.evaluate(extractPageScript); if (!best || i.fields.length > best.fields.length) best = i; } catch {}
  }
  let main = null;
  try { main = await page.mainFrame().evaluate(extractPageScript); } catch {}
  if (!best) return null;
  if (main) { best.navLinks = main.navLinks; best.captcha = best.captcha || main.captcha; best.hasPassword = best.hasPassword || main.hasPassword; best.text = main.text; }
  return focusMainForm(best);
}

function classify(info, url) {
  const text = info.fields.filter(f => !['checkbox', 'radio', 'file'].includes(f.type));
  const hasUrlField = info.fields.some(f => f.type === 'url' || URL_FIELD.test(`${f.label} ${f.name} ${f.placeholder} ${f.html_id}`));
  const path = new URL(url).pathname;
  const realButton = info.buttons.some(b => !/^(sign ?in|log ?in|sign ?up|search|menu|close|dismiss|⌘k)$/i.test(b.text));
  if (hasUrlField && (text.length >= 2 || realButton) && !/contact|support|feedback|advertis|sponsor/i.test(path)) return 'form';
  if (/(need|have|must) to (be )?(logged|signed) in|(sign|log) ?in to (continue|submit|launch|add|list|post)|create an account to|please (log|sign) ?in/i.test(info.text)) return 'login';
  if (info.hasPassword || /\/(login|signin|sign-in|sign_in|auth|register|signup|sign-up)\b/i.test(path)) return 'login';
  if (/(continue|sign in|log in|login) with (google|github)/i.test(info.text) && text.length <= 2) return 'login';
  return 'none';
}

async function check(ctx, r) {
  const page = await ctx.newPage();
  const res = { ...r, verdict: 'dead', final_url: null, fields: 0, captcha: false, auth: 'unknown', google_only: false, paid_hint: false, status: null };
  try {
    const resp = await page.goto(r.url, { waitUntil: 'domcontentloaded', timeout: Number(process.env.GOTO_TIMEOUT || 25000) });
    res.status = resp?.status() ?? null;
    await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
    await sleep(1200);
    if (res.status && res.status >= 400 && res.status !== 403) return res;
    let info = await read(page);
    let verdict = info ? classify(info, page.url()) : 'none';
    // Follow up to two "Submit your tool" links.
    for (let hop = 0; hop < 2 && verdict === 'none' && info?.navLinks?.length; hop++) {
      await page.locator(`[data-ocl-btn="${info.navLinks[0].id}"]`).first().click({ timeout: 5000 }).catch(() => {});
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
      await sleep(1500);
      info = await read(page);
      verdict = info ? classify(info, page.url()) : 'none';
    }
    if (info) {
      res.fields = info.fields.length;
      res.captcha = !!info.captcha;
      res.google_only = /(continue|sign in|log in|sign up) with google/i.test(info.text) && !info.hasPassword && verdict === 'login';
      res.paid_hint = /\$\s?\d{1,4}/.test(info.text) && /(pay|checkout|featured|priority|fast.?track|one.?time|lifetime|plan)/i.test(info.text);
      res.title = (await page.title().catch(() => '')).slice(0, 100);
    }
    res.verdict = verdict;
    res.final_url = page.url();
    res.auth = verdict === 'form' ? 'none' : verdict === 'login' ? (res.google_only ? 'google' : 'account') : 'unknown';
  } catch (e) {
    res.error = e.message.split('\n')[0].slice(0, 100);
  } finally {
    await page.close().catch(() => {});
  }
  return res;
}

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-blink-features=AutomationControlled'] });
const ctx = await browser.newContext({
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  viewport: { width: 1366, height: 900 },
});
ctx.setDefaultTimeout(15000);
const out = fs.createWriteStream(outFile, { flags: 'a' });
let i = 0, n = 0;
await Promise.all(Array.from({ length: Number(conc) }, async () => {
  while (i < rows.length) {
    const r = rows[i++];
    const res = await Promise.race([check(ctx, r), sleep(70000).then(() => ({ ...r, verdict: 'dead', error: 'timeout' }))]);
    out.write(JSON.stringify(res) + '\n');
    if (++n % 25 === 0) console.log(`${n}/${rows.length}`);
  }
}));
out.end();
await browser.close();
console.log('finished');
