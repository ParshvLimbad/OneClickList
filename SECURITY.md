# Security

## What the app stores, and where

One Click Listings runs only on your computer and listens on `127.0.0.1` (not reachable from your network).

All state lives in the `data/` folder:

- `data/listings.db` holds your settings, **including the Anthropic API key and the inbox app password in plain text**, plus your products and submission history.
- `data/chrome-profile/` holds cookies and logins for the directories you signed in to.

`data/` is git-ignored. Don't share it, sync it to a public place, or commit it. To remove everything, stop the app and delete the folder.

Use a **dedicated** mailbox and an **app password** for the verification inbox, never your main account password. Revoke the app password from your Google account if you stop using the app.

## What the app sends where

- Directory websites receive the product details you entered, through their own forms.
- Your mailbox is read over IMAP (TLS, port 993) when you configure the inbox.
- If you add an Anthropic API key, form field lists and your product profile are sent to the Anthropic API for matching.

There is no telemetry and no other outbound connection.

## Reporting a vulnerability

Please use GitHub's private **Report a vulnerability** form on this repository (Security tab) instead of a public issue. Include steps to reproduce. You'll get a reply as soon as possible.
