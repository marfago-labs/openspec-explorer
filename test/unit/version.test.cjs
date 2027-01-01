// The version the page shows, and whether it says that a copy is not a release.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const L = require("../../app/js/logic.js");

const root = path.join(__dirname, "..", "..");
const stamp = () => import(require("node:url").pathToFileURL(path.join(root, "tools", "stamp-build.mjs")).href);

test("versionInfo: a copy run from local files says so", () => {
  const v = L.versionInfo("0.2.0", null);
  assert.deepEqual([v.release, v.kind, v.label], [false, "local", "0.2.0 (local files)"]);
  assert.match(v.detail, /run from local files.*changes made after that release/);
});
test("versionInfo: a build exactly at the tag of its own version is a release", () => {
  const v = L.versionInfo("0.2.0", { tag: "v0.2.0", ahead: 0, commit: "abc1234", date: "2026-12-23" });
  assert.deepEqual([v.release, v.kind, v.label], [true, "release", "0.2.0"]);
  assert.equal(v.detail, "Release 0.2.0, built on 2026-12-23 from commit abc1234.");
});
test("versionInfo: commits after a tag are not a release, and say how far and from which commit", () => {
  const v = L.versionInfo("0.2.0", { tag: "v0.2.0", ahead: 3, commit: "abc1234", date: "2026-12-23" });
  assert.deepEqual([v.release, v.kind, v.label], [false, "preview", "0.2.0+3 (abc1234)"]);
  assert.equal(v.detail, "Not a release: 3 commits after 0.2.0, built on 2026-12-23 from commit abc1234.");
  assert.match(L.versionInfo("0.2.0", { tag: "v0.2.0", ahead: 1, commit: "abc1234" }).detail, /1 commit after 0\.2\.0,/);
});
test("versionInfo: uncommitted changes, a tag that is not the page's version, or no tag at all are not a release", () => {
  const dirty = L.versionInfo("0.2.0", { tag: "v0.2.0", ahead: 0, commit: "abc1234", date: "2026-12-23", dirty: true });
  assert.equal(dirty.release, false);
  assert.match(dirty.detail, /changes that were not committed/);
  const other = L.versionInfo("0.2.0", { tag: "v0.3.0", ahead: 0, commit: "abc1234" });
  assert.equal(other.release, false);
  assert.match(other.detail, /tag v0\.3\.0, but the page says 0\.2\.0/);
  const none = L.versionInfo("0.2.0", { tag: null, ahead: null, commit: "abc1234", date: "2026-12-23" });
  assert.deepEqual([none.release, none.label], [false, "0.2.0 (abc1234)"]);
  assert.equal(none.detail, "Not a release: built on 2026-12-23 from commit abc1234.");
  assert.equal(L.versionInfo("", { tag: null, ahead: null }).label, "? (unknown)");
});

test("parseDescribe: tag, commits since, short commit; anything else is not understood", async () => {
  const { parseDescribe, buildLine } = await stamp();
  assert.deepEqual(parseDescribe("v0.2.0-3-gabc1234def\n"), { tag: "v0.2.0", ahead: 3, commit: "abc1234" });
  assert.deepEqual(parseDescribe("v1.0.0-rc.1-0-g1234567"), { tag: "v1.0.0-rc.1", ahead: 0, commit: "1234567" });
  for (const bad of ["", "abc1234", "v0.2.0", "release-1-gabc1234", "v0.2.0-x-gabc1234"]) assert.equal(parseDescribe(bad), null, bad);
  assert.equal(buildLine({ tag: "v0.2.0", ahead: 0 }), 'const APP_BUILD = {"tag":"v0.2.0","ahead":0};\n');
});
test("app/js/build.js is committed unstamped: only the workflows stamp it", () => {
  const t = fs.readFileSync(path.join(root, "app", "js", "build.js"), "utf8");
  assert.match(t, /^const APP_BUILD = null;$/m, "a stamped build.js must not be committed");
});
test("the page and the service worker load build.js after version.js", () => {
  const html = fs.readFileSync(path.join(root, "app", "index.html"), "utf8");
  assert.ok(html.indexOf('src="js/version.js"') < html.indexOf('src="js/build.js"') && html.indexOf('src="js/build.js"') < html.indexOf('src="js/app.js"'));
  assert.match(fs.readFileSync(path.join(root, "app", "sw.js"), "utf8"), /importScripts\("js\/version\.js", "js\/build\.js"\)/);
});
test("the hosted copy and the release stamp the build after a full checkout, before they publish", () => {
  for (const [f, before] of [["pages.yml", "actions/upload-pages-artifact"], ["release.yml", "npm stage publish"]]) {
    const y = fs.readFileSync(path.join(root, ".github", "workflows", f), "utf8").replace(/\r\n/g, "\n");
    const job = f === "pages.yml" ? y.slice(y.indexOf("  deploy:")) : y;
    assert.match(job, /actions\/checkout@v\d+\n\s+with:\n\s+fetch-depth: 0/, `${f}: the tags are needed`);
    const at = job.indexOf("node tools/stamp-build.mjs");
    assert.ok(at > 0 && at < job.indexOf(before), `${f}: stamp before ${before}`);
  }
});

// The real script in a throw-away repository: release, commits after it, uncommitted changes, no tag
test("stamp-build.mjs writes what git says about the commit", { skip: !hasGit() }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stamp-"));
  try {
    fs.mkdirSync(path.join(dir, "tools")); fs.mkdirSync(path.join(dir, "app", "js"), { recursive: true });
    fs.copyFileSync(path.join(root, "tools", "stamp-build.mjs"), path.join(dir, "tools", "stamp-build.mjs"));
    fs.copyFileSync(path.join(root, "app", "js", "build.js"), path.join(dir, "app", "js", "build.js"));
    const git = (...a) => execFileSync("git", a, { cwd: dir, stdio: "pipe", encoding: "utf8" });
    git("init", "-q"); git("config", "user.email", "t@example.com"); git("config", "user.name", "t"); git("config", "core.autocrlf", "false");
    git("add", "."); git("commit", "-qm", "one");
    const run = () => {
      execFileSync(process.execPath, [path.join(dir, "tools", "stamp-build.mjs")], { cwd: dir, stdio: "pipe" });
      const line = fs.readFileSync(path.join(dir, "app", "js", "build.js"), "utf8").match(/^const APP_BUILD = (.*);$/m)[1];
      git("checkout", "--", "app/js/build.js");
      return JSON.parse(line);
    };
    const head = () => git("rev-parse", "--short=7", "HEAD").trim();
    let b = run();
    assert.deepEqual([b.tag, b.ahead, b.commit], [null, null, head()], "no tag yet");
    git("tag", "v0.2.0");
    b = run();
    assert.deepEqual([b.tag, b.ahead, b.commit, b.dirty], ["v0.2.0", 0, head(), undefined]);
    assert.match(b.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(L.versionInfo("0.2.0", b).release, true);
    fs.writeFileSync(path.join(dir, "tools", "x.txt"), "x"); git("add", "."); git("commit", "-qm", "two");
    b = run();
    assert.deepEqual([b.tag, b.ahead, b.commit], ["v0.2.0", 1, head()]);
    assert.equal(L.versionInfo("0.2.0", b).release, false);
    fs.writeFileSync(path.join(dir, "tools", "x.txt"), "changed");
    b = run();
    assert.equal(b.dirty, true, "uncommitted changes are named");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
function hasGit() { try { execFileSync("git", ["--version"], { stdio: "ignore" }); return true; } catch { return false; } }

test("projectLinks: source, README, changelog of this very copy, issues", () => {
  const pkg = require("../../package.json");
  assert.equal(L.REPO + "#readme", pkg.homepage, "REPO follows package.json");
  assert.equal(L.REPO + "/issues", pkg.bugs);
  const by = (v, b) => Object.fromEntries(L.projectLinks(v, b).map((l) => [l.id, l.url]));
  const rel = by("0.2.0", { tag: "v0.2.0", ahead: 0, commit: "abc1234" });
  assert.deepEqual(Object.keys(rel), ["repo", "readme", "changelog", "issues"]);
  assert.equal(rel.repo, L.REPO);
  assert.equal(rel.changelog, L.REPO + "/blob/v0.2.0/CHANGELOG.md", "a release: the changelog at its tag");
  assert.equal(by("0.2.0", { tag: "v0.2.0", ahead: 3, commit: "def5678" }).changelog, L.REPO + "/blob/def5678/CHANGELOG.md", "between releases: at its commit");
  assert.equal(by("0.2.0", null).changelog, L.REPO + "/blob/main/CHANGELOG.md", "local files: main");
  for (const l of L.projectLinks("0.2.0", null)) assert.match(l.url, /^https:\/\/github\.com\//);
});
test("the changelog the help dialog links to exists", () => {
  assert.ok(fs.existsSync(path.join(root, "CHANGELOG.md")));
});
test("SF-01 startLinks: the licence of this very copy, the source, where to report a problem", () => {
  const by = (v, b) => Object.fromEntries(L.startLinks(v, b).map((l) => [l.id, l.url]));
  const rel = by("0.2.0", { tag: "v0.2.0", ahead: 0, commit: "abc1234" });
  assert.deepEqual(Object.keys(rel), ["licence", "repo", "issues"]);
  assert.equal(rel.licence, L.REPO + "/blob/v0.2.0/LICENSE", "a release: the licence at its tag");
  assert.equal(by("0.2.0", { tag: "v0.2.0", ahead: 3, commit: "def5678" }).licence, L.REPO + "/blob/def5678/LICENSE", "between releases: at its commit");
  assert.equal(by("0.2.0", null).licence, L.REPO + "/blob/main/LICENSE", "local files: main");
  assert.equal(rel.repo, L.REPO);
  assert.equal(rel.issues, L.REPO + "/issues");
  assert.equal(L.startLinks("0.2.0", null)[0].label, "MIT licence");
});
// the Copyright line of LICENSE: one year or a range of years, first to last, then the holder
const COPYRIGHT_LINE = /^Copyright \(c\) ((\d{4})(?:-(\d{4}))?) (\S.*)$/m;
function copyrightOf(text) {
  const m = COPYRIGHT_LINE.exec(text.replace(/\r\n?/g, "\n"));
  if (!m) return null;
  const first = Number(m[2]), last = Number(m[3] || m[2]);
  if (m[3] && last <= first) return null;   // a range runs forward, from the first year to a later one
  return { year: m[1], holder: m[4].trim(), first, last };
}
test("SF-02 the footer's copyright names the holder and years of LICENSE", () => {
  const c = copyrightOf(fs.readFileSync(path.join(root, "LICENSE"), "utf8"));
  assert.ok(c, "LICENSE has a Copyright line with a year or a forward range, and a holder");
  assert.deepEqual(L.COPYRIGHT, { year: c.year, holder: c.holder });
  assert.ok(c.first >= 2026, "the project was first published in 2026");
  assert.ok(c.last <= new Date().getFullYear() + 1, `the last year, ${c.last}, is not years ahead`);
  assert.ok(/^[^<>&"]+$/.test(c.holder), "the holder is plain text");
});
test("SF-02 the Copyright line is read only when it is well formed", () => {
  assert.deepEqual(copyrightOf("MIT License\n\nCopyright (c) 2026 A B\n"), { year: "2026", holder: "A B", first: 2026, last: 2026 });
  assert.deepEqual(copyrightOf("Copyright (c) 2026-2027 A B\r\n"), { year: "2026-2027", holder: "A B", first: 2026, last: 2027 });
  for (const bad of ["Copyright (c) 2027-2026 A B", "Copyright (c) 2026-2026 A B", "Copyright (c) 2026 ", "Copyright (c) 2026",
    "Copyright (c) 26 A B", "Copyright (c) 2026-27 A B", "Copyright (c) 2026–2027 A B", "Copyright (c) 2026, 2027 A B",
    "Copyright 2026 A B", "  Copyright (c) 2026 A B", "Copyright (c) 20260 A B", "Copyright (c) 2026--2027 A B", ""]) {
    assert.equal(copyrightOf(bad), null, JSON.stringify(bad));
  }
});
test("SF-01 the licence the start screen links to exists, and is MIT as package.json says", () => {
  assert.match(fs.readFileSync(path.join(root, "LICENSE"), "utf8"), /^MIT License/);
  assert.equal(require("../../package.json").license, "MIT");
});

// The "new version" notice: the page compares its own build with js/build.js as the server has it now.
const served = (b) => `// comment\nconst APP_BUILD = ${JSON.stringify(b)};\n`;
test("parseBuild reads a stamped build.js and nothing else", async () => {
  const { buildLine } = await stamp();
  const b = { tag: "v0.3.0", ahead: 0, commit: "def5678", date: "2026-12-30" };
  assert.deepEqual(L.parseBuild(buildLine(b)), b);   // the same line the workflows write
  assert.deepEqual(L.parseBuild(served(b).replace(/\n/g, "\r\n")), b);
  assert.equal(L.parseBuild(fs.readFileSync(path.join(root, "app", "js", "build.js"), "utf8")), null);   // committed: null
  for (const bad of ["", "<!DOCTYPE html><title>404</title>", "const APP_BUILD = {oops};", served({ tag: "v0.3.0" }), served({ commit: "" })]) {
    assert.equal(L.parseBuild(bad), null, bad);
  }
});
test("newerBuild: only a different commit counts, and a copy run from local files is never compared", () => {
  const mine = { tag: "v0.2.0", ahead: 3, commit: "abc1234", date: "2026-12-24" };
  assert.equal(L.newerBuild(mine, served(mine)), null);
  assert.equal(L.newerBuild(mine, served({ ...mine, date: "2026-12-25" })), null);
  assert.deepEqual(L.newerBuild(mine, served({ tag: "v0.3.0", ahead: 0, commit: "def5678" })), { tag: "v0.3.0", ahead: 0, commit: "def5678" });
  assert.equal(L.newerBuild(mine, "offline page"), null);
  assert.equal(L.newerBuild(null, served(mine)), null);
  assert.equal(L.newerBuild({ tag: null, ahead: null, commit: "" }, served(mine)), null);
});
test("buildLabel names the served version as the page would show it", () => {
  assert.equal(L.buildLabel({ tag: "v0.3.0", ahead: 0, commit: "def5678" }), "0.3.0");
  assert.equal(L.buildLabel({ tag: "v0.2.0", ahead: 4, commit: "def5678" }), "0.2.0+4 (def5678)");
  assert.equal(L.buildLabel({ tag: null, ahead: null, commit: "def5678" }), "def5678");
});

// ----- after Later, the newer version can still be found: a button at the top and a line in the help dialog
test("updateView: nothing found offers nothing", () => {
  assert.deepEqual(L.updateView({}), { bar: false, chip: false, line: "", msg: "" });
  assert.deepEqual(L.updateView(), { bar: false, chip: false, line: "", msg: "" });
  assert.deepEqual(L.updateView({ found: { tag: "v0.2.0" } }), { bar: false, chip: false, line: "", msg: "" }, "a build with no commit is not one");
});
test("updateView: a newer version shows the bar and the help line, not the button", () => {
  const found = { tag: "v0.2.0", ahead: 2, commit: "def5678" };
  assert.deepEqual(L.updateView({ found }), { bar: true, chip: false, line: "0.2.0+2 (def5678) is available.", msg: "" });
});
test("updateView: after Later the bar goes, and the button at the top and the help line stay", () => {
  const found = { tag: "v0.2.0", ahead: 2, commit: "def5678" };
  assert.deepEqual(L.updateView({ found, dismissed: "def5678" }), { bar: false, chip: true, line: "0.2.0+2 (def5678) is available.", msg: "" });
});
test("updateView: a version newer than the one put off brings the bar back", () => {
  const found = { tag: "v0.2.0", ahead: 3, commit: "0a1b2c3" };
  const v = L.updateView({ found, dismissed: "def5678" });
  assert.deepEqual([v.bar, v.chip, v.line], [true, false, "0.2.0+3 (0a1b2c3) is available."]);
});
test("updateView: a release is named by its version alone", () => {
  assert.equal(L.updateView({ found: { tag: "v0.3.0", ahead: 0, commit: "aaa1111" } }).line, "0.3.0 is available.");
});
test("updateView: the help dialog's own check says how it went, unless a version was found", () => {
  assert.equal(L.updateView({ check: "checking" }).msg, "Checking…");
  assert.equal(L.updateView({ check: "same" }).msg, "This is the newest version.");
  assert.equal(L.updateView({ check: "failed" }).msg, "Could not check: the server did not answer.");
  assert.equal(L.updateView({ check: "" }).msg, "");
  assert.equal(L.updateView({ found: { tag: "v0.3.0", commit: "a" }, check: "same" }).msg, "", "the line says it instead");
});

test("the check for a new version is never answered from the offline copy, so offline it says it could not check", () => {
  const sw = fs.readFileSync(path.join(root, "app", "sw.js"), "utf8");
  const js = fs.readFileSync(path.join(root, "app", "js", "app.js"), "utf8");
  assert.match(js, /fetch\("js\/build\.js\?fresh=1", \{ cache: "no-store" \}\)/);
  assert.match(sw, /const fresh = new URL\(req\.url\)\.searchParams\.has\("fresh"\);/);
  assert.match(sw, /if \(res\.ok && !fresh\)/, "not kept in the cache either");
  assert.match(sw, /\.catch\(\(\) => \(fresh \? Response\.error\(\) : caches\.match/);
});
test("? opens the help before a folder is open: the help holds the version and any update", () => {
  const js = fs.readFileSync(path.join(root, "app", "js", "app.js"), "utf8");
  const at = (s) => { const i = js.indexOf(s); assert.ok(i > 0, s); return i; };
  assert.ok(at('if (e.key === "?" && $("settings").hidden && $("palette").hidden) { helpToggle(true); return; }') < at("  if (!idx) return;\n  if (!$(\"settings\").hidden) return;"));
});
