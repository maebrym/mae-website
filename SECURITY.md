# Security

## Reporting a problem
Found a security problem on wearmae.co? Email wearmae.co@gmail.com with "Security" in the subject. Please don't post it publicly first.

## How the site is protected
wearmae.co is plain HTML, CSS and JavaScript on GitHub Pages. There is no server and no database, and the site never sees a card number.

| Protection | Where |
|---|---|
| HTTPS everywhere, with `upgrade-insecure-requests` | GitHub Pages "Enforce HTTPS" + the security policy |
| Content Security Policy: scripts only from wearmae.co, no inline scripts, no plugins | `<meta http-equiv="Content-Security-Policy">` at the top of every page |
| Referrer policy: other sites see only `wearmae.co`, never the full page address | `<meta name="referrer">` on every page |
| Clickjacking guard: the page hides itself inside another site's frame | top of `js/mae.js` |
| Everything shown from the bag or a form is escaped before it's put on the page | `esc()` in `js/mae.js` |
| The bag in the browser's storage is checked line by line before use | `Bag.items` in `js/mae.js` |
| Spam guard on every form (hidden "website" field) | forms + the Apps Script |
| Payments run on Shopify's checkout, never on this site | `CONFIG.shopify` (PR 2) |

### The security policy
The policy lists every outside address a page may talk to:

- `script.google.com` / `script.googleusercontent.com`: the Google Apps Script that saves sign-ups and pre-orders
- `shop.wearmae.co` / `*.myshopify.com`: the Shopify cart and checkout

**Adding a new outside service** (analytics, a pixel, a chat widget, a font from a CDN, an embed): add its address to the policy on every page in the same pull request, and say why in the PR. If it isn't in the policy, the browser blocks it and the Site checks run fails. That's on purpose.

GitHub Pages can't send custom HTTP headers, so `frame-ancestors`, `X-Frame-Options` and HSTS headers aren't available. The clickjacking guard in `js/mae.js` and GitHub's HTTPS cover the same ground. If the site ever moves behind Cloudflare or to Shopify, send these as real headers instead.

### Secrets
Nothing in this repo is secret, and nothing should be. The Shopify **Storefront** token (PR 2) is a public, read-only token made to sit in website code. Never put a Shopify **Admin** token (`shpat_...`), a Stripe secret key (`sk_live_...`), or any password in these files. The static check fails if it sees one.

### The order inbox (Google Apps Script)
The script that saves sign-ups and pre-orders lives in Google Apps Script, not in this repo (a copy is in the project files as `order-email/Code.gs`). It checks every field itself, recomputes prices from its own list, refuses odd input, stops anything that would turn into a spreadsheet formula, and limits how often one email can submit. After changing it, deploy a new version (Deploy > Manage deployments > Edit > New version).

## Checks that run on every pull request
`.github/workflows/site-checks.yml` runs `tests/` on every pull request. See ACCESSIBILITY.md for the accessibility half. The security half:

- every page has the security policy and referrer tag, with no inline scripts or `onclick=""` handlers
- no `http://` links, no `target="_blank"` without `rel="noopener"`, no `eval`
- nothing that looks like a private key or token
- a real browser loads every page with the policy on and fails on anything it blocks
- the bag ignores tampered storage, and the page hides inside another site's frame

CodeQL (`.github/workflows/codeql.yml`) also scans the JavaScript for security bugs, and Dependabot keeps the check tools and Actions patched.
