# Email verification inbox

Many directories send a confirmation link or a one-time code after you submit. The optional inbox reader handles those for you.

**How it works:** every directory gets its own address on a domain you own, such as `saashub@yourdomain.com`. A catch-all rule forwards all of them to one mailbox. The app reads that mailbox over IMAP, matches each email to its directory, opens the confirmation link on the directory's own site, and types codes into the tab that is waiting for one.

A bonus: you can see exactly which directory later sends marketing email, because each one only knows its own address.

## What you need

- A domain you control. Any domain works; the steps below use Cloudflare, which is free.
- A mailbox that supports IMAP. The steps use a new Gmail account.

## 1. Create a Gmail just for listings

1. Create a new Google account.
2. Turn on [2-Step Verification](https://myaccount.google.com/signinoptions/two-step-verification). Google only offers app passwords after this.
3. Open [App passwords](https://myaccount.google.com/apppasswords), create one named "One Click Listings", and copy the 16 letters.

Never paste the app password anywhere except the app's Settings page. If you ever expose it, delete it on the same Google page and create a new one.

If the App passwords page says *"The setting you are looking for is not available for your account"*, 2-Step Verification is not on yet, or the account is very new; wait a few hours and try again.

## 2. Forward every address on your domain (Cloudflare Email Routing)

Plain Email Routing forwarding is free and does not use Workers requests.

1. Cloudflare dashboard → your domain → **Email → Email Routing** → enable it.
2. If it reports *"Existing non-Cloudflare MX records conflict"*, go to **DNS → Records**, delete the old **MX** records and the old `v=spf1 …` **TXT** record from your previous email provider, then enable again. Cloudflare adds its own MX, SPF and DKIM records.
3. **Destination addresses** → add your Gmail → click the verification link Cloudflare emails to it.
4. **Routing rules → Catch-all address → Edit** → action **Send to an email** → your Gmail → save, and make sure it is switched **on**.

> If you already receive email on that domain, the catch-all also forwards any address that has no rule of its own. Add a custom address rule for any address that should go somewhere else.

**Using a different DNS provider?** Any provider with catch-all forwarding works (Namecheap *Redirect Email* with alias `*`, ImprovMX, Forward Email, your own mail server). Point it at the mailbox you'll connect.

## 3. Connect it in the app

Settings → **Verification inbox**:

| Field | Example |
|---|---|
| Catch-all domain | `yourdomain.com` |
| Inbox email (IMAP login) | `mylistings@gmail.com` |
| IMAP server | `imap.gmail.com` (Outlook: `outlook.office365.com`, Fastmail: `imap.fastmail.com`) |
| App password | the 16 letters from step 1 |

Leave **Open verification links automatically** on unless you want to click each link yourself.

## 4. Test it

Send an email from any other account to `test@yourdomain.com`, wait a minute, and press **Check now** on the **Inbox** page. It should appear with the address it was sent to. The Setup guide's inbox step turns green once a check succeeds.

## What the app will and won't do

- It reads only new mail (on the first run, the latest 50 messages), in Inbox and Spam.
- It opens a link only if it is on the directory's or sender's own domain **and** looks like a confirm/verify/activate link. It never opens unsubscribe links or links to other domains.
- It never sends email and never deletes or moves your messages.
- Without a catch-all domain, your profile's contact email is used for every directory and the reader matches by sender domain only.
