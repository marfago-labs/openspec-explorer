// The demo of the hosted copy: the folder held in memory, the packing of demo/, and the tour.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { memFolder } = require("../../app/js/memfs.js");
const SC = require("../../app/js/scan.js");
const P = require("../../app/js/parse.js");
const S = require("../../app/js/sources.js");
const L = require("../../app/js/logic.js");
const { STEPS, place } = require("../../app/js/tour.js");

const root = path.join(__dirname, "..", "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const tool = () => import("../../tools/add-demo.mjs");
const names = async (dir) => { const out = []; for await (const [n, h] of dir.entries()) out.push(`${n}:${h.kind}`); return out; };

// ---------- DM-02 the folder in memory ----------

test("DM-02 a memory folder lists its files and folders once each, sorted", async () => {
  const d = memFolder({ "b.md": { text: "b" }, "a/x.md": { text: "x" }, "a/y/z.md": { text: "z" } }, "top");
  assert.equal(d.name, "top"); assert.equal(d.kind, "directory");
  assert.deepEqual(await names(d), ["a:directory", "b.md:file"]);
  assert.deepEqual(await names(await d.getDirectoryHandle("a")), ["x.md:file", "y:directory"]);
});

test("DM-02 a missing folder or file is NotFoundError, and a file is not a folder", async () => {
  const d = memFolder({ "a/x.md": { text: "x" } }, "top");
  await assert.rejects(d.getDirectoryHandle("b"), { name: "NotFoundError" });
  await assert.rejects(d.getFileHandle("a"), { name: "NotFoundError" });
  await assert.rejects((await d.getDirectoryHandle("a")).getDirectoryHandle("x.md"), { name: "NotFoundError" });
});

test("DM-02 a file's date comes from its age in days", async () => {
  const now = Date.UTC(2026, 11, 26);
  const d = memFolder({ "a.md": { text: "héllo", age: 2 } }, "top", now);
  const f = await (await d.getFileHandle("a.md")).getFile();
  assert.equal(f.lastModified, now - 2 * 864e5);
  assert.equal(await f.text(), "héllo");
  assert.equal(f.size, 6);   // bytes, not characters
});

test("DM-02 DM-03 a write changes the file in memory, and its date is now", async () => {
  const files = { "a.md": { text: "old", age: 9 } };
  const h = await memFolder(files, "top").getFileHandle("a.md");
  const w = await h.createWritable(); await w.write("new"); await w.close();
  assert.equal(files["a.md"].text, "new");
  const f = await h.getFile();
  assert.equal(await f.text(), "new");
  assert.ok(Date.now() - f.lastModified < 5000);
});

test("DM-02 the folder says permission is granted, as a folder already allowed does", async () => {
  const d = memFolder({}, "top");
  assert.equal(await d.queryPermission({ mode: "readwrite" }), "granted");
  assert.equal(await d.requestPermission({ mode: "readwrite" }), "granted");
});

// ---------- DM-01 packing demo/ for the hosted copy ----------

test("DM-01 dot-git becomes .git, and no file of the demo is named dot-git", async () => {
  const { packDemo } = await tool();
  const d = packDemo(path.join(root, "demo"));
  const paths = Object.keys(d.files);
  assert.ok(paths.includes("shortlink/.git/HEAD"));
  assert.ok(paths.includes("shortlink-analytics/.git"));
  assert.ok(!paths.some((p) => p.split("/").includes("dot-git")));
  assert.ok(!paths.includes("demo-config.json"));
});

test("DM-01 the worktree gets the main checkout's openspec files, but not the excepted change, and its own files win", async () => {
  const { packDemo } = await tool();
  const f = packDemo(path.join(root, "demo")).files;
  const W = "shortlink-analytics/openspec/";
  assert.equal(f[W + "specs/links/spec.md"].text, f["shortlink/openspec/specs/links/spec.md"].text);
  assert.ok(!Object.keys(f).some((p) => p.startsWith(W + "changes/add-qr-codes/")));
  assert.ok(f["shortlink/openspec/changes/add-qr-codes/proposal.md"]);
  assert.match(f[W + "changes/add-analytics/tasks.md"].text, /\[x\] 2\.1/);
  assert.match(f["shortlink/openspec/changes/add-analytics/tasks.md"].text, /\[ \] 2\.1/);
});

test("DM-01 a file's age is that of the longest matching prefix", async () => {
  const { ageOf } = await tool();
  const ages = { "": 9, "a/": 5, "a/b/": 1 };
  assert.equal(ageOf(ages, "a/b/c.md"), 1);
  assert.equal(ageOf(ages, "a/c.md"), 5);
  assert.equal(ageOf(ages, "x.md"), 9);
  assert.equal(ageOf({}, "x.md"), 1);
});

test("DM-01 every text has LF line ends, so the counts are the same on every machine", async () => {
  const { packDemo } = await tool();
  for (const [p, f] of Object.entries(packDemo(path.join(root, "demo")).files)) assert.ok(!f.text.includes("\r"), p);
});

test("DM-01 the meta tag goes after theme-color once, and only into a page that has neither", async () => {
  const { addDemo, META } = await tool();
  const html = read("app/index.html");
  const out = addDemo(html);
  assert.equal(out.split(META).length, 2);
  assert.ok(out.indexOf(META) > out.indexOf('name="theme-color"'));
  assert.throws(() => addDemo(out), /already/);
  assert.throws(() => addDemo("<html></html>"), /theme-color/);
});

test("DM-01 only the hosted copy offers the demo: the committed page, the npm package and git hold none of it", () => {
  assert.ok(!read("app/index.html").includes('name="openspec-demo"'));
  assert.ok(!fs.existsSync(path.join(root, "app", "demo.json")) || read(".gitignore").includes("app/demo.json"));
  assert.ok(JSON.parse(read("package.json")).files.includes("!app/demo.json"));
  assert.ok(!JSON.parse(read("package.json")).files.some((f) => f.startsWith("demo")));
  assert.match(read(".gitignore"), /^app\/demo\.json$/m);
  const wf = read(".github/workflows/pages.yml");
  assert.ok(wf.includes("node tools/add-demo.mjs"));
  assert.ok(wf.indexOf("add-demo.mjs") < wf.indexOf("upload-pages-artifact"));
});

test("DM-01 the demo is made up: no local path, address or name of a real person", async () => {
  const { packDemo } = await tool();
  const all = JSON.stringify(packDemo(path.join(root, "demo")));
  assert.ok(!/(^|[\s"'(])[A-Z]:[\\/]|\/Users\/|\bC:\\/i.test(all), "a local path");
  const mails = all.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || [];
  assert.deepEqual(mails.filter((m) => !/@example\.(org|com)$/i.test(m)), [], "an address outside example.org");
});

// ---------- DM-02 what the demo project holds, as the viewer reads it ----------

async function openDemo() {
  const { packDemo } = await tool();
  const d = packDemo(path.join(root, "demo"));
  return { d, dir: memFolder(d.files, d.root) };
}
async function filesOf(dir) {
  const m = new Map();
  const walk = async (h, pre) => { for await (const [n, x] of h.entries()) { if (x.kind === "directory") await walk(x, pre + n + "/"); else if (/\.(md|ya?ml)$/.test(n)) m.set(pre + n, { text: await (await x.getFile()).text() }); } };
  await walk(dir, "");
  return m;
}

test("DM-02 the main checkout fills every view: specs, active and archived changes, ADRs cited and missing", async () => {
  const { d, dir } = await openDemo();
  P.configure({ ids: d.settings.ids });
  const os = await (await dir.getDirectoryHandle("shortlink")).getDirectoryHandle("openspec");
  const files = await filesOf(os);
  const idx = P.buildIndex(files);
  const ch = [...idx.changes.values()];
  assert.equal(idx.caps.size, 3);
  assert.deepEqual(ch.filter((c) => !c.archived).map((c) => c.name).sort(), ["add-analytics", "add-qr-codes", "expiring-links"]);
  assert.equal(ch.filter((c) => c.archived).length, 3);
  assert.ok(ch.find((c) => c.name === "add-qr-codes").tasks.total === 0);   // a change with no tasks yet
  assert.ok(idx.reqs.some((r) => r.scope === "current" && !r.ids.length));   // a requirement with no ID
  assert.ok(idx.other.length >= 1);                                          // a file of the Other section
  const cited = L.adrCited([...files].map(([p, f]) => [p, f.text]));
  const adrs = await names(await (await (await dir.getDirectoryHandle("shortlink")).getDirectoryHandle("docs")).getDirectoryHandle("adr"));
  const missing = L.adrMissing(cited, adrs.map((x) => x.split(":")[0]));
  assert.deepEqual(missing.map((c) => c.n), [3]);
  assert.ok(L.adrOn(d.settings.ids, "docs/adr"));
  P.configure();
});

test("DM-02 the code scan finds tests for some requirements and not others, and checks/ counts by the demo's setting", async () => {
  const { d, dir } = await openDemo();
  const repo = await dir.getDirectoryHandle("shortlink");
  const rules = SC.scanRules(d.settings.scanTests, []);
  assert.deepEqual(rules.errors, []);
  const res = await SC.scanTree(repo, { ids: ["LNK-01", "LNK-05", "API-02", "ACC-03"], rules });
  const tests = (id) => (res.byId.get(id) || []).filter((h) => h.kind === "test").map((h) => h.path);
  assert.ok(tests("LNK-01").includes("test/links.test.js"));
  assert.deepEqual(tests("LNK-05"), []);                       // the code mentions it, no test does
  assert.ok((res.byId.get("LNK-05") || []).some((h) => h.kind === "code"));
  assert.deepEqual(tests("API-02"), ["checks/smoke.js"]);      // only by the scan setting
  assert.deepEqual(res.byId.get("ACC-03") || [], []);
});

test("DM-02 two sources with git: main is the base, the worktree's branch is read through the picked folder", async () => {
  const { d, dir } = await openDemo();
  const wt = await (await (await dir.getDirectoryHandle("shortlink-analytics")).getFileHandle(".git")).getFile();
  const segs = S.segmentsWithin(S.parseGitdirFile(await wt.text()), d.root);
  assert.deepEqual(segs, ["shortlink", ".git", "worktrees", "shortlink-analytics"]);
  let g = dir; for (const s of segs) g = await g.getDirectoryHandle(s);
  assert.deepEqual(S.parseHead(await (await (await g.getFileHandle("HEAD")).getFile()).text()), { branch: "add-analytics" });
  const head = await (await (await (await (await dir.getDirectoryHandle("shortlink")).getDirectoryHandle(".git")).getFileHandle("HEAD")).getFile()).text();
  assert.deepEqual(S.parseHead(head), { branch: "main" });
});

// ---------- DM-04 the tour ----------

test("DM-04 the tour opens every view of the menu once, and starts and ends on the Overview", () => {
  const gos = STEPS.map((s) => s.go.split("?")[0]);
  for (const v of ["/", "/focus", "/dashboard", "/pipeline", "/timeline", "/compare", "/matrix", "/branches", "/reqs", "/adr"]) assert.ok(gos.includes(v), v);
  assert.ok(gos.some((g) => g.startsWith("/c/")) && gos.some((g) => g.startsWith("/f/")));
  assert.equal(STEPS[0].go, "/"); assert.equal(STEPS[STEPS.length - 1].go, "/");
});

test("DM-04 a step points at its own page's menu entry, or at nothing, or at Open folder", () => {
  for (const s of STEPS) {
    if (!s.mark) continue;
    if (s.mark === "#open") continue;
    assert.equal(s.mark, `#tree a[data-go="${s.go}"]`, s.title);
  }
});

test("DM-04 every step has a title and a short text a reader takes in at a glance", () => {
  for (const s of STEPS) { assert.ok(s.title && s.text, s.go); assert.ok(s.text.length <= 320, `${s.title}: ${s.text.length} characters`); }
});

test("DM-04 what the steps say is in the demo: the changes, IDs and ADRs they name exist", async () => {
  const { d } = await openDemo();
  const all = Object.values(d.files).map((f) => f.text).join("\n") + Object.keys(d.files).join("\n");
  for (const s of STEPS) for (const w of s.text.match(/\b(?:add-[a-z-]+|expiring-links|[A-Z]{2,3}-\d+|ADR \d{4})\b/g) || []) assert.ok(all.includes(w), `${s.title}: ${w}`);
});

test("DM-04 on a narrow screen the tour is a sheet at the foot", () => {
  assert.deepEqual(place({ left: 0, top: 0, width: 10, height: 10 }, { width: 300, height: 200 }, { width: 390, height: 800, top: 50 }, true), { sheet: true });
});

test("DM-04 with nothing to point at the box sits in the bottom right corner", () => {
  assert.deepEqual(place(null, { width: 360, height: 200 }, { width: 1280, height: 800, top: 50 }, false), { left: 904, top: 584 });
});

test("DM-04 beside a menu entry, centred on it, with the notch on the left", () => {
  const at = place({ left: 8, top: 300, width: 260, height: 32 }, { width: 360, height: 200 }, { width: 1280, height: 800, top: 50 }, false);
  assert.deepEqual(at, { left: 280, top: 216, arrow: "left" });
});

test("DM-04 never over the top bar, and never past the foot of the window", () => {
  const box = { width: 360, height: 200 }, view = { width: 1280, height: 800, top: 50 };
  assert.equal(place({ left: 8, top: 60, width: 260, height: 32 }, box, view, false).top, 58);
  assert.equal(place({ left: 8, top: 780, width: 260, height: 32 }, box, view, false).top, 584);
});

test("DM-04 a target in the top bar gets the box under it, with the notch on top", () => {
  assert.deepEqual(place({ left: 230, top: 8, width: 190, height: 34 }, { width: 360, height: 200 }, { width: 1280, height: 800, top: 50 }, false), { left: 230, top: 54, arrow: "up" });
});

test("DM-04 beside a target too far right, the box stays in the window and has no notch", () => {
  const at = place({ left: 1100, top: 300, width: 160, height: 32 }, { width: 360, height: 200 }, { width: 1280, height: 800, top: 50 }, false);
  assert.equal(at.left, 904); assert.equal(at.arrow, "");
});

// ---------- DM-03 the demo leaves the user's own things alone ----------

test("DM-03 the demo is not remembered as the last folder, and saves neither settings nor scans", () => {
  const app = read("app/js/app.js");
  assert.match(app, /if \(!demo\) idb\.set\(dir\)/);
  assert.match(app, /if \(!demo\) idb\.set\(SC\.packScan\(sc\)/);
  assert.match(app, /if \(!demo\) localStorage\.setItem\(SETTINGS_KEY/);
  assert.match(app, /scans = demo \? scans : await savedScans/);
});

test("DM-01 the page loads the memory folder and the tour before app.js, and caches them offline", () => {
  const html = read("app/index.html"), sw = read("app/sw.js");
  for (const f of ["js/memfs.js", "js/tour.js"]) { assert.ok(html.indexOf(f) < html.indexOf("js/app.js"), f); assert.ok(sw.includes(`"${f}"`), f); }
});
