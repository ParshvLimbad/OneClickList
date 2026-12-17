import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { getSetting } from './db.js';

const MODEL = 'claude-opus-5-5';

function client() {
  const key = getSetting('anthropic_api_key') || process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  return new Anthropic({ apiKey: key });
}

export function aiAvailable() {
  return !!(getSetting('anthropic_api_key') || process.env.ANTHROPIC_API_KEY);
}

async function parse(schema, system, user, maxTokens = 8000) {
  const c = client();
  if (!c) throw new Error('No Anthropic API key set (Settings page).');
  const res = await c.messages.parse({
    model: MODEL,
    max_tokens: maxTokens,
    output_config: { effort: 'low', format: zodOutputFormat(schema) },
    system,
    messages: [{ role: 'user', content: user }],
  });
  if (res.stop_reason === 'refusal') throw new Error('Model declined this request.');
  if (!res.parsed_output) throw new Error(`Model returned no usable JSON (stop_reason: ${res.stop_reason}).`);
  return res.parsed_output;
}

// ---------- Form mapping ----------
const MappingSchema = z.object({
  page_kind: z.enum(['submission_form', 'login_required', 'signup_form', 'paywall', 'not_found', 'success', 'other']),
  reason: z.string(),
  fills: z.array(z.object({
    field_id: z.string(),
    action: z.enum(['fill', 'select', 'check', 'upload_logo', 'upload_screenshot']),
    value: z.string(),
  })),
  submit_button_id: z.string(),
});

export async function mapFormWithAI(profile, page) {
  const system = `You fill in website directory submission forms on behalf of the product owner.
You get the product profile and a list of form fields found on a page (each with an id).
Decide what kind of page it is, and for each field you can answer from the profile, return a fill.
Rules:
- Use only facts from the profile. Never invent emails, prices, phone numbers or claims.
- Respect each field's maxlength: shorten text to fit.
- For select/radio fields, value must be one of the listed option values; pick the closest match, or skip the field.
- action "check" with value "true" for checkboxes to tick. Never tick newsletter/marketing opt-ins.
  Tick terms/consent boxes only if the profile flag auto_accept_terms is true.
- Use upload_logo for logo/icon/avatar file inputs, upload_screenshot for screenshot/image/cover/thumbnail file inputs (only if the profile has those files).
- Skip password fields, captcha fields, payment/card fields, and anything you cannot answer.
- Never put the product URL into privacy-policy, terms, logo-URL, image-URL or social-profile fields; skip them unless the profile has that exact value.
- submit_button_id: the id of the button that submits the listing (empty string if none).
- page_kind: login_required if the page needs the user to sign in before the listing form; paywall if a payment is required to submit; success if the page already says the submission was received.`;
  const user = `PRODUCT PROFILE (JSON):\n${JSON.stringify(profile, null, 1)}\n\nPAGE URL: ${page.url}\nPAGE TITLE: ${page.title}\nPAGE TEXT (start):\n${page.text.slice(0, 3000)}\n\nFORM FIELDS (JSON):\n${JSON.stringify(page.fields, null, 1)}\n\nBUTTONS (JSON):\n${JSON.stringify(page.buttons, null, 1)}`;
  return parse(MappingSchema, system, user);
}

// ---------- Listing kit writer ----------
const KitSchema = z.object({
  tagline: z.string(),
  description_short: z.string(),
  description_long: z.string(),
  features: z.string(),
  use_cases: z.string(),
  category: z.string(),
  tags: z.string(),
  alternatives: z.string(),
});

export async function writeListingKit(profile, siteText) {
  const system = `You write directory listing copy for a product. Plain, specific, honest. No hype words ("revolutionary", "game-changing"), no emojis, no claims the site text does not support.`;
  const user = `Write the listing kit for this product.
- tagline: under 60 characters
- description_short: 120-160 characters
- description_long: 2-4 short paragraphs, 120-250 words, separated by blank lines
- features: 4-8 lines, one feature per line, no bullets
- use_cases: 3-5 lines, one per line
- category: one main category (2-3 words)
- tags: 6-10 comma separated keywords
- alternatives: up to 5 well-known competitors, comma separated (empty if unsure)

EXISTING PROFILE: ${JSON.stringify(profile)}
WEBSITE TEXT:
${siteText.slice(0, 12000)}`;
  return parse(KitSchema, system, user, 8000);
}
