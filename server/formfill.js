// Reads a page's form fields and maps the product profile onto them without AI.
import { founderName } from '../shared/profile.js';

// Runs inside the browser page. Tags every visible field with data-ocl-id and returns a description.
export function extractPageScript() {
  const visible = el => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    if (el.type === 'file') return true; // file inputs are often hidden behind a styled button
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const clean = t => (t || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const labelFor = el => {
    const parts = [];
    if (el.id) {
      const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (l) parts.push(l.innerText);
    }
    const wrap = el.closest('label');
    if (wrap) parts.push(wrap.innerText);
    if (el.getAttribute('aria-label')) parts.push(el.getAttribute('aria-label'));
    const lb = el.getAttribute('aria-labelledby');
    if (lb) lb.split(/\s+/).forEach(id => { const n = document.getElementById(id); if (n) parts.push(n.innerText); });
    if (!parts.length) {
      // nearest preceding text in the same container
      let p = el.parentElement;
      for (let i = 0; i < 3 && p && !parts.length; i++, p = p.parentElement) {
        const t = clean(Array.from(p.childNodes).filter(n => n !== el && !n.contains?.(el)).map(n => n.textContent).join(' '));
        if (t) parts.push(t);
      }
    }
    return clean(parts.join(' | '));
  };

  const formIndex = el => { const f = el.closest('form'); return f ? Array.from(document.forms).indexOf(f) : -1; };
  let n = 0;
  const fields = [];
  const nodes = document.querySelectorAll('input, textarea, select, [contenteditable="true"]');
  for (const el of nodes) {
    const type = (el.getAttribute('type') || el.tagName).toLowerCase();
    if (['hidden', 'submit', 'button', 'reset', 'image', 'search'].includes(type)) continue;
    if (!visible(el) || el.disabled || el.readOnly) continue;
    if (el.closest('[aria-hidden="true"]')) continue;
    const id = el.getAttribute('data-ocl-id') || `f${++n}`;
    el.setAttribute('data-ocl-id', id);
    const f = {
      id, tag: el.tagName.toLowerCase(), type,
      name: el.getAttribute('name') || '', html_id: el.id || '',
      placeholder: el.getAttribute('placeholder') || '',
      label: labelFor(el), required: el.required || el.getAttribute('aria-required') === 'true',
      maxlength: el.maxLength > 0 ? el.maxLength : null,
      value: (el.value || '').slice(0, 80),
      form: formIndex(el),
    };
    if (el.tagName === 'SELECT') f.options = Array.from(el.options).slice(0, 80).map(o => ({ value: o.value, text: clean(o.text) }));
    if (type === 'radio') f.options = [{ value: el.value, text: f.label }];
    if (type === 'file') f.accept = el.getAttribute('accept') || '';
    fields.push(f);
  }
  const buttons = [];
  let b = 0;
  for (const el of document.querySelectorAll('button, input[type="submit"], [role="button"], a.button, a.btn')) {
    if (!visible(el)) continue;
    const text = clean(el.innerText || el.value || el.getAttribute('aria-label'));
    if (!text || text.length > 60) continue;
    const id = el.getAttribute('data-ocl-btn') || `b${++b}`;
    el.setAttribute('data-ocl-btn', id);
    buttons.push({ id, text, type: el.getAttribute('type') || '', in_form: !!el.closest('form'), form: formIndex(el) });
  }
  // Links/buttons that lead to a submission form (used when the page has no form yet).
  const navLinks = [];
  for (const el of document.querySelectorAll('a, button')) {
    if (!visible(el)) continue;
    const text = clean(el.innerText || el.getAttribute('aria-label'));
    if (!text || text.length > 40) continue;
    if (/^[+\s]*(submit|add|list|launch|post|new)\b.*\b(tool|startup|product|site|app|project|saas|website|listing|business|company|launch|submission)|^[+\s]*submit$|get listed|list your|add listing|submit (now|for free)|launch now/i.test(text)) {
      const id = el.getAttribute('data-ocl-btn') || `n${navLinks.length + 1}`;
      el.setAttribute('data-ocl-btn', id);
      navLinks.push({ id, text });
    }
  }
  // Cookie banners: the privacy-preserving choice.
  const cookieReject = Array.from(document.querySelectorAll('button, a, [role="button"]')).find(el => visible(el)
    && /^(reject( all| non-essential)?|decline( all)?|only (necessary|essential)|necessary only|use necessary cookies only|deny)$/i.test(clean(el.innerText)));
  if (cookieReject) cookieReject.setAttribute('data-ocl-btn', 'cookie-reject');
  const html = document.documentElement.innerHTML;
  const captcha = /g-recaptcha|recaptcha\/api|hcaptcha\.com|h-captcha|cf-turnstile|challenges\.cloudflare\.com\/turnstile|friendlycaptcha|arkoselabs/i.test(html)
    || !!document.querySelector('iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="turnstile"]');
  const text = clean(document.body?.innerText || '').slice(0, 4000);
  return {
    url: location.href, title: document.title, fields, buttons: buttons.slice(0, 40), captcha,
    navLinks: navLinks.slice(0, 5), cookieReject: !!cookieReject,
    hasPassword: !!document.querySelector('input[type="password"]'),
    text: (document.body?.innerText || '').replace(/\s+/g, ' ').slice(0, 6000),
    shortText: text,
  };
}

const has = (s, re) => re.test(s);

const NEWSLETTER_BTN = /subscribe|newsletter|join (the )?(list|waitlist|newsletter)|get updates|notify me|sign me up/i;

// Keep only the page's main form: drop newsletter/search forms and pick the form with the most fields.
export function focusMainForm(info) {
  const groups = new Map();
  for (const f of info.fields) {
    if (!groups.has(f.form)) groups.set(f.form, []);
    groups.get(f.form).push(f);
  }
  let best = null, bestScore = 0;
  for (const [form, fields] of groups) {
    const text = fields.filter(f => !['checkbox', 'radio', 'file'].includes(f.type));
    const btns = info.buttons.filter(b => b.form === form);
    const onlyEmail = text.length > 0 && text.every(f => f.type === 'email' || /e-?mail/i.test(`${f.label} ${f.name} ${f.placeholder}`));
    const isNewsletter = (onlyEmail && text.length <= 2) || (form !== -1 && btns.length > 0 && btns.every(b => NEWSLETTER_BTN.test(b.text)));
    if (isNewsletter) continue;
    const score = text.length * 2 + fields.length - text.length;
    if (score > bestScore) { bestScore = score; best = form; }
  }
  if (best === null) return { ...info, fields: [], buttons: info.buttons.filter(b => !NEWSLETTER_BTN.test(b.text)) };
  return {
    ...info,
    fields: groups.get(best),
    buttons: info.buttons.filter(b => (best === -1 || b.form === best || b.form === -1) && !NEWSLETTER_BTN.test(b.text)),
  };
}

function pickOption(options, wanted) {
  if (!options?.length || !wanted) return null;
  const words = String(wanted).toLowerCase().split(/[\s,/&]+/).filter(w => w.length > 2);
  let best = null, score = 0;
  for (const o of options) {
    if (!o.value && !o.text) continue;
    const t = `${o.text} ${o.value}`.toLowerCase();
    if (/^(select|choose|--|pick)/.test(o.text.toLowerCase())) continue;
    const sc = words.reduce((a, w) => a + (t.includes(w) ? 1 : 0), 0);
    if (sc > score) { score = sc; best = o; }
  }
  return best;
}

function fit(text, max) {
  if (!text) return text;
  text = String(text);
  if (!max || text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).trim() + '…';
}

// Keyword-based mapping. Returns the same shape as the AI mapper.
export function mapFormHeuristic(p, page) {
  const fills = [];
  for (const f of page.fields) {
    const s = `${f.label} ${f.name} ${f.html_id} ${f.placeholder}`.toLowerCase();
    let v = null, action = 'fill';
    if (f.type === 'password' || has(s, /captcha|card|cvc|cvv|iban|coupon|promo/)) continue;
    if (f.type === 'file') {
      if (has(s, /logo|icon|avatar|favicon/) && p.logo) fills.push({ field_id: f.id, action: 'upload_logo', value: '' });
      else if (has(s, /screen|image|cover|thumb|banner|photo|media|gallery/) && p.screenshots?.length) fills.push({ field_id: f.id, action: 'upload_screenshot', value: '' });
      else if (p.logo && /image/.test(f.accept)) fills.push({ field_id: f.id, action: 'upload_logo', value: '' });
      continue;
    }
    if (f.type === 'checkbox') {
      if (has(s, /terms|agree|accept|consent|privacy|confirm|policy/) && p.auto_accept_terms) fills.push({ field_id: f.id, action: 'check', value: 'true' });
      continue;
    }
    if (f.type === 'radio') {
      // Tick the radio whose own label is exactly the pricing model ("Free" must not match "Freemium").
      const lab = (f.label || '').trim();
      if (p.pricing && new RegExp(`^${p.pricing.replace(/[^a-z ]/gi, '')}(?![a-z])`, 'i').test(lab)) fills.push({ field_id: f.id, action: 'check', value: 'true' });
      continue;
    }
    if (f.tag === 'select') {
      let opt = null;
      if (has(s, /pric|plan|cost|model/)) opt = pickOption(f.options, p.pricing);
      else if (has(s, /countr/)) opt = pickOption(f.options, p.country);
      else if (has(s, /categ|type|industry|niche|topic|tag/)) opt = pickOption(f.options, `${p.category} ${p.tags}`);
      if (opt) fills.push({ field_id: f.id, action: 'select', value: opt.value });
      continue;
    }
    // Fields we have no honest value for: leave them for the person (or skip if optional).
    if (has(s, /privacy|terms|policy|logo|icon|favicon|avatar|image|screenshot|cover|thumbnail|banner|gif|video thumb|coupon|discount|promo|referral|password|captcha|api key/)) continue;
    if (f.type === 'email' || has(s, /e-?mail/)) v = p.contact_email;
    else if ((f.type === 'url' || has(s, /\b(website|web site|url|homepage|domain|site link|product link|tool link)\b/)) && !has(s, /name|title|twitter|linkedin|github|youtube|facebook|instagram|affiliate|video|demo/)) v = p.url;
    else if (has(s, /twitter|\bx\.com|\bx handle|\bx url/)) v = p.twitter;
    else if (has(s, /linkedin/)) v = p.linkedin;
    else if (has(s, /github|repo/)) v = p.github;
    else if (has(s, /youtube|video|demo/)) v = p.video_url || p.youtube;
    else if (has(s, /facebook/)) v = p.facebook;
    else if (has(s, /instagram/)) v = p.instagram;
    else if (has(s, /affiliate/)) v = p.affiliate_url;
    else if (has(s, /phone|mobile|tel/) || f.type === 'tel') v = p.phone;
    else if (has(s, /first ?name|given/)) v = p.founder_first;
    else if (has(s, /last ?name|surname|family/)) v = p.founder_last;
    else if (has(s, /your name|full name|author|founder|maker|submitter|contact name|^\s*name\s*$/) && !has(s, /product|tool|app|startup|project|company|site|website|business/)) v = founderName(p) || p.name;
    else if (has(s, /role|position|job title/)) v = p.founder_role;
    else if (has(s, /company|organi[sz]ation|business name/)) v = p.company_name || p.name;
    else if (has(s, /tagline|slogan|headline|one.?liner|subtitle|catchphrase|short desc|summary|elevator/)) v = f.maxlength && f.maxlength < 80 ? p.tagline : (has(s, /short desc|summary/) ? p.description_short : p.tagline);
    else if (has(s, /url|website|link|homepage|domain|site/) || f.type === 'url') v = p.url;
    else if (has(s, /name|title/)) v = p.name;
    else if (has(s, /feature/)) v = p.features;
    else if (has(s, /use.?case/)) v = p.use_cases;
    else if (has(s, /tag|keyword/)) v = p.tags;
    else if (has(s, /categ/)) v = p.category;
    else if (has(s, /pric/)) v = p.price_from || p.pricing;
    else if (has(s, /alternative|competitor/)) v = p.alternatives;
    else if (has(s, /countr/)) v = p.country;
    else if (has(s, /city|location/)) v = [p.city, p.country].filter(Boolean).join(', ');
    else if (has(s, /descr|about|detail|tell us|pitch|message|comment|content|body|what does/) || f.tag === 'textarea' || f.type === 'textarea') {
      v = (f.maxlength && f.maxlength < 300) ? p.description_short : (p.description_long || p.description_short);
    }
    else if (f.type === 'date' && p.launch_date) v = p.launch_date;
    if (v) fills.push({ field_id: f.id, action, value: fit(v, f.maxlength) });
  }
  const sub = page.buttons.find(b => b.type === 'submit' && b.in_form)
    || page.buttons.find(b => /^(submit|send|add|list|launch|publish|save|continue|next)\b/i.test(b.text))
    || page.buttons.find(b => /submit|add (your|my)? ?(tool|product|site|startup)|get listed/i.test(b.text));
  let page_kind = 'submission_form';
  const realFields = page.fields.filter(f => !['checkbox', 'radio'].includes(f.type));
  if (page.hasPassword && realFields.length <= 4) page_kind = 'login_required';
  else if (realFields.length === 0) page_kind = /sign ?in|log ?in|continue with google/i.test(page.shortText) ? 'login_required' : 'other';
  if (/\b404\b|page not found/i.test(page.title)) page_kind = 'not_found';
  return { page_kind, reason: 'keyword match', fills, submit_button_id: sub?.id || '' };
}

export const SUCCESS_RE = /thank(s| you)|success|submitted|received|under review|in review|pending (review|approval)|we('|’)ll (review|be in touch|get back)|has been (added|submitted|received)|awaiting|check your (e-?mail|inbox)|confirm your e-?mail|verification (link|email)/i;
export const ERROR_RE = /(is|are) required|required field|invalid|please (enter|fill|provide|select)|error|already (exists|submitted|listed)/i;
