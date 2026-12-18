# Accessibility

wearmae.co aims for **WCAG 2.2 level AA**. US courts in website accessibility cases, and the Justice Department's 2024 rule for public websites, point to WCAG 2.1 AA; 2.2 AA includes all of it.

## What's built in
- A "Skip to content" link is the first thing Tab reaches on every page
- Every image has alt text; decorative copies (the repeating photo wall) are hidden from screen readers
- Every form field has a label. Errors are written out, tied to the field, and get focus. Checkout lists every error at the top, with links to the fields
- The bag is a real dialog: focus moves in, Tab stays inside, Escape closes it and focus goes back to the bag button
- The mobile menu says whether it's open and closes with Escape
- The cover video and the sliding photo wall each have a pause button (WCAG 2.2.2). With "Reduce motion" turned on in phone or computer settings, nothing moves on its own
- Text meets AA contrast. Small red text and red bands behind small cream text use `--red-ink` (#b8281a), because the bright court red (#d9301f) is only 4.0:1 on cream; it's fine for big headlines, logos and fills
- Pinch zoom is never blocked

## Colors to use for small text (under 24px, or under 19px bold)
| On this background | Use | Not |
|---|---|---|
| Cream / paper | `--ink`, `--red-ink` (#b8281a), emerald #0b7350 | `--red` (#d9301f), `--yellow`, emerald #0f8a5f |
| Red band | cream text only on `--red-ink` | cream on `--red` |

The MAE. wordmark is a logo, so it's exempt from contrast rules.

## Checks that run on every pull request
`.github/workflows/site-checks.yml` runs these in a real browser:

- **`tests/a11y.mjs`**: axe-core against WCAG 2.0, 2.1 and 2.2 A and AA, plus best practices, on every page at desktop and phone width, and with the bag open, checkout filled in, checkout showing errors, and the mobile menu open
- **`tests/behavior.mjs`**: skip link, bag dialog focus and Escape, menu Escape, pause buttons, reduced motion, form errors and focus, checkout confirmation focus
- **`tests/static.mjs`**: page language, titles, alt text on every image, labels on every field, no zoom blocking, no broken links

To run them on your computer:

```bash
cd tests
npm ci
npx playwright install chromium
npm test
```

## What a robot can't check
Automated checks catch about half of accessibility problems. Before a big launch, try once:

1. Unplug the mouse and go through home > shop > a product > bag > checkout with only Tab, Enter and Escape
2. Turn on VoiceOver (iPhone: Settings > Accessibility > VoiceOver) and sign up for the waitlist
3. Zoom the browser to 200% and make sure nothing is cut off

When real product photos replace the mockups, write alt text that says what a shopper would want to know: the piece, the color, and what's on it.
