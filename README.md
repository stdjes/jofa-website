# JOFA website

The website of Johnny Football Academy, Okpanam, Delta State. React pages prepared on a small Node server, with SQLite.

    npm install
    npm run build
    npm start

Then open http://localhost:4400. The admin has a private address, made up on first start and kept in `data/admin-address.txt` (or set `ADMIN_PATH`); the first visit asks for the code in `data/first-code.txt`. Pages for people inside JOFA, such as the register, elections and attendance, sit in a second private folder kept in `data/private-address.txt` (or set `PRIVATE_PATH`).

    npm test

This public copy has sample content and drawn placeholders. The academy's real photos, videos and names are kept out of it.

If the site is also reached by other addresses, list them so that biometrics work there too: `PASSKEY_SITES="https://team.example.com https://inside.example.com"` and the domain they share, `PASSKEY_RP=example.com`.

## Cloudflare

The same site also runs on Cloudflare, inside one Durable Object that holds the database and the pictures added in the admin.

    npm run build:cloudflare
    npm run test:cloudflare

The test runs it on this computer and compares every public page with the ordinary server. Before the first `npm run deploy:cloudflare`, set the public address in `wrangler.jsonc` and add four secrets with `wrangler secret put`: `DATA_KEY` (32 random bytes in base64, keep a copy somewhere safe: stored forms cannot be opened without it), `ADMIN_PATH`, `PRIVATE_PATH` and `SETUP_CODE`. `cloudflare/copy.js` then brings the content over, and works only until the first owner has signed up.

## Emails

Forms, replies and admin links are emailed through [Resend](https://resend.com). Until it is connected, emails are written and kept with each form, and nothing is sent. To connect it, verify a domain there and set:

- `MAIL_KEY`: a key that may only send. On Cloudflare, add it with `wrangler secret put MAIL_KEY`.
- `MAIL_FROM`: the sender, on the verified domain, like `JOFA <hello@example.org>`.

Answers go to the email address in the academy's contact details. If Resend has trouble, the site tries again every ten minutes. An email that has waited two days is not sent.
