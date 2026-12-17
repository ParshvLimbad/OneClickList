# How it works

## Overview

```
Dashboard (React)  ──HTTP──▶  Express server (127.0.0.1:4321)
                                 │
                                 ├── SQLite (data/listings.db)
                                 ├── Runner ──Playwright──▶ your Google Chrome (data/chrome-profile)
                                 ├── Inbox reader ──IMAP──▶ your mailbox
                                 └── Optional: Anthropic API (form matching)
```

Everything runs on your computer. The only outside connections are the directory websites themselves, your mailbox (if you connect one) and the Anthropic API (if you add a key).

## The runner

For each queued submission the runner:

1. **Opens the submit page** in a new tab of a persistent Chrome window. It uses your installed Chrome, not a bundled browser, and turns off the "controlled by automation" banner so sites see a normal browser.
2. **Rejects cookie banners** (it clicks the "reject non-essential" option when there is one).
3. **Reads the page.** A script tags every input, select, textarea and button, and collects their labels, placeholders and nearby text. Forms inside iframes (Tally, Google Forms, Airtable) are included. Newsletter sign-up boxes and site search are ignored; only the page's main form is kept.
4. **Follows "Submit your tool" links** when the page has no form yet.
5. **Decides what kind of page it is:** a form, a login wall, a CAPTCHA, a paid-only page, or a dead page.
6. **Matches fields to your profile.**
   - *Keyword matching* (always available): label/name/placeholder patterns such as "tagline", "website", "pricing". Fields it has no honest value for (privacy policy URL, coupon code, password) are left empty.
   - *AI matching* (with an Anthropic API key): Claude receives the form's fields and your profile and returns which value goes where, including choosing dropdown options and writing a description length that fits the field.
7. **Fills the form**, uploads your logo or screenshots where asked.
8. **Submits or parks.** With auto-submit on, it clicks submit and looks for success or error text, handling multi-step forms up to 4 steps. With auto-submit off, or when a login, CAPTCHA or missing required field is found, the tab is **parked** and the submission moves to *Needs you*.

Parked tabs are watched every few seconds. If you complete the step yourself and the page shows a success message, the submission is marked submitted automatically.

The queue is ordered so the easiest directories go first: no login and no CAPTCHA, then CAPTCHA only, then login required.

## Statuses

| Status | Meaning |
|---|---|
| Queued | Waiting for the runner |
| Filling | The runner is on it now |
| Needs you | A tab is open waiting for a login, CAPTCHA, a missing field or your review |
| Submitted | The site confirmed the submission (or you marked it done) |
| Live | You confirmed the listing is published and saved its URL |
| Failed | Dead page, paid-only listing, or an error. *Retry* puts it back in the queue |
| Skipped | You chose to skip this directory |

## The inbox reader

When configured, the app checks your mailbox every minute (Inbox and Spam). Each directory was given its own address like `saashub@yourdomain.com`, so emails are matched to the right submission by the address they were sent to, or by the sender's domain as a fallback.

- **Confirmation links** are opened only when they point at the directory's own domain and look like confirm/verify/activate links. Unsubscribe links and links to other sites are never opened.
- **Codes** (4–8 digits, or short letter-number codes next to words like "code" or "OTP") are typed into the waiting tab when it has a code field, or shown on the submission.

See [email-verification.md](email-verification.md) for setup.

## Where data is stored

Everything is in `data/` next to the app, which is git-ignored:

| Path | Contents |
|---|---|
| `data/listings.db` | Products, directories, submissions, event log, inbox log and settings (including the Anthropic key and inbox app password, stored in plain text) |
| `data/chrome-profile/` | The launch browser's profile: cookies and saved logins for directories |
| `data/uploads/` | Logos and screenshots you uploaded |
| `data/screenshots/` | Proof screenshots taken after each submission |

Treat `data/` like a password file: don't share it or commit it.
