// Visit counting is added to the hosted copy at deploy time, and to nothing else.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");
const tool = () => import("../../tools/add-analytics.mjs");
const html = fs.readFileSync(path.join(root, "app", "index.html"), "utf8");
const TOKEN = "a".repeat(32);   // made up: 32 hex characters

function policy(page) {
  const m = page.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  return Object.fromEntries(m[1].split(";").map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map(([k, ...v]) => [k, v]));
}

test("the committed app loads no analytics, so the npm package and local runs send nothing", () => {
  assert.ok(!/cloudflareinsights|data-cf-beacon/.test(html));
  for (const f of fs.readdirSync(path.join(root, "app", "js"))) {
    assert.ok(!/cloudflareinsights/.test(fs.readFileSync(path.join(root, "app", "js", f), "utf8")), f);
  }
});

test("addAnalytics loads the script, counts page loads only, and allows only its two hosts", async () => {
  const { addAnalytics, BEACON, REPORT } = await tool();
  const out = addAnalytics(html, TOKEN);
  assert.ok(out.includes(`<script defer src="${BEACON}" data-cf-beacon='{"token":"${TOKEN}","spa":false}'></script>\n</head>`));
  const before = policy(html), after = policy(out);
  assert.deepEqual(after["script-src"], [...before["script-src"], BEACON]);
  assert.deepEqual(after["connect-src"], [...before["connect-src"], REPORT]);
  for (const k of Object.keys(before)) if (k !== "script-src" && k !== "connect-src") assert.deepEqual(after[k], before[k], k);
  assert.ok(out.indexOf("Content-Security-Policy") < out.indexOf(BEACON), "the policy still comes first");
});

test("addAnalytics refuses a bad token and a page that already has the script", async () => {
  const { addAnalytics } = await tool();
  for (const bad of [undefined, "", "xyz", TOKEN + "0", TOKEN.toUpperCase(), `${TOKEN.slice(0, 31)}'`]) {
    assert.throws(() => addAnalytics(html, bad), /32 hex/, String(bad));
  }
  assert.throws(() => addAnalytics(addAnalytics(html, TOKEN), TOKEN), /already/);
});

test("the hosted-copy workflow adds it only when the repository variable is set", () => {
  const wf = fs.readFileSync(path.join(root, ".github", "workflows", "pages.yml"), "utf8");
  assert.match(wf, /if: vars\.CF_WEB_ANALYTICS_TOKEN != ''\s+run: node tools\/add-analytics\.mjs "\$\{\{ vars\.CF_WEB_ANALYTICS_TOKEN \}\}"/);
  assert.ok(wf.indexOf("add-analytics") < wf.indexOf("upload-pages-artifact"), "added before the upload");
  const rel = fs.readFileSync(path.join(root, ".github", "workflows", "release.yml"), "utf8");
  assert.ok(!rel.includes("add-analytics"), "the npm release never gets it");
});

test("addAnalytics tells visitors, on the start screen and in the help dialog", async () => {
  const { addAnalytics, NOTICE, ABOUT } = await tool();
  const out = addAnalytics(html, TOKEN);
  assert.equal(out.split(NOTICE).length - 1, 2);
  assert.match(out, /id="startver"><\/p><p class="hint visits" id="visits">/);
  assert.match(out, /id="applinks"><\/p>\s*<p class="help appver visits" id="helpvisits">/);
  assert.ok(NOTICE.includes(`<a href="${ABOUT}" target="_blank" rel="noopener noreferrer">`));
  assert.match(NOTICE, /no cookies/);
  assert.ok(!html.includes(NOTICE), "the committed page does not claim to count visits");
});
