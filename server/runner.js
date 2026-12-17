// The submission engine: drives a real, visible Chrome window with its own saved profile.
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import { db, getSetting, getProduct, updateSubmission, logEvent, PROFILE_DIR, SHOT_DIR, UPLOAD_DIR } from './db.js';
import { extractPageScript, mapFormHeuristic, focusMainForm, SUCCESS_RE, ERROR_RE } from './formfill.js';
import { aiAvailable, mapFormWithAI } from './llm.js';
import { aliasFor } from './inbox.js';

// Types an emailed code into the tab that is waiting for it. Returns true if a code field was found.
export async function fillCodeInTab(subId, code) {
  const parked = state.parked.get(subId);
  if (!parked || parked.page.isClosed()) return false;
  for (const frame of parked.page.frames()) {
    try {
      const info = await frame.evaluate(extractPageScript);
      const f = info.fields.find(x => /code|otp|verif|pin|token/i.test(`${x.label} ${x.name} ${x.placeholder} ${x.html_id}`) && !['checkbox', 'radio', 'file'].includes(x.type));
      if (f) {
        await frame.locator(`[data-ocl-id="${f.id}"]`).first().fill(code, { timeout: 5000 });
        logEvent(subId, `Typed the emailed code into the open tab`);
        return true;
      }
    } catch {}
  }
  return false;
}

// Opens a verification link from the inbox in the launch browser and keeps a screenshot as proof.
export async function openVerificationLink(url, subId) {
  const ctx = await ensureBrowser();
  const page = await ctx.newPage();
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await sleep(1500);
    const shot = await screenshot(page, subId, 'email-confirmed');
    if (shot) updateSubmission(subId, { screenshot: shot });
  } finally {
    await page.close().catch(() => {});
  }
}

const state = {
  ctx: null,
  running: false,
  stopRequested: false,
  current: null,          // { id, directory, step }
  parked: new Map(),      // submissionId -> { page, baselineSuccess, startUrl, since }
  lastError: null,
};

const sleep = ms => new Promise(r => setTimeout(r, ms));

export function runnerStatus() {
  return {
    running: state.running,
    browserOpen: !!state.ctx,
    current: state.current,
    parked: [...state.parked.keys()],
    aiMapping: aiAvailable() && getSetting('use_ai', true),
    lastError: state.lastError,
  };
}

async function ensureBrowser() {
  if (state.ctx) return state.ctx;
  const opts = {
    headless: false,
    viewport: null,
    args: ['--start-maximized', '--disable-blink-features=AutomationControlled'],
    ignoreDefaultArgs: ['--enable-automation'],
  };
  const chromePath = getSetting('chrome_path', '');
  if (chromePath) opts.executablePath = chromePath; else opts.channel = 'chrome';
  state.ctx = await chromium.launchPersistentContext(PROFILE_DIR, opts);
  state.ctx.on('close', () => {
    state.ctx = null;
    state.parked.clear();
    state.stopRequested = true;
  });
  return state.ctx;
}

export async function openBrowser(url) {
  const ctx = await ensureBrowser();
  const page = ctx.pages()[0] && ctx.pages()[0].url() === 'about:blank' ? ctx.pages()[0] : await ctx.newPage();
  if (url) await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
  await page.bringToFront();
  return page;
}

export async function closeBrowser() {
  state.stopRequested = true;
  if (state.ctx) await state.ctx.close().catch(() => {});
  state.ctx = null;
}

function filePath(rel) { return path.join(UPLOAD_DIR, path.basename(rel)); }

async function screenshot(page, subId, tag) {
  try {
    const name = `${subId}-${tag}-${Date.now()}.png`;
    await page.screenshot({ path: path.join(SHOT_DIR, name), fullPage: false, timeout: 10000 });
    return name;
  } catch { return null; }
}

// Pick the frame (main page or an embedded form like Tally / Google Forms) with the most fields.
async function readPage(page) {
  let best = null, bestFrame = page.mainFrame();
  for (const frame of page.frames()) {
    try {
      const info = await frame.evaluate(extractPageScript);
      if (!best || info.fields.length > best.fields.length) { best = info; bestFrame = frame; }
    } catch { /* cross-origin or detached frame */ }
  }
  let main = null;
  try { main = bestFrame === page.mainFrame() ? best : await page.mainFrame().evaluate(extractPageScript); } catch {}
  if (main?.cookieReject) {
    await page.mainFrame().locator('[data-ocl-btn="cookie-reject"]').first().click({ timeout: 3000 }).catch(() => {});
    await sleep(500);
  }
  if (!best) return { info: null, frame: bestFrame };
  if (main && bestFrame !== page.mainFrame()) {
    // captcha and "Submit your tool" links usually live in the main document
    best.captcha = best.captcha || main.captcha;
    best.navLinks = main.navLinks;
  }
  return { info: focusMainForm(best), frame: bestFrame };
}

function profileForMapping(product) {
  const { id, created_at, updated_at, logo, screenshots, ...rest } = product;
  return { ...rest, has_logo: !!logo, screenshot_count: screenshots?.length || 0, auto_accept_terms: !!getSetting('auto_accept_terms', false) };
}

async function mapPage(product, info) {
  if (aiAvailable() && getSetting('use_ai', true)) {
    try {
      return { ...(await mapFormWithAI(profileForMapping(product), info)), via: 'ai' };
    } catch (e) {
      logEvent(null, `AI mapping failed, using keyword matching: ${e.message}`);
    }
  }
  return { ...mapFormHeuristic({ ...product, auto_accept_terms: getSetting('auto_accept_terms', false) }, info), via: 'keywords' };
}

async function applyFills(frame, product, mapping, fieldsById) {
  const done = [];
  for (const f of mapping.fills) {
    const meta = fieldsById[f.field_id];
    if (!meta) continue;
    const loc = frame.locator(`[data-ocl-id="${f.field_id}"]`).first();
    try {
      if (f.action === 'fill') {
        if (meta.tag !== 'input' && meta.tag !== 'textarea' && meta.tag !== 'select') {
          await loc.click({ timeout: 4000 });
          await frame.page().keyboard.insertText(f.value);
        } else {
          await loc.fill(f.value, { timeout: 5000 });
        }
      } else if (f.action === 'select') {
        if (meta.type === 'radio') await loc.check({ timeout: 4000, force: true });
        else await loc.selectOption(f.value, { timeout: 4000 });
      } else if (f.action === 'check') {
        if (f.value !== 'false') await loc.check({ timeout: 4000, force: true }).catch(() => loc.click({ timeout: 4000, force: true }));
      } else if (f.action === 'upload_logo' && product.logo) {
        await loc.setInputFiles(filePath(product.logo), { timeout: 8000 });
      } else if (f.action === 'upload_screenshot' && product.screenshots?.length) {
        await loc.setInputFiles(filePath(product.screenshots[0]), { timeout: 8000 });
      } else continue;
      done.push({ label: meta.label || meta.name || meta.placeholder || f.field_id, action: f.action, value: String(f.value).slice(0, 120) });
      await sleep(120);
    } catch (e) {
      done.push({ label: meta.label || meta.name || f.field_id, action: 'error', value: e.message.split('\n')[0].slice(0, 120) });
    }
  }
  return done;
}

async function park(sub, page, message, shotTag = 'needs-you') {
  const shot = await screenshot(page, sub.id, shotTag);
  let baselineSuccess = false;
  try { baselineSuccess = SUCCESS_RE.test(await page.evaluate(() => document.body.innerText)); } catch {}
  state.parked.set(sub.id, { page, baselineSuccess, startUrl: page.url(), since: Date.now() });
  updateSubmission(sub.id, { status: 'needs_you', message, ...(shot ? { screenshot: shot } : {}) });
  logEvent(sub.id, `Needs you: ${message}`);
}

async function finish(sub, page, status, message, close = true) {
  const shot = page ? await screenshot(page, sub.id, status) : null;
  updateSubmission(sub.id, { status, message, ...(shot ? { screenshot: shot } : {}) });
  logEvent(sub.id, `${status}: ${message}`);
  state.parked.delete(sub.id);
  if (close && page && !page.isClosed() && getSetting('close_finished_tabs', true)) await page.close().catch(() => {});
}

async function processSubmission(sub) {
  const dir = db.prepare('SELECT * FROM directories WHERE id = ?').get(sub.directory_id);
  const product = getProduct(sub.product_id);
  if (!dir || !product) return updateSubmission(sub.id, { status: 'failed', message: 'Directory or product missing' });
  // With a catch-all domain set, each directory gets its own address so its emails can be matched.
  const alias = sub.email_alias || aliasFor(dir.name);
  if (alias) { product.contact_email = alias; if (!sub.email_alias) updateSubmission(sub.id, { email_alias: alias }); }

  state.current = { id: sub.id, directory: dir.name, step: 'opening' };
  updateSubmission(sub.id, { status: 'running', message: 'Opening submit page', attempts: (sub.attempts || 0) + 1 });
  const ctx = await ensureBrowser();
  const page = await ctx.newPage();
  try {
    const resp = await page.goto(dir.submit_url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await sleep(1200);
    if (resp && resp.status() === 404) return finish(sub, page, 'failed', 'Submit page returned 404 — update the URL on the Directories page');

    const allFilled = [];
    let followedLink = false;
    for (let step = 1; step <= 4; step++) {
      if (state.stopRequested) return park(sub, page, 'Paused: runner stopped');
      state.current = { id: sub.id, directory: dir.name, step: `reading page (step ${step})` };
      const { info, frame } = await readPage(page);
      if (!info) return park(sub, page, 'Could not read this page');

      // No form here, but a "Submit your tool" link: follow it once.
      const textFields = info.fields.filter(f => !['checkbox', 'radio'].includes(f.type));
      if (!textFields.length && !info.hasPassword && info.navLinks?.length && !followedLink) {
        followedLink = true;
        state.current.step = `following "${info.navLinks[0].text}"`;
        logEvent(sub.id, `${dir.name}: no form on this page, following "${info.navLinks[0].text}"`);
        await page.locator(`[data-ocl-btn="${info.navLinks[0].id}"]`).first().click({ timeout: 6000 }).catch(() => {});
        await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
        await sleep(1500);
        step--;
        continue;
      }

      state.current.step = 'matching fields';
      const mapping = await mapPage(product, info);
      logEvent(sub.id, `${dir.name}: page looks like "${mapping.page_kind}" (${mapping.via}) — ${mapping.reason}`);

      if (mapping.page_kind === 'not_found') return finish(sub, page, 'failed', 'Submit page not found — update the URL');
      if (mapping.page_kind === 'paywall') return finish(sub, page, 'skipped', 'Submission requires payment', false).then(() => page.close().catch(() => {}));
      if (mapping.page_kind === 'success' && step > 1) return finish(sub, page, 'submitted', 'Directory confirmed the submission');
      if (mapping.page_kind === 'login_required' || mapping.page_kind === 'signup_form') {
        db.prepare("UPDATE directories SET auth = CASE WHEN auth = 'unknown' THEN 'account' ELSE auth END WHERE id = ?").run(dir.id);
        return park(sub, page, 'Sign in or create an account in the open tab, then press Retry. Your login is saved for next time.');
      }
      if (!mapping.fills.length && step === 1) return park(sub, page, 'No form fields found. Find the submit form in the tab, then press Retry — or fill it yourself and press Done.');

      state.current.step = `filling ${mapping.fills.length} fields`;
      const fieldsById = Object.fromEntries(info.fields.map(f => [f.id, f]));
      const filled = await applyFills(frame, product, mapping, fieldsById);
      allFilled.push(...filled);
      updateSubmission(sub.id, { filled_fields: JSON.stringify(allFilled) });

      const missingRequired = info.fields.filter(f => f.required && !mapping.fills.some(x => x.field_id === f.id) && f.type !== 'file');
      if (info.captcha) {
        db.prepare("UPDATE directories SET captcha = 'yes' WHERE id = ?").run(dir.id);
        return park(sub, page, `Form filled. Solve the CAPTCHA${missingRequired.length ? ` and fill ${missingRequired.length} field(s) it couldn't answer` : ''}, then press the site's submit button. It is detected automatically.`);
      }
      if (missingRequired.length) {
        return park(sub, page, `Form filled, but ${missingRequired.length} required field(s) need you: ${missingRequired.map(f => f.label || f.name || f.placeholder).slice(0, 4).join(', ')}. Fill them and submit in the tab.`);
      }
      if (!getSetting('auto_submit', false)) {
        return park(sub, page, 'Form filled. Review it in the tab and press the site\'s submit button (auto-submit is off in Settings).');
      }
      if (!mapping.submit_button_id) return park(sub, page, 'Form filled, but no submit button found. Press it yourself in the tab.');

      state.current.step = 'submitting';
      const before = page.url();
      await frame.locator(`[data-ocl-btn="${mapping.submit_button_id}"]`).first().click({ timeout: 6000 });
      await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
      await sleep(2000);

      let body = '';
      for (const fr of page.frames()) { try { body += ' ' + await fr.evaluate(() => document.body?.innerText || ''); } catch {} }
      if (SUCCESS_RE.test(body)) {
        const needsEmail = /check your (e-?mail|inbox)|confirm your e-?mail|verification (link|email)/i.test(body);
        return finish(sub, page, 'submitted', needsEmail ? 'Submitted — the site sent a confirmation email; click the link in your inbox' : 'Submitted — directory confirmed it');
      }
      // A new set of empty fields means a multi-step form: loop again.
      const { info: next } = await readPage(page);
      const newEmpty = next?.fields.filter(f => !f.value && !['checkbox', 'radio', 'file'].includes(f.type)) || [];
      if (page.url() !== before && newEmpty.length && step < 4) continue;
      if (ERROR_RE.test(body)) return park(sub, page, 'The site showed an error after submitting. Fix it in the tab and submit again.');
      if (page.url() !== before) return finish(sub, page, 'submitted', 'Submitted (page changed, no explicit confirmation text) — check the screenshot');
      return park(sub, page, 'Clicked submit but could not confirm it went through. Check the tab.');
    }
    return park(sub, page, 'Form has more steps than expected. Finish it in the tab.');
  } catch (e) {
    state.lastError = e.message;
    if (!page.isClosed()) return park(sub, page, `Error: ${e.message.split('\n')[0].slice(0, 200)}`);
    updateSubmission(sub.id, { status: 'failed', message: e.message.slice(0, 200) });
  }
}

// Watch tabs that are waiting on the user: when the site shows a success message, mark them done.
setInterval(async () => {
  for (const [id, p] of state.parked) {
    if (p.page.isClosed()) { state.parked.delete(id); continue; }
    try {
      let text = '';
      for (const fr of p.page.frames()) { try { text += ' ' + await fr.evaluate(() => document.body?.innerText || ''); } catch {} }
      const changed = p.page.url() !== p.startUrl;
      if (SUCCESS_RE.test(text) && (!p.baselineSuccess || changed)) {
        const sub = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id);
        if (sub?.status === 'needs_you') await finish(sub, p.page, 'submitted', 'Submitted — confirmation detected after your help');
        else state.parked.delete(id);
      }
    } catch { /* page navigating */ }
  }
}, 3000);

export async function userAction(id, action) {
  const sub = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id);
  if (!sub) throw new Error('No such submission');
  const parked = state.parked.get(id);
  if (action === 'open') {
    if (parked && !parked.page.isClosed()) { await parked.page.bringToFront(); return; }
    const dir = db.prepare('SELECT submit_url FROM directories WHERE id = ?').get(sub.directory_id);
    const page = await openBrowser(dir.submit_url);
    state.parked.set(id, { page, baselineSuccess: false, startUrl: page.url(), since: Date.now() });
    return;
  }
  if (action === 'done') return finish(sub, parked?.page, 'submitted', 'Marked submitted by you');
  if (action === 'live') { updateSubmission(id, { status: 'live', message: 'Listing is live' }); return; }
  if (action === 'skip') {
    if (parked && !parked.page.isClosed()) await parked.page.close().catch(() => {});
    state.parked.delete(id);
    updateSubmission(id, { status: 'skipped', message: 'Skipped by you' });
    return;
  }
  if (action === 'retry') {
    if (parked && !parked.page.isClosed()) await parked.page.close().catch(() => {});
    state.parked.delete(id);
    updateSubmission(id, { status: 'queued', message: 'Queued again', filled_fields: null, email_alias: null });
    if (!state.running) start();
    return;
  }
  throw new Error('Unknown action');
}

export async function start() {
  if (state.running) return;
  state.running = true;
  state.stopRequested = false;
  state.lastError = null;
  try {
    await ensureBrowser();
    while (!state.stopRequested) {
      const maxParked = getSetting('max_open_tabs', 8);
      if (state.parked.size >= maxParked) { state.current = { id: null, directory: '', step: `waiting: ${state.parked.size} tabs need you` }; await sleep(2000); continue; }
      const sub = db.prepare(`SELECT s.* FROM submissions s JOIN directories d ON d.id = s.directory_id
        WHERE s.status = 'queued' AND d.enabled = 1
        ORDER BY (d.auth = 'none') DESC, (d.captcha = 'none') DESC, COALESCE(d.dr, 0) DESC, s.id LIMIT 1`).get();
      if (!sub) break;
      await processSubmission(sub);
      await sleep(getSetting('delay_ms', 1500));
    }
  } catch (e) {
    state.lastError = e.message;
    logEvent(null, `Runner error: ${e.message}`);
  } finally {
    state.running = false;
    state.current = null;
    // anything left "running" (crash) goes back to the queue
    db.prepare("UPDATE submissions SET status = 'queued' WHERE status = 'running'").run();
  }
}

export function stop() { state.stopRequested = true; }

// On boot, nothing can be running.
db.prepare("UPDATE submissions SET status = 'queued' WHERE status = 'running'").run();
fs.mkdirSync(SHOT_DIR, { recursive: true });
