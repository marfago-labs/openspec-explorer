// Installable app: manifest, icons, service worker file list, and one version everywhere.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const app = path.join(__dirname, "..", "..", "app");
const read = (f) => fs.readFileSync(path.join(app, f), "utf8");
const pkg = require("../../package.json");

function appFiles(dir = app, prefix = "") {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? appFiles(path.join(dir, d.name), `${prefix}${d.name}/`) : [`${prefix}${d.name}`]);
}

test("app/js/version.js holds the package.json version", () => {
  const m = read("js/version.js").match(/const APP_VERSION = "([^"]+)";/);
  assert.ok(m, "APP_VERSION line");
  assert.equal(m[1], pkg.version, "run `node tools/sync-version.mjs` (npm version does it for you)");
});

test("the manifest is valid JSON, linked from the page, and its icons exist", () => {
  const m = JSON.parse(read("manifest.webmanifest"));
  assert.ok(m.name && m.start_url && m.display === "standalone");
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes("192x192") && sizes.includes("512x512"), "Chrome needs a 192 and a 512 icon to offer Install");
  for (const i of m.icons) assert.ok(fs.existsSync(path.join(app, i.src)), i.src);
  assert.match(read("index.html"), /<link rel="manifest" href="manifest.webmanifest">/);
});

test("the service worker lists every app file, and only files that exist", () => {
  const src = read("sw.js");
  const listed = JSON.parse(src.match(/const FILES = (\[[\s\S]*?\]);/)[1].replace(/,\s*\]/, "]"));
  const onDisk = appFiles().filter((f) => f !== "sw.js" && !f.endsWith(".bak"));
  for (const f of listed.filter((f) => f !== "./")) assert.ok(onDisk.includes(f), `listed but missing: ${f}`);
  for (const f of onDisk) assert.ok(listed.includes(f), `in app/ but not in sw.js FILES: ${f}`);
});

test("the worker asks the server again for each file, so a cached stylesheet is never older than the script beside it", () => {
  const sw = fs.readFileSync(path.join(__dirname, "..", "..", "app", "sw.js"), "utf8");
  assert.match(sw, /const ask = req\.mode === "navigate" \? req : new Request\(req, \{ cache: "no-cache" \}\);/);
  assert.match(sw, /fetch\(ask\)/);
  assert.match(sw, /c\.put\(req, copy\)/, "the offline copy is still kept under the page's own request");
});
