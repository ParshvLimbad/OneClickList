// Builds src/stats.json and src/directories.json from the app's directory list, so the site never goes stale.
import fs from 'node:fs';
const seed = JSON.parse(fs.readFileSync(new URL('../../server/directories.seed.json', import.meta.url), 'utf8'));
const candidates = fs.readFileSync(new URL('../../lists/candidates.tsv', import.meta.url), 'utf8').split('\n').filter(Boolean).length;
const count = key => seed.reduce((m, d) => ((m[d[key]] = (m[d[key]] || 0) + 1), m), {});
const easy = seed.filter(d => d.auth === 'none' && d.captcha === 'none').map(d => d.name);
const names = [...new Set([...seed.slice(0, 40).map(d => d.name), ...easy])].filter(n => n.length <= 24 && !/^\d/.test(n)).slice(0, 70);
const stats = { total: seed.length, categories: count('category'), auth: count('auth'), captcha: seed.filter(d => d.captcha === 'yes').length, candidates };
fs.writeFileSync(new URL('../src/stats.json', import.meta.url), JSON.stringify(stats));
fs.writeFileSync(new URL('../src/directories.json', import.meta.url), JSON.stringify(names));
console.log(`site data: ${stats.total} directories, ${names.length} names`);
