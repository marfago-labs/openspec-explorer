// The page's content security policy: only the site's own scripts run, nothing inline, nothing from other hosts.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "..", "app", "index.html"), "utf8");

// the policy as { directive: [sources] }
function policy() {
  const m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  assert.ok(m, "index.html must carry a Content-Security-Policy meta tag");
  return Object.fromEntries(m[1].split(";").map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([k, ...v]) => [k, v]));
}

test("the policy comes before any script or stylesheet, so it covers all of them", () => {
  const at = html.indexOf("Content-Security-Policy");
  for (const tag of ["<script", "<link rel=\"stylesheet\""]) assert.ok(html.indexOf(tag) > at, `${tag} appears before the policy`);
});

test("scripts: only the site's own files; no inline code, no eval, no other host", () => {
  const p = policy();
  assert.deepEqual(p["script-src"], ["'self'"]);
  assert.deepEqual(p["default-src"], ["'self'"]);
  for (const [k, v] of Object.entries(p)) {
    for (const bad of ["'unsafe-eval'", "*", "http:", "https:", "data:", "blob:"]) assert.ok(!v.includes(bad), `${k} allows ${bad}`);
    if (k !== "style-src") assert.ok(!v.includes("'unsafe-inline'"), `${k} allows 'unsafe-inline'`);
  }
});

test("no plugins, no <base> rewrite, no form posting, and requests stay on this site", () => {
  const p = policy();
  assert.deepEqual(p["object-src"], ["'none'"]);
  assert.deepEqual(p["base-uri"], ["'none'"]);
  assert.deepEqual(p["form-action"], ["'none'"]);
  assert.deepEqual(p["connect-src"], ["'self'"]);
  assert.deepEqual(p["worker-src"], ["'self'"], "the service worker is this site's sw.js");
});

test("the page has no inline script and no inline event handler, which the policy would block", () => {
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    assert.match(m[1], /\bsrc="js\/[\w.-]+\.js"/, "every script loads a file from js/");
    assert.equal(m[2].trim(), "", "a script tag with src must be empty");
  }
  assert.ok(!/\son[a-z]+\s*=/i.test(html), "inline on...= handlers are blocked by the policy");
});
