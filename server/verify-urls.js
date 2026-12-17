// Checks that each directory's submit page still loads, and notes login walls, captchas and prices.
import { db } from './db.js';
import { pathToFileURL } from 'node:url';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

async function checkOne(d) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(d.submit_url, { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'follow', signal: ctrl.signal });
    const html = (await r.text()).slice(0, 400000);
    const finalUrl = r.url;
    const notes = [];
    let status = String(r.status);
    if (r.status === 403 || r.status === 503) status = `${r.status} bot wall (opens fine in the real browser)`;
    const loginRedirect = /\/(login|signin|sign-in|auth|register|signup)\b/i.test(new URL(finalUrl).pathname) && !/\/(login|signin|sign-in|auth|register|signup)\b/i.test(new URL(d.submit_url).pathname);
    if (loginRedirect) notes.push('redirects to login');
    const captcha = /g-recaptcha|recaptcha\/api|hcaptcha|cf-turnstile|turnstile\/v0/i.test(html);
    if (captcha) notes.push('captcha');
    const update = { last_check: new Date().toISOString(), last_check_status: [status, ...notes].join(' · ') };
    if (r.ok) {
      if (loginRedirect && d.auth === 'unknown') update.auth = 'account';
      if (!loginRedirect && d.auth === 'unknown' && !/type=["']password/i.test(html) && /<form|<textarea|tally\.so|docs\.google\.com\/forms|airtable\.com\/embed/i.test(html)) update.auth = 'none';
      if (captcha) update.captcha = 'yes';
      else if (d.captcha === 'unknown' && update.auth === 'none') update.captcha = 'none';
    }
    if (r.status === 404 || r.status === 410) update.enabled = 0;
    const keys = Object.keys(update);
    db.prepare(`UPDATE directories SET ${keys.map(k => `${k} = ?`).join(',')} WHERE id = ?`).run(...keys.map(k => update[k]), d.id);
    return update.last_check_status;
  } catch (e) {
    db.prepare('UPDATE directories SET last_check = ?, last_check_status = ? WHERE id = ?')
      .run(new Date().toISOString(), `error: ${e.name === 'AbortError' ? 'timeout' : e.message}`.slice(0, 120), d.id);
    return 'error';
  } finally { clearTimeout(t); }
}

export async function checkDirectories(ids) {
  const rows = ids?.length
    ? db.prepare(`SELECT * FROM directories WHERE id IN (${ids.map(() => '?').join(',')})`).all(...ids)
    : db.prepare('SELECT * FROM directories').all();
  let i = 0;
  const workers = Array.from({ length: 8 }, async () => {
    while (i < rows.length) {
      const d = rows[i++];
      const s = await checkOne(d);
      if (process.argv[1]?.endsWith('verify-urls.js')) console.log(`${s.padEnd(40)} ${d.name}  ${d.submit_url}`);
    }
  });
  await Promise.all(workers);
  return rows.length;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { seedDirectories } = await import('./seed.js');
  seedDirectories();
  const n = await checkDirectories();
  console.log(`\nChecked ${n} directories.`);
}
