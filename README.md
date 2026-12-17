# One Click Listings

**Fill in one form about your product. Submit it to 850+ startup, SaaS and AI directories from a real Chrome window on your own computer.**

**Website:** https://parshvlimbad.github.io/OneClickList/

One Click Listings is a free, open-source, local alternative to paid "submit your startup everywhere" services. It opens each directory's submission page, finds the form, fills it from your product profile, and either submits it or leaves it open for you to check. Logins, CAPTCHAs and email confirmations are handled with you in the loop, not around you.

![Launch page](docs/screenshots/launch.png)

## Features

- **One product profile, many directories.** Name, tagline, descriptions, category, pricing, socials, logo and screenshots, written once.
- **852 checked directories included.** Each was opened in Chrome and kept only if it has a working listing form, or a login in front of one. See [docs/directory-list.md](docs/directory-list.md).
- **Real browser, your sessions.** Uses your installed Google Chrome with its own profile. Log in to a directory once and the login is remembered for every later product.
- **Smart form filling.** Keyword matching works out of the box. Add an Anthropic API key and Claude reads unusual forms and writes a description that fits each site.
- **You stay in control.** Auto-submit is **off** by default: forms are filled and left open for you to review. Sites that need a login or CAPTCHA wait in a "Needs you" queue.
- **Email verification inbox (optional).** Each directory gets its own address on a catch-all domain. The app reads the inbox over IMAP, opens confirmation links on the directory's own site, and types emailed codes into the waiting tab.
- **Progress tracking.** A board of every submission (queued, needs you, submitted, live, failed), screenshots as proof, and the live listing URL once you confirm it.
- **Setup guide.** A checklist inside the app that ticks itself off as you finish each step.
- **Runs entirely on your machine.** No account, no server, no telemetry. Data lives in a local SQLite file.

![Setup guide](docs/screenshots/setup-guide.png)

## Quick start

You need [Node.js](https://nodejs.org) **22.13 or newer** and [Google Chrome](https://www.google.com/chrome/).

```bash
git clone https://github.com/ParshvLimbad/OneClickList.git
cd OneClickList
npm install
npm run build
npm start
```

Open **http://localhost:4321** and follow the **Setup guide** in the sidebar.

To try it safely first, use the guide's **practice run**. It adds a fake directory form that only exists on your computer, so you can watch a full fill and submit without touching a real site.

## Documentation

| Guide | What's in it |
|---|---|
| [Getting started](docs/getting-started.md) | Install, first launch, every setting explained |
| [How it works](docs/how-it-works.md) | The runner, form matching, statuses, where data is stored |
| [Email verification](docs/email-verification.md) | Catch-all domain + Gmail app password setup (Cloudflare, free) |
| [Directory list](docs/directory-list.md) | Where the 852 sites came from, adding your own, re-checking the list |
| [Contributing](CONTRIBUTING.md) | Development setup, project layout, how to send a fix |
| [Security](SECURITY.md) | What is stored where, and how to report a problem |

## Use it responsibly

- Submit **real products** that fit each directory, one listing per product per site.
- Respect each site's terms. Some directories forbid automated submissions; skip those.
- Keep auto-submit off until you have checked a few filled forms yourself.
- The app never solves CAPTCHAs or creates accounts for you. Those steps are always yours.

## Tech

Node.js + Express, SQLite (`node:sqlite`), Playwright driving your installed Chrome, React + Tailwind CSS v4 + Vite for the dashboard, ImapFlow for the inbox, and the Anthropic SDK for optional AI matching.

## License

[MIT](LICENSE)
