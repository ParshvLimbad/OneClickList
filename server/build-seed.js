// Turns deep-check results into server/directories.seed.json (only verified, working entries).
// Usage: node server/build-seed.js <results.jsonl>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const rows = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map(l => JSON.parse(l));

const PARKED = /forsale|godaddy|sedo\.com|dan\.com|afternic|resultlookup|parking|hugedomains|domainmarket|undeveloped/i;
// Big platforms that are not open submission directories.
const NOT_DIRECTORY = /^(zapier\.com|clutch\.co|getapp\.com|apps\.apple\.com|play\.google\.com|chrome\.google\.com|amazon\.|ycombinator\.com$|techcrunch\.com|forbes\.com|wordpress\.org|npmjs\.com|stackoverflow\.com|dev\.to|hashnode\.|substack\.com)/i;

function category(r) {
  const s = `${r.host} ${r.name} ${r.title || ''}`.toLowerCase();
  if (/mcp/.test(s)) return 'Developer tools';
  if (/\bai\b|ai[-.]|gpt|\.ai\b|artificial/.test(s)) return 'AI tools';
  if (/alternative/.test(s)) return 'Alternatives';
  if (/review|g2\.|capterra|trustpilot/.test(s)) return 'Reviews';
  if (/launch|hunt|ship|maker|indie/.test(s)) return 'Launch board';
  if (/saas|software|app|tool|stack/.test(s)) return 'SaaS catalog';
  if (/startup|founder|venture/.test(s)) return 'Startup directory';
  if (/dev|code|github|api/.test(s)) return 'Developer tools';
  if (/design|ui|gallery|inspiration/.test(s)) return 'Design gallery';
  if (/newsletter|weekly|digest/.test(s)) return 'Newsletter';
  if (/directory|dir\b|links?\b|web/.test(s)) return 'General';
  return 'General';
}

function cleanName(r) {
  let n = (r.name || '').replace(/\s+/g, ' ').trim();
  if (!n || /^(submit|here|link|website|visit|submit here|launch|url|add)$/i.test(n) || /^(list|submit|add|launch|get|post) (your|my|a|new)\b/i.test(n) || n.length > 40 || /^https?:/.test(n)) {
    const t = (r.title || '').split(/[|\-–—:·]/)[0].trim();
    n = t && t.length <= 40 && !/submit|launch your|add your/i.test(t) ? t : r.host.replace(/\.(com|io|co|net|org|app|dev|ai|xyz|so|me|site)$/, '');
  }
  if (/^(list|submit|add|launch|get|post|sign|log) (your|my|a|new|in|up)\b|^(home|welcome|login|sign in)$/i.test(n)) n = r.host.replace(/\.[a-z]+$/, '');
  n = n.replace(/^app\./i, '').replace(/\.(com|io|co|net|org|app|dev|so|xyz|site|me|tools?)$/i, '');
  return n.charAt(0).toUpperCase() + n.slice(1);
}

const keep = [];
const seenFinal = new Set();
for (const r of rows) {
  if (!['form', 'login'].includes(r.verdict) || !r.final_url) continue;
  const finalHost = new URL(r.final_url).hostname.replace(/^www\./, '');
  if (PARKED.test(r.final_url) || NOT_DIRECTORY.test(finalHost)) continue;
  // Keep the page we ended on (after following "Submit" links), except a login page: then keep the original submit URL.
  const submit = r.verdict === 'login' && /login|signin|sign-in|sign_in|auth|register|signup|sign-up|sign-up/i.test(new URL(r.final_url).pathname) ? r.url : r.final_url;
  const key = submit.replace(/[?#].*$/, '').replace(/\/$/, '');
  if (seenFinal.has(key)) continue;
  seenFinal.add(key);
  keep.push({
    name: cleanName(r),
    submit_url: submit,
    category: category(r),
    auth: r.auth,
    captcha: r.captcha ? 'yes' : (r.verdict === 'form' ? 'none' : 'unknown'),
    cost: r.paid_hint ? 'freemium' : 'free',
    popularity: r.count,
  });
}
keep.sort((a, b) => (a.auth === 'none' ? 0 : 1) - (b.auth === 'none' ? 0 : 1) || b.popularity - a.popularity);
fs.writeFileSync(path.join(HERE, 'directories.seed.json'), JSON.stringify(keep, null, 1));
const by = k => keep.reduce((m, d) => (m[d[k]] = (m[d[k]] || 0) + 1, m), {});
console.log(`kept ${keep.length} of ${rows.length}`);
console.log('auth', by('auth'), '\ncaptcha', by('captcha'), '\ncategory', by('category'));
