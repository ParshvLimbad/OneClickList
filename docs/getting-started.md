# Getting started

## Requirements

- **Node.js 22.13+** (the app uses the built-in `node:sqlite` module). Node 24 is recommended.
- **Google Chrome**, installed normally. The app drives your installed Chrome; it does not download its own browser.
- Windows, macOS or Linux.

## Install and run

```bash
git clone https://github.com/ParshvLimbad/one-click-listings.git
cd one-click-listings
npm install
npm run build   # builds the dashboard into dist/
npm start       # serves everything on http://localhost:4321
```

The server only listens on `127.0.0.1`, so nothing is reachable from other machines.

For development, `npm run dev` serves the dashboard through Vite with hot reload (see [CONTRIBUTING.md](../CONTRIBUTING.md)).

On first start the app creates `data/` with a SQLite database and loads the directory list into it.

## Your first launch

The **Setup guide** page walks through this, but in short:

1. **Product profile.** Fill in name, website, tagline (under 60 characters works everywhere), short and long description, category, tags, pricing, contact email and your name. Upload a square logo and 1–3 screenshots.
2. **Practice run (recommended).** In the Setup guide, click *Add practice form*, then launch to that one directory only. A Chrome window opens and fills a fake form served by the app itself.
3. **Launch.** On the Launch page, pick directories by category, login type or CAPTCHA, and add them to the queue. Start with 20–30.
4. **Start the runner.** The button in the sidebar. It works through the queue in a Chrome window.
5. **Help where needed.** Anything that needs a login, a CAPTCHA or your review appears under *Needs you* on the Overview and Submissions pages. Do the step in the open tab, then press *Done* (or *Retry* after logging in).

Logins are saved in the app's own Chrome profile (`data/chrome-profile`), so each directory only needs one login, ever.

## Settings

| Setting | Default | What it does |
|---|---|---|
| Auto-submit | Off | When off, forms are filled and left open for you to press the site's submit button. When on, the app clicks submit and checks for a success message. |
| Tick "I agree to the terms" boxes | Off | Lets the app tick terms checkboxes. Leave off if you want to read each site's terms. |
| Use AI to match form fields | On | Only has an effect when an Anthropic API key is set. |
| Close tabs after a confirmed submission | On | Keeps the browser tidy. |
| Max open tabs | 8 | How many "needs you" tabs can wait at once before the runner pauses. |
| Delay between directories | 1.5 s | Pause between sites. |
| Anthropic API key | — | Optional. Enables AI form matching and the listing-copy writer. Stored only in the local database. The `ANTHROPIC_API_KEY` environment variable also works. |
| Chrome path | auto | Only needed if Chrome is installed somewhere unusual. |
| Verification inbox | — | Catch-all domain, IMAP login and app password. See [email-verification.md](email-verification.md). |

## Custom font (optional)

The dashboard uses Roboto. To use another font locally, put a `.woff2` file at `public/fonts/font.woff2` and rebuild. That folder is git-ignored, so fonts with restrictive licenses are never committed.

## Updating

```bash
git pull
npm install
npm run build
npm start
```

When a release ships a new version of the directory list, it is merged into your database on the next start. New directories are added, and your own directories, products and history are kept.

## Resetting

Stop the app and delete the `data/` folder. This removes products, submissions, settings, saved logins and the inbox password.
