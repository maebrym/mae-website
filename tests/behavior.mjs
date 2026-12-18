// Keyboard, focus and security behavior checks that axe can't see.
// Run from the repo root:  node tests/behavior.mjs
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = resolve(process.argv[2] || ".");
const INBOX = /^https:\/\/script\.google\.com\//;

const { url, close } = await serve(ROOT);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
let failed = 0;
async function check(name, fn, opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 }, reducedMotion: opts.reducedMotion || "no-preference" });
  const pg = await ctx.newPage();
  const errors = [];
  pg.on("pageerror", (e) => errors.push(e.message));
  pg.on("console", (m) => { if (m.type() === "error" && /Content Security Policy|Refused to/i.test(m.text())) errors.push(m.text()); });
  // Stand-in for the Google Apps Script inbox, so no real sign-ups or orders are sent.
  await ctx.route(INBOX, (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify({ ok: true, saved: true, code: "ABCD12" }) }));
  try {
    await fn(pg, ctx);
    if (errors.length) throw new Error(errors.join("; "));
    console.log(`✓ ${name}`);
  } catch (e) { failed++; console.log(`✗ ${name}\n   ${e.message.split("\n")[0]}`); }
  await ctx.close();
}
const assert = (ok, msg) => { if (!ok) throw new Error(msg); };
const focused = (pg) => pg.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.className || a.tagName) + "|" + (a.getAttribute("aria-label") || a.textContent.trim().slice(0, 40)) : ""; });

await check("First Tab lands on the skip link, and it jumps to the main content", async (pg) => {
  await pg.goto(url + "shop.html");
  await pg.keyboard.press("Tab");
  assert((await focused(pg)).startsWith("skip|"), "first focus was " + (await focused(pg)));
  await pg.keyboard.press("Enter");
  assert(await pg.evaluate(() => location.hash === "#main"), "skip link did not go to #main");
});

await check("Bag drawer: opens with focus inside, traps Tab, closes on Escape and returns focus", async (pg) => {
  await pg.goto(url + "shop.html");
  await pg.focus("[data-open-bag]");
  await pg.keyboard.press("Enter");
  await pg.waitForTimeout(150);
  assert(await pg.evaluate(() => document.getElementById("bag").contains(document.activeElement)), "focus not inside the bag");
  for (let i = 0; i < 6; i++) await pg.keyboard.press("Tab");
  assert(await pg.evaluate(() => document.getElementById("bag").contains(document.activeElement)), "Tab escaped the open bag");
  await pg.keyboard.press("Escape");
  await pg.waitForTimeout(400);
  assert(await pg.evaluate(() => document.getElementById("bag").hidden), "bag still open after Escape");
  assert(await pg.evaluate(() => document.activeElement.matches("[data-open-bag]")), "focus did not return to the bag button");
});

await check("Mobile menu: button says expanded, Escape closes it and returns focus", async (pg) => {
  await pg.goto(url + "our-why.html");
  await pg.click("[data-menu]");
  assert(await pg.getAttribute("[data-menu]", "aria-expanded") === "true", "aria-expanded not true");
  await pg.keyboard.press("Escape");
  assert(await pg.getAttribute("[data-menu]", "aria-expanded") === "false", "menu still open after Escape");
  assert(await pg.evaluate(() => document.activeElement.matches("[data-menu]")), "focus not back on the menu button");
}, { mobile: true });

await check("Home: the cover video and photo wall each have a working pause button", async (pg) => {
  await pg.goto(url + "index.html");
  await pg.click("[data-cover-toggle]");
  assert(await pg.getAttribute("[data-cover-toggle]", "aria-pressed") === "true", "cover button not pressed");
  await pg.waitForTimeout(400);
  assert(await pg.evaluate(() => document.querySelector("[data-cover-video]").paused), "video still playing");
  await pg.locator("[data-wall-toggle]").scrollIntoViewIfNeeded();
  await pg.click("[data-wall-toggle]");
  assert(await pg.evaluate(() => getComputedStyle(document.querySelector(".wall__row")).animationPlayState === "paused"), "photo wall still moving");
});

await check("Reduced motion: video starts paused and the photo wall does not move", async (pg) => {
  await pg.goto(url + "index.html");
  await pg.waitForTimeout(400);
  assert(await pg.evaluate(() => document.querySelector("[data-cover-video]").paused), "video playing under reduced motion");
  assert(await pg.evaluate(() => getComputedStyle(document.querySelector(".wall__row")).animationName === "none"), "photo wall animating under reduced motion");
}, { reducedMotion: "reduce" });

await check("Waitlist: a bad email is announced and focused; a good one saves and shows a share link", async (pg) => {
  await pg.goto(url + "index.html");
  await pg.fill("#wait-email", "not-an-email");
  await pg.click("#waitlist button[type=submit]");
  assert(await pg.getAttribute("#wait-email", "aria-invalid") === "true", "bad email not marked invalid");
  assert(await pg.evaluate(() => document.activeElement.id === "wait-email"), "focus not on the email field");
  await pg.fill("#wait-email", "test@example.com");
  await pg.click("#waitlist button[type=submit]");
  await pg.waitForSelector(".share__link", { timeout: 5000 });
  assert(/You're in/.test(await pg.textContent("#wait-msg")), "no success message");
});

await check("Checkout: empty submit lists the errors and focuses them; a full form reserves the order", async (pg, ctx) => {
  await ctx.addInitScript(() => localStorage.setItem("mae.bag", JSON.stringify([{ id: "athlete-short", size: "M", qty: 1 }])));
  await pg.goto(url + "checkout.html");
  await pg.click("#place-btn");
  assert(await pg.evaluate(() => document.activeElement.closest("#error-summary") !== null), "error summary not focused");
  for (const [id, v] of [["f-name", "Test Shopper"], ["f-email", "test@example.com"], ["f-address", "1 Main St"], ["f-city", "Austin"], ["f-zip", "78701"]]) await pg.fill("#" + id, v);
  await pg.click("#place-btn");
  await pg.waitForSelector("#confirm-title", { timeout: 5000 });
  assert(await pg.evaluate(() => document.activeElement.id === "confirm-title"), "confirmation heading not focused");
  assert(/^Order MAE-01-[A-Z0-9]{8}$/.test((await pg.textContent(".receipt__head span")).trim()), "order number is not the long random form");
});

await check("A tampered bag in this browser's storage is ignored, not rendered", async (pg, ctx) => {
  await ctx.addInitScript(() => localStorage.setItem("mae.bag", JSON.stringify([
    { id: "athlete-short", size: "M", qty: "<img src=x onerror=window.__pwned=1>" },
    { id: "__proto__", size: "M", qty: 1 },
    { id: "athlete-tee", size: "<b>XXL</b>", qty: 1 },
    { id: "hybrid-top", size: "S", qty: 2 },
  ])));
  await pg.goto(url + "checkout.html");
  await pg.waitForTimeout(300);
  assert(!(await pg.evaluate(() => window.__pwned)), "injected markup ran");
  assert(await pg.evaluate(() => document.querySelectorAll("#summary-lines .line").length) === 1, "bad bag lines were kept");
});

await check("Inside another website's frame, the page hides itself (clickjacking guard)", async (pg, ctx) => {
  // Two made-up addresses: the site at mae.test, and an outside page at evil.test that frames it.
  await ctx.route(/^https?:\/\/mae\.test\//, async (r) => r.fulfill({ response: await ctx.request.fetch(r.request().url().replace(/^https?:\/\/mae\.test\//, url)) }));
  await ctx.route(/^https?:\/\/evil\.test\//, (r) => r.fulfill({ contentType: "text/html", body: '<iframe src="http://mae.test/checkout.html" width="800" height="600"></iframe>' }));
  await pg.goto("http://evil.test/");
  const frame = await (await pg.waitForSelector("iframe")).contentFrame();
  await frame.waitForLoadState("load");
  await pg.waitForTimeout(200);
  assert(await frame.evaluate(() => location.host === "mae.test"), "test frame did not load");
  assert(await frame.evaluate(() => getComputedStyle(document.documentElement).display === "none"), "framed page still visible");
});

await browser.close(); close();
console.log(failed ? `\n${failed} check(s) failed.` : "\nAll behavior checks passed.");
process.exit(failed ? 1 : 0);
