# Contributing

Thanks for helping. Bug reports, broken-directory reports and pull requests are all welcome.

## Development setup

```bash
npm install
npm run dev
```

`npm run dev` starts the Express server with Vite in middleware mode, so the dashboard reloads as you edit files in `client/`. Server changes need a restart. Open http://localhost:4321.

`npm run build` must pass before you open a pull request.

## Project layout

```
client/src/          React dashboard
  App.jsx            Shell, sidebar, routing
  pages/             One file per page (Guide, Overview, Products, Launch, Board, Inbox, Directories, Settings)
  components/ui.jsx  Small UI kit (Button, Card, Input, Badge, Modal, toast …)
  index.css          Tailwind v4 theme
server/
  index.js           Express API and the local practice form (/test-directory)
  runner.js          Queue, Chrome control, parked tabs
  formfill.js        Page reader script, keyword field matcher, success/error detection
  llm.js             Optional Claude form matching and listing-copy writer
  inbox.js           IMAP reader, link and code handling
  db.js              SQLite schema and helpers
  seed.js            Loads directories.seed.json into the database
  deep-check.js      Classifies candidate sites in headless Chrome
  build-seed.js      Turns deep-check results into directories.seed.json
  verify-urls.js     Quick HTTP re-check of directories already in the database
shared/profile.js    Product profile fields (used by both client and server)
lists/candidates.tsv Candidate directory URLs
site/                Landing page (Vite + React + Animate UI), deployed to GitHub Pages
docs/                User documentation
```

## Landing page

The website in `site/` has its own dependencies:

```bash
cd site
npm install
npm run dev
```

Its stats and directory names are generated from `server/directories.seed.json` on every build. It is hosted on Cloudflare Pages (static only), which rebuilds it from `main` on every push: root directory `site`, build command `npm run build`, output `dist`.

## Testing changes safely

Never test against real directories with a real product. Use:

- The **practice form** at http://localhost:4321/test-directory (the Setup guide can add it as a directory).
- A fake product profile.
- Auto-submit **off** when you do need to look at a real site's form, so nothing is sent.

## Pull requests

- Keep changes focused; one fix or feature per PR.
- Describe what you changed and how you tested it.
- For directory list changes, say what you saw on the site (closed, now paid, form moved to a new URL).
- Don't commit anything from `data/`, API keys, or font files.

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).
