// Static checks on the HTML and JS files, no browser needed. Run from the repo root:  node tests/static.mjs
// Catches the security and accessibility basics that are easy to lose in a quick edit.
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, resolve, dirname } from "node:path";

const ROOT = resolve(process.argv[2] || ".");
const problems = [];
const bad = (file, msg) => problems.push(`${file}: ${msg}`);

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  if (/^(\.git|node_modules|tests)$/.test(f)) return [];
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const files = walk(ROOT);
const rel = (p) => p.slice(ROOT.length + 1);
const pages = files.filter((f) => f.endsWith(".html"));
const scripts = files.filter((f) => /\.(m?js)$/.test(f) && !f.endsWith("sw.js"));

// Pages that may skip the security policy: the offline pitch deck runs its own inline script.
const NO_CSP_OK = new Set(["present.html"]);

for (const f of pages) {
  const name = rel(f), html = readFileSync(f, "utf8");
  const isPage = /<html[\s>]/i.test(html);
  if (isPage) {
    if (!/<html[^>]*\blang="[a-z-]+"/i.test(html)) bad(name, 'the <html> tag needs lang="en"');
    if (!/<title>[^<]+<\/title>/i.test(html)) bad(name, "missing a <title>");
    if (!/name="viewport"[^>]*width=device-width/i.test(html)) bad(name, "missing the mobile viewport tag");
    if (/name="viewport"[^>]*(user-scalable=no|maximum-scale=1(\.0)?\b)/i.test(html)) bad(name, "the viewport tag blocks pinch zoom");
    if (!NO_CSP_OK.has(name)) {
      const csp = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i);
      if (!csp) bad(name, "missing the Content-Security-Policy meta tag (copy it from index.html)");
      else {
        if (/script-src[^;]*'unsafe-(inline|eval)'/.test(csp[1])) bad(name, "the security policy allows inline or eval'd scripts");
        if (!/object-src 'none'/.test(csp[1])) bad(name, "the security policy should say object-src 'none'");
      }
      if (!/name="referrer"/i.test(html)) bad(name, "missing the referrer meta tag");
      // Inline scripts (other than JSON-LD data) and onclick-style handlers are blocked by the policy.
      for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi))
        if (!/\bsrc=/.test(m[1]) && !/type="application\/ld\+json"/.test(m[1]) && m[2].trim()) bad(name, "inline <script> found; move it into a .js file");
      // Look for handlers only outside <script> blocks (repeat until none are left, so nested leftovers can't hide one).
      let outside = html, prev;
      do { prev = outside; outside = outside.replace(/<script\b[\s\S]*?<\/script\b[^>]*>/gi, ""); } while (outside !== prev);
      if (/\son[a-z]+\s*=/i.test(outside)) bad(name, 'inline event handler (like onclick="") found; use addEventListener in a .js file');
    }
  }
  // Images need alt text (alt="" is fine for decoration).
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) if (!/\balt=/.test(m[0])) bad(name, `image without alt: ${m[0].slice(0, 80)}`);
  // Links that open a new tab must not hand the new page a handle back to ours.
  for (const m of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi)) if (!/rel="[^"]*noopener/.test(m[0])) bad(name, `target="_blank" link needs rel="noopener": ${m[0].slice(0, 80)}`);
  // Plain http:// links and assets leak visitors onto unencrypted connections.
  for (const m of html.matchAll(/\b(?:src|href|action)="(http:\/\/[^"]+)"/gi)) bad(name, `insecure http:// address: ${m[1]}`);
  // Every local link and asset must exist.
  for (const m of html.matchAll(/\b(?:src|href)="([^"#?:]+)(?:[?#][^"]*)?"/gi)) {
    const target = m[1];
    if (!target || target.startsWith("//") || target.startsWith("mailto")) continue;
    if (!existsSync(join(dirname(f), target))) bad(name, `broken link or missing file: ${target}`);
  }
  // Form fields need a label.
  for (const m of html.matchAll(/<input\b[^>]*>/gi)) {
    const tag = m[0];
    if (/type="(hidden|submit|button|radio|checkbox)"/.test(tag) || /aria-hidden="true"/.test(tag) || /tabindex="-1"/.test(tag)) continue;
    const id = (tag.match(/\bid="([^"]+)"/) || [])[1];
    if (!/aria-label(ledby)?=/.test(tag) && !(id && new RegExp(`<label[^>]*for="${id}"`).test(html))) bad(name, `input without a label: ${tag.slice(0, 80)}`);
  }
}

for (const f of scripts) {
  const name = rel(f), js = readFileSync(f, "utf8");
  if (/\beval\s*\(|new Function\s*\(/.test(js)) bad(name, "uses eval or new Function");
  if (/document\.write\s*\(/.test(js)) bad(name, "uses document.write");
  if (/(sk_live_|rk_live_|shpat_|shpss_|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{30,})/.test(js)) bad(name, "looks like a secret key or token; never put private keys in site files");
  if (/Math\.random\(\)/.test(js) && /order|token|code/i.test(js.match(/.{0,80}Math\.random\(\).{0,40}/)[0])) bad(name, "Math.random() used for an order number or code; use crypto.getRandomValues");
}

if (problems.length) { console.log(problems.map((p) => "✗ " + p).join("\n") + `\n\n${problems.length} problem(s) found.`); process.exit(1); }
console.log(`✓ ${pages.length} HTML files and ${scripts.length} scripts passed the static checks.`);
