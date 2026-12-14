# MAE. website

Plain HTML, CSS and JavaScript. No build step.

## Run it

```bash
python3 -m http.server 5178 --directory "/Users/maebrymagilke/MAE./site"
```

Then open http://localhost:5178. Double-clicking `index.html` also works.

## Pages

| Page | File |
|---|---|
| Home (magazine cover, fit tiles, sports map, Judges 8:4) | `index.html` |
| Our Why | `our-why.html` |
| Shop | `shop.html` |
| Court & Field (basketball, soccer, tennis, volleyball) | `court-field.html` |
| Run & Lift (running, lifting) | `run-lift.html` |
| Community / The 300 | `community.html` |
| Checkout + pre-order confirmation | `checkout.html` |

## Change things

- **Prices, product names, colors:** `PRODUCTS` at the top of `js/mae.js`. Once Shopify is connected, Shopify's prices replace these on the page.
- **Shopify (products, cart, checkout, payments):** fill in `CONFIG.shopify` in `js/mae.js` with the store domain and the public Storefront API token from the Headless sales channel. Each product in `PRODUCTS` has a `handle` that must match its Shopify product handle (see `products-draft.csv`), with a Size option of XS to XL. Once both values are set, the fit pages show Add to bag, prices and sold-out sizes come from Shopify, and Checkout opens Shopify's secure checkout. A product Shopify doesn't return (not created yet, or not published to the Headless channel) keeps its Notify me form. While either value is null, checkout.html runs the old Drop 01 pre-order flow, which charges nothing.
- **"Why it's made this way" lines:** `FITS` in `js/mae.js`.
- **Map pins (sport, place, which fit):** `SPORTS` in `js/mae.js`.
- **Hero video:** swap `assets/video/court-hero.mp4` (keep it short, muted, under about 6 MB).
- **Colors and fonts:** the tokens at the top of `css/mae.css`.

## Placeholders to replace

- Product images are sketches labeled `[Mockup]`. "Close-up coming" squares sit inside each "why" line.
- The hero video and court stills are filler from a streetball screen recording. Replace them before the site goes public.
- Email sign-ups (Drop 0.5, Drop 01, Notify me) post to the Google Apps Script, which saves them to the Waitlist tab. Sign-ups with a phone number also send `sms_consent` (the version of the SMS wording they saw); the script doesn't save that field yet.
