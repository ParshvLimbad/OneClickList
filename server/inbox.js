// Reads the listings inbox (e.g. a Gmail that receives a catch-all subdomain) over IMAP,
// matches each email to a submission, and opens verification links in the launch browser.
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { db, getSetting, setSetting, updateSubmission, logEvent } from './db.js';

const state = { running: false, lastRun: null, lastError: null, timer: null };

export function inboxStatus() {
  return { configured: inboxConfigured(), running: state.running, lastRun: state.lastRun, lastError: state.lastError };
}
export function inboxConfigured() {
  return !!(getSetting('inbox_user', '') && getSetting('inbox_password', ''));
}

// One address per directory: "saashub@list.example.com". Returns null when no catch-all domain is set.
export function aliasFor(directoryName) {
  const domain = String(getSetting('catchall_domain', '')).trim().replace(/^@/, '');
  if (!domain) return null;
  const local = String(directoryName).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '').slice(0, 40) || 'dir';
  return `${local}@${domain}`;
}

const VERIFY_WORDS = /verif|confirm|activat|validat|magic|sign.?in|log.?in|token|approve|complete.?(registration|signup)|claim/i;
const JUNK_LINK = /unsubscribe|preferences|privacy|terms|twitter\.com|x\.com|facebook|linkedin|instagram|youtube|mailto:|\.(png|jpg|gif)(\?|$)/i;

function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } }
function rootOf(h) { return h.split('.').slice(-2).join('.'); }

function extractLinks(mail) {
  const links = [];
  const html = mail.html || '';
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    links.push({ url: m[1].replace(/&amp;/g, '&'), text: m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() });
  }
  for (const m of (mail.text || '').matchAll(/https?:\/\/[^\s<>"')\]]+/g)) links.push({ url: m[0], text: '' });
  return links.filter(l => /^https?:\/\//.test(l.url) && !JUNK_LINK.test(l.url));
}

function extractCode(mail) {
  const text = `${mail.subject || ''}\n${mail.text || ''}`;
  const m = text.match(/(?:code|otp|passcode|pin|one.?time password)\D{0,40}?\b(\d{4,8})\b/i)
    || text.match(/\b(\d{4,8})\b(?=[^\n]{0,60}(?:is your|code|verif|expire))/i)
    || text.match(/(?:code|otp)[^\n]{0,30}?\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])([A-Z0-9]{6,8})\b/);
  return m ? m[1] : null;
}

function matchSubmission(mail) {
  const recipients = [
    ...(mail.to?.value || []), ...(mail.cc?.value || []),
  ].map(a => a.address?.toLowerCase()).filter(Boolean);
  for (const h of ['delivered-to', 'x-original-to', 'x-forwarded-to', 'envelope-to']) {
    const v = mail.headers.get(h);
    if (v) recipients.push(...String(typeof v === 'object' ? v.text || v.value?.[0]?.address : v).toLowerCase().split(/[,\s]+/));
  }
  for (const r of recipients) {
    const s = db.prepare('SELECT * FROM submissions WHERE lower(email_alias) = ? ORDER BY id DESC').get(r);
    if (s) return s;
  }
  // Fallback: the sender's domain matches a directory we submitted to.
  const from = mail.from?.value?.[0]?.address || '';
  const fromRoot = rootOf(from.split('@')[1] || '');
  if (!fromRoot) return null;
  const subs = db.prepare(`SELECT s.*, d.submit_url FROM submissions s JOIN directories d ON d.id = s.directory_id
    WHERE s.status IN ('needs_you','submitted','running') ORDER BY s.updated_at DESC`).all();
  return subs.find(s => rootOf(hostOf(s.submit_url)) === fromRoot) || null;
}

async function handle(mail, uid, openLink, fillCode) {
  const sub = matchSubmission(mail);
  const dir = sub ? db.prepare('SELECT * FROM directories WHERE id = ?').get(sub.directory_id) : null;
  const links = extractLinks(mail);
  const code = extractCode(mail);
  // Only open links that point at the directory's own site (or the sender's), and look like verification.
  const allowedRoots = new Set([dir && rootOf(hostOf(dir.submit_url)), rootOf((mail.from?.value?.[0]?.address || '').split('@')[1] || '')].filter(Boolean));
  const verify = links.find(l => (VERIFY_WORDS.test(l.text) || VERIFY_WORDS.test(l.url)) && allowedRoots.has(rootOf(hostOf(l.url))));

  let action = 'stored';
  if (sub && verify && getSetting('inbox_open_links', true)) {
    try {
      await openLink(verify.url, sub.id);
      action = 'opened verification link';
      const msg = `Email confirmed: opened "${(verify.text || 'verification link').slice(0, 40)}" from ${mail.from?.value?.[0]?.address}`;
      updateSubmission(sub.id, sub.status === 'needs_you' && /confirm|email|inbox/i.test(sub.message || '') ? { status: 'submitted', message: msg } : { message: msg });
      logEvent(sub.id, msg);
    } catch (e) { action = `link failed: ${e.message.slice(0, 80)}`; }
  } else if (sub && code) {
    const typed = fillCode ? await fillCode(sub.id, code).catch(() => false) : false;
    action = typed ? `code ${code} typed into tab` : `code ${code}`;
    updateSubmission(sub.id, { message: (typed ? `Email code ${code} typed into the open tab — press its continue button. ` : `Email code: ${code} — enter it in the open tab. `) + (sub.message || '').slice(0, 200) });
    logEvent(sub.id, `Verification code received: ${code}`);
  } else if (sub) {
    action = 'matched';
  }

  db.prepare(`INSERT INTO inbox(uid, received_at, from_addr, to_addr, subject, snippet, link, code, submission_id, action)
    VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    uid, (mail.date || new Date()).toISOString(), mail.from?.text || '', mail.to?.text || '', mail.subject || '',
    (mail.text || '').replace(/\s+/g, ' ').slice(0, 240), verify?.url || null, code, sub?.id ?? null, action);
}

export async function checkInbox(openLink, fillCode) {
  if (!inboxConfigured() || state.running) return;
  state.running = true;
  const client = new ImapFlow({
    host: getSetting('inbox_host', 'imap.gmail.com'), port: 993, secure: true,
    auth: { user: getSetting('inbox_user', ''), pass: String(getSetting('inbox_password', '')).replace(/\s+/g, '') },
    logger: false,
  });
  try {
    await client.connect();
    // Read the inbox, plus the spam folder (forwarded verification mail often lands there).
    const boxes = ['INBOX'];
    try {
      for (const b of await client.list()) if (b.specialUse === '\\Junk' || /^\[Gmail\]\/Spam$/i.test(b.path)) boxes.push(b.path);
    } catch {}
    for (const box of boxes) {
      const lock = await client.getMailboxLock(box);
      try {
        const status = await client.status(box, { uidNext: true, uidValidity: true });
        const key = `inbox_uid_${box === 'INBOX' ? '' : box + '_'}${status.uidValidity}`;
        let last = getSetting(key, null);
        if (last === null) last = Math.max(0, Number(status.uidNext) - 51); // first run: only the latest 50 emails
        let max = last;
        if (Number(status.uidNext) - 1 > last) {
          for await (const msg of client.fetch(`${last + 1}:*`, { uid: true, source: true }, { uid: true })) {
            if (msg.uid <= last) continue;
            max = Math.max(max, msg.uid);
            try { await handle(await simpleParser(msg.source), msg.uid, openLink, fillCode); } catch (e) { logEvent(null, `Inbox: could not process an email: ${e.message}`); }
          }
        }
        setSetting(key, max);
      } finally { lock.release(); }
    }
    await client.logout();
    state.lastError = null;
    setSetting('inbox_last_ok', new Date().toISOString());
  } catch (e) {
    state.lastError = e.responseText || e.message;
    client.close?.();
  } finally {
    state.running = false;
    state.lastRun = new Date().toISOString();
  }
}

export function startInboxLoop(openLink, fillCode) {
  clearInterval(state.timer);
  state.timer = setInterval(() => checkInbox(openLink, fillCode), 60000);
  setTimeout(() => checkInbox(openLink, fillCode), 5000);
}
export { handle as handleEmail, extractCode, extractLinks };
