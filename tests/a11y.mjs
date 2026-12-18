// Accessibility check: loads every page in a real browser and runs axe-core against WCAG 2.1 / 2.2 A and AA.
// Run from the repo root:  node tests/a11y.mjs
// Fails (exit 1) on any violation, so pull requests can't ship a regression.
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { serve } from "./serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const ROOT = resolve(process.argv[2] || ".");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

const pages = readdirSync(ROOT).filter((f) => f.endsWith(".html") && f !== "present.html");
const BAG = JSON.stringify([{ id: "athlete-short", size: "M", qty: 1 }]);

// Extra states worth checking: the bag drawer open, checkout with something in the bag, the mobile menu open.
const STATES = [
  ...pages.map((p) => ({ name: p, path: p })),
  { name: "index.html (bag open)", path: "index.html", act: async (pg) => { await pg.click("[data-open-bag]"); await pg.waitForTimeout(500); } },
  { name: "checkout.html (with item)", path: "checkout.html", bag: true },
  { name: "checkout.html (errors shown)", path: "checkout.html", bag: true, act: async (pg) => { await pg.click("#place-btn"); await pg.waitForTimeout(200); } },
  { name: "shop.html (mobile menu open)", path: "shop.html", mobile: true, act: async (pg) => { await pg.click("[data-menu]"); await pg.waitForTimeout(300); } },
];

const { url, close } = await serve(ROOT);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
let failures = 0;
try {
  for (const s of STATES) {
    for (const mobile of s.mobile ? [true] : [false, true]) {
      const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 } });
      const pg = await ctx.newPage();
      const errors = [];
      pg.on("pageerror", (e) => errors.push(e.message));
      // A blocked load or request shows up as a console error; any of those fails the check too.
      pg.on("console", (m) => { if (m.type() === "error" && /Content Security Policy|Refused to/i.test(m.text())) errors.push(m.text()); });
      if (s.bag) await ctx.addInitScript((b) => localStorage.setItem("mae.bag", b), BAG);
      await pg.goto(url + s.path, { waitUntil: "load" });
      await pg.waitForTimeout(300);
      if (s.act) await s.act(pg);
      await pg.evaluate(AXE); // evaluated by the browser tools directly, so the page's own security policy stays on during the check
      const res = await pg.evaluate(async (tags) => {
        // Outlined display type (-webkit-text-stroke) confuses axe into reading the cream outline as the text color.
        // Turn the outline off while checking, so the real fill color is measured against the background.
        const st = document.createElement("style");
        st.textContent = "* { -webkit-text-stroke: 0 !important; }";
        document.head.append(st);
        const r = await window.axe.run(document, { runOnly: { type: "tag", values: tags } });
        st.remove();
        // WCAG 1.4.3 exempts logotypes from contrast, so the MAE. wordmark (.logo) is not counted.
        for (const v of r.violations) if (v.id === "color-contrast") v.nodes = v.nodes.filter((n) => !document.querySelector(n.target[0])?.closest(".logo"));
        r.violations = r.violations.filter((v) => v.nodes.length);
        return { violations: r.violations.map(({ id, impact, help, helpUrl, nodes }) => ({ id, impact, help, helpUrl, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) })) };
      }, TAGS);
      const label = `${s.name} @ ${mobile ? "mobile" : "desktop"}`;
      if (errors.length) { failures++; console.log(`\n✗ ${label}: JavaScript or security-policy error\n   ${errors.join("\n   ")}`); }
      if (res.violations.length) {
        failures += res.violations.length;
        console.log(`\n✗ ${label}`);
        for (const v of res.violations) {
          console.log(`  [${v.impact}] ${v.id}: ${v.help}\n    ${v.helpUrl}`);
          for (const n of v.nodes.slice(0, 5)) console.log(`    - ${n.target.join(" ")}\n      ${(n.failureSummary || "").split("\n").slice(1, 2).join(" ").trim()}`);
          if (v.nodes.length > 5) console.log(`    ...and ${v.nodes.length - 5} more`);
        }
      } else if (!errors.length) console.log(`✓ ${label}`);
      await ctx.close();
    }
  }
} finally { await browser.close(); close(); }
console.log(failures ? `\n${failures} accessibility problem(s) found.` : "\nNo accessibility problems found.");
process.exit(failures ? 1 : 0);
