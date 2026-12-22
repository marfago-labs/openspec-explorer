// Unit tests for app/js/scan.js (requirement-scan). Run: node --test test/unit
const test = require("node:test");
const assert = require("node:assert/strict");
const SC = require("../../app/js/scan.js");

// an in-memory folder shaped like a browser folder handle: { "a/b.py": "text" }
function folder(files, { failRead = [], failList = [], noSize = false } = {}) {
  const reads = [];
  const fileHandle = (p, name) => ({
    kind: "file", name,
    async getFile() {
      reads.push(p);
      if (failRead.includes(p)) throw new Error("unreadable");
      const t = files[p];
      return noSize ? { text: async () => t } : { size: Buffer.byteLength(t), text: async () => t };
    },
  });
  const dir = (name, prefix) => ({
    kind: "directory", name,
    async getFileHandle(n) { if (prefix + n in files) return fileHandle(prefix + n, n); throw new Error("NotFoundError"); },
    async *entries() {
      if (failList.includes(prefix)) throw new Error("NotReadableError");
      const seen = new Set();
      for (const p of Object.keys(files)) {
        if (!p.startsWith(prefix)) continue;
        const rest = p.slice(prefix.length), i = rest.indexOf("/");
        if (i < 0) yield [rest, fileHandle(p, rest)];
        else if (!seen.has(rest.slice(0, i))) { seen.add(rest.slice(0, i)); yield [rest.slice(0, i), dir(rest.slice(0, i), prefix + rest.slice(0, i) + "/")]; }
      }
    },
  });
  return { root: dir("repo", ""), reads };
}
const paths = (res, id) => (res.byId.get(id) || []).map((m) => m.path).sort();

// ----- SC-06 matching
test("SC-06 matcher: whole IDs only, the character either side must not be an ASCII letter or digit", () => {
  const find = SC.matcher(["LNK-03"]);
  const ids = (t) => find(t).map((m) => m.id);
  assert.deepEqual(ids("see LNK-03 here"), ["LNK-03"]);
  assert.deepEqual(ids("LNK-030"), []);
  assert.deepEqual(ids("XLNK-03"), []);
  assert.deepEqual(ids("1LNK-03"), []);
  assert.deepEqual(ids("LNK-03x"), []);
  assert.deepEqual(ids("(LNK-03)"), ["LNK-03"]);
  assert.deepEqual(ids("test_LNK-03"), ["LNK-03"], "_ is a boundary");
  assert.deepEqual(ids("LNK-03-b"), ["LNK-03"], "- is a boundary: a suffix names a case of the same requirement");
  assert.deepEqual(ids("LNK-03_x"), ["LNK-03"]);
  assert.deepEqual(ids("éLNK-03é"), ["LNK-03"], "accented letters are boundaries");
  assert.deepEqual(ids("LNK-03"), ["LNK-03"], "start and end of the line are boundaries");
});
test("SC-06 matcher: exact form only", () => {
  const find = SC.matcher(["LNK-03"]);
  for (const t of ["lnk-03", "LNK_03", "lnk_03", "LNK03", "LNK -03"]) assert.deepEqual(find(t), [], t);
});
test("SC-06 matcher: the longest known ID wins where several match at one place", () => {
  const find = SC.matcher(["LNK-03", "LNK-03-1"]);
  assert.deepEqual(find("LNK-03-1").map((m) => m.id), ["LNK-03-1"]);
  assert.deepEqual(find("LNK-03-b").map((m) => m.id), ["LNK-03"]);
  assert.deepEqual(find("LNK-03-10").map((m) => m.id), ["LNK-03"], "LNK-03-1 fails its boundary, so the shorter ID counts");
  assert.deepEqual(find("LNK-03 and LNK-03-1").map((m) => m.id), ["LNK-03", "LNK-03-1"]);
});
test("SC-06 matcher: line numbers, one mention per ID per line, the line trimmed", () => {
  const find = SC.matcher(["A-1", "B-2"]);
  const out = find("x\n   // A-1 and A-1 again, B-2   \r\nA-1\r\n\nB-2");
  assert.deepEqual(out.map((m) => [m.id, m.line]), [["A-1", 2], ["B-2", 2], ["A-1", 3], ["B-2", 5]]);
  assert.equal(out[0].text, "// A-1 and A-1 again, B-2");
  assert.equal(SC.matcher(["A-1"])("A-1 " + "x".repeat(500))[0].text.length, 200);
});
test("SC-06 matcher: IDs with spaces or regex characters are taken literally; no IDs finds nothing", () => {
  assert.deepEqual(SC.matcher(["ADR 0021"])("see ADR 0021.").map((m) => m.id), ["ADR 0021"]);
  assert.deepEqual(SC.matcher(["ADR 0021"])("ADR  0021"), []);
  assert.deepEqual(SC.matcher(["A.1"])("AX1"), [], "a dot is a dot");
  assert.deepEqual(SC.matcher(["A+1"])("A+1").map((m) => m.id), ["A+1"]);
  assert.deepEqual(SC.matcher([])("A-1"), []);
  assert.deepEqual(SC.matcher(undefined)("A-1"), []);
});

// ----- SC-05 kinds
test("SC-05 kindOf: docs first, then tests, then code", () => {
  const k = SC.kindOf;
  assert.equal(k("docs/plan.txt"), "docs");
  assert.equal(k("README.md"), "docs");
  assert.equal(k("src/notes.rst"), "docs");
  assert.equal(k("tests/README.md"), "docs", "docs is checked first");
  assert.equal(k("docs/tests/test_a.py"), "docs");
  assert.equal(k("requirements.txt"), "code", "plain .txt is not docs");
  assert.equal(k("CMakeLists.txt"), "code");
  for (const p of ["tests/a.py", "test/a.js", "src/__tests__/a.js", "spec/a.rb", "pkg/Tests/a.py", "test_links.py", "src/links_test.go", "a.test.js",
    "a.spec.ts", "src/LinksTest.java", "features/links.feature"]) assert.equal(k(p), "test", p);
  for (const p of ["src/links.py", "app/js/app.js", "infra/main.tf", "Makefile", "testing.py", "contest.py", "src/Test.javax"]) assert.equal(k(p), "code", p);
});

// ----- SC-01 SC-02 SC-03 skip rules
test("SC-01 skipDir: dependencies, build output and caches", () => {
  for (const d of [".git", "node_modules", ".venv", "venv", ".nox", ".tox", "__pycache__", ".pytest_cache", ".mypy_cache", ".ruff_cache", "dist", "build", "target", "coverage", "htmlcov", "cdk.out"]) assert.ok(SC.skipDir(d), d);
  for (const d of ["src", "tests", "docs", "specs", "Build"]) assert.equal(SC.skipDir(d), false, d);
});
test("SC-02 skipFile: likely secrets are never read", () => {
  for (const f of [".env", ".env.local", ".env.prod", "server.pem", "id.key", "cert.p12", "cert.pfx", "store.jks", "app.keystore", "X.PEM", ".git"]) assert.ok(SC.skipFile(f), f);
  for (const f of ["env.py", "keys.py", "a.keyboard", "settings.env.example.md", "README.md"]) assert.equal(SC.skipFile(f), false, f);
});
test("SC-03 parseGitignore: only name/, name and *.ext are understood", () => {
  const g = SC.parseGitignore("# comment\n\nout/\nsecret.txt\n*.log\n*.TMP\n!keep.log\n/rooted\nsub/dir\n**/x\nfoo*\n[ab]\n  spaced  \n");
  assert.deepEqual([...g.dirs], ["out"]);
  assert.deepEqual([...g.names].sort(), ["secret.txt", "spaced"]);
  assert.deepEqual([...g.exts].sort(), [".log", ".tmp"]);
  assert.ok(SC.skipDir("out", g));
  assert.equal(SC.skipFile("out", g), false, "name/ is for folders only");
  assert.ok(SC.skipFile("secret.txt", g));
  assert.ok(SC.skipDir("secret.txt", g), "a bare name matches folders too");
  assert.ok(SC.skipFile("app.LOG", g));
  assert.equal(SC.skipFile("keep.txt", g), false);
  assert.deepEqual(SC.parseGitignore(undefined).names.size, 0);
});
test("SC-03 parseGitignore: /name and /name/ apply to the top folder only", () => {
  const g = SC.parseGitignore("/dist2/\n/local.cfg\n/a/b\n/\n");
  assert.deepEqual([...g.rootDirs], ["dist2"]);
  assert.deepEqual([...g.rootNames], ["local.cfg"]);
  assert.equal(g.dirs.size + g.names.size, 0, "a rooted entry is not a name for every depth; /a/b is a path");
  assert.ok(SC.skipDir("dist2", g, true));
  assert.equal(SC.skipDir("dist2", g, false), false);
  assert.equal(SC.skipFile("dist2", g, true), false, "/name/ is for folders only");
  assert.ok(SC.skipFile("local.cfg", g, true));
  assert.ok(SC.skipDir("local.cfg", g, true), "a bare rooted name matches folders too");
  assert.equal(SC.skipFile("local.cfg", g, false), false);
});
test("SC-04 isOpenspecDir: named openspec, or specs/changes next to config.yaml or project.md", () => {
  const d = (n) => [n, { kind: "directory" }], f = (n) => [n, { kind: "file" }];
  assert.ok(SC.isOpenspecDir("openspec", []));
  assert.ok(SC.isOpenspecDir("sample", [d("specs"), d("changes"), f("config.yaml")]));
  assert.ok(SC.isOpenspecDir("sample", [d("changes"), f("project.md")]));
  assert.equal(SC.isOpenspecDir("tests", [d("specs"), f("conftest.py")]), false, "a code folder holding specs/ is still read");
  assert.equal(SC.isOpenspecDir("sample", [f("specs"), f("config.yaml")]), false, "specs must be a folder");
});
test("SC-07 looksBinary: a NUL byte in the first 8 KB", () => {
  assert.ok(SC.looksBinary("ab\0cd"));
  assert.equal(SC.looksBinary("x".repeat(9000) + "\0"), false);
  assert.equal(SC.looksBinary("plain"), false);
});

// ----- SC-07 the walk
test("SC-01 SC-02 SC-03 SC-04 SC-05 scanTree: finds mentions with kind and line, skips what it must, never opens secrets", async () => {
  const { root, reads } = folder({
    ".gitignore": "out/\n*.log\n",
    "tests/test_links.py": "def test_create():\n    \"\"\"LNK-01: a short link is created\"\"\"\n",
    "src/links.py": "# LNK-01\n# LNK-02\n",
    "docs/plan.md": "LNK-02 is planned\n",
    ".env": "TOKEN=LNK-01\n",
    "certs/server.pem": "LNK-01",
    "node_modules/pkg/index.js": "LNK-01",
    ".venv/lib/x.py": "LNK-01",
    "out/gen.js": "LNK-01",
    "debug.log": "LNK-01",
    "openspec/specs/links/spec.md": "### Requirement: LNK-01 A link",
    "examples/openspec/config.yaml": "schema: spec-driven",
    "examples/openspec/specs/links/spec.md": "LNK-01",
    "vendor/sub/.git": "gitdir: ../../.git/modules/sub",
    "vendor/sub/code.py": "LNK-01",
    "other-wt/.git/HEAD": "ref: refs/heads/x",
    "other-wt/tests/test_x.py": "LNK-01",
    "img/logo.png": "\x89PNG\0LNK-01",
    ".git/HEAD": "ref: refs/heads/main",
    ".git": "",
  });
  const res = await SC.scanTree(root, { ids: ["LNK-01", "LNK-02", "LNK-09"] });
  assert.deepEqual(paths(res, "LNK-01"), ["src/links.py", "tests/test_links.py"]);
  assert.deepEqual(paths(res, "LNK-02"), ["docs/plan.md", "src/links.py"]);
  assert.equal(res.byId.has("LNK-09"), false);
  const t = res.byId.get("LNK-01").find((m) => m.path === "tests/test_links.py");
  assert.deepEqual([t.kind, t.line], ["test", 2]);
  assert.equal(res.byId.get("LNK-02").find((m) => m.path === "docs/plan.md").kind, "docs");
  for (const secret of [".env", "certs/server.pem"]) assert.ok(!reads.includes(secret), `${secret} must never be opened`);
  for (const p of reads) assert.ok(!/node_modules|\.venv|^out\/|openspec|vendor\/sub|other-wt|\.git\//.test(p) && p !== "debug.log", `read ${p}`);
  assert.equal(res.stopped, "");
});
test("SC-07 scanTree: files over 1 MB are skipped, unreadable files are counted and passed over", async () => {
  const { root } = folder({ "big.js": "LNK-01 " + "x".repeat(SC.MAX_FILE), "bad.js": "LNK-01", "ok.js": "LNK-01" }, { failRead: ["bad.js"] });
  const res = await SC.scanTree(root, { ids: ["LNK-01"] });
  assert.deepEqual(paths(res, "LNK-01"), ["ok.js"]);
  assert.equal(res.skippedLarge, 1);
  assert.equal(res.unreadable, 1);
});
test("SC-03 scanTree: a rooted .gitignore entry skips the top folder only", async () => {
  const { root, reads } = folder({ ".gitignore": "/gen/\n/notes.js\n", "gen/a.js": "LNK-01", "src/gen/b.js": "LNK-01", "notes.js": "LNK-01", "src/notes.js": "LNK-01" });
  const res = await SC.scanTree(root, { ids: ["LNK-01"] });
  assert.deepEqual(paths(res, "LNK-01"), ["src/gen/b.js", "src/notes.js"]);
  assert.ok(!reads.includes("gen/a.js") && !reads.includes("notes.js"));
});
test("SC-07 scanTree: a folder that cannot be listed is counted as unreadable and the scan goes on", async () => {
  const { root } = folder({ "locked/a.js": "LNK-01", "src/b.js": "LNK-01", "z.js": "LNK-01" }, { failList: ["locked/"] });
  const res = await SC.scanTree(root, { ids: ["LNK-01"] });
  assert.deepEqual(paths(res, "LNK-01"), ["src/b.js", "z.js"]);
  assert.equal(res.unreadable, 1);
  assert.equal(res.stopped, "");
});
test("SC-07 scanTree: a file that reports no size is measured by its text", async () => {
  const { root } = folder({ "big.js": "LNK-01 " + "x".repeat(SC.MAX_FILE), "ok.js": "LNK-01" }, { noSize: true });
  const res = await SC.scanTree(root, { ids: ["LNK-01"] });
  assert.deepEqual(paths(res, "LNK-01"), ["ok.js"]);
  assert.equal(res.skippedLarge, 1);
  assert.equal(res.bytes, 6);
});
test("SC-08 scanTree: stops at the file limit and says so", async () => {
  const files = {}; for (let i = 0; i < 12; i++) files[`f${String(i).padStart(2, "0")}.js`] = "LNK-01";
  const { root } = folder(files);
  const res = await SC.scanTree(root, { ids: ["LNK-01"], limits: { files: 5, bytes: 1e9 } });
  assert.equal(res.stopped, "files");
  assert.equal(res.files, 5);
  assert.equal(res.byId.get("LNK-01").length, 5);
});
test("SC-08 scanTree: stops at the total size limit and says so", async () => {
  const { root } = folder({ "a.js": "LNK-01 " + "x".repeat(93), "b.js": "LNK-01 " + "x".repeat(93), "c.js": "LNK-01 " + "x".repeat(93) });
  const res = await SC.scanTree(root, { ids: ["LNK-01"], limits: { files: 100, bytes: 250 } });
  assert.equal(res.stopped, "bytes");
  assert.deepEqual(paths(res, "LNK-01"), ["a.js", "b.js"]);
  assert.equal(res.bytes, 200);
});
test("SC-08 scanTree: reports progress every 100 files", async () => {
  const files = {}; for (let i = 0; i < 250; i++) files[`f${i}.js`] = "x";
  const { root } = folder(files);
  const seen = [];
  await SC.scanTree(root, { ids: ["LNK-01"], onProgress: async (n) => { seen.push(n); } });
  assert.deepEqual(seen, [100, 200]);
});
test("SC-03 SC-12 scanTree: a folder with no .gitignore and no IDs still finishes", async () => {
  const { root } = folder({ "a.js": "LNK-01" });
  const res = await SC.scanTree(root, { ids: [] });
  assert.equal(res.byId.size, 0);
  assert.equal(res.files, 1);
});

// ----- summaries
test("SC-10 mentionsOf and mentionText: distinct files per kind, across all of a requirement's IDs", () => {
  const byId = new Map([
    ["A-1", [{ path: "tests/t.py", line: 1, kind: "test" }, { path: "tests/t.py", line: 9, kind: "test" }, { path: "src/a.py", line: 2, kind: "code" }]],
    ["FR-9", [{ path: "tests/u.py", line: 3, kind: "test" }, { path: "docs/p.md", line: 1, kind: "docs" }]],
  ]);
  const m = SC.mentionsOf(byId, ["A-1", "FR-9"]);
  assert.deepEqual([m.test, m.code, m.docs, m.list.length], [2, 1, 1, 5]);
  assert.equal(SC.mentionText(m), "2 test files, 1 code file, 1 doc");
  assert.equal(SC.mentionText({ test: 1, code: 0, docs: 2 }), "1 test file, 2 docs");
  assert.equal(SC.mentionText({ test: 0, code: 0, docs: 0 }), "");
  assert.deepEqual(SC.mentionsOf(byId, ["Z-1"]), { test: 0, code: 0, docs: 0, list: [] });
});

// ----- speed
test("SC-06 matcher: 1,000 IDs over 20,000 lines stays fast", () => {
  const ids = Array.from({ length: 1000 }, (_, i) => `REQ-${i + 1}`);
  const lines = Array.from({ length: 20000 }, (_, i) => (i % 50 === 0 ? `// covers REQ-${(i % 1000) + 1} and REQ-${i % 7 + 1}0` : `const x${i} = compute(${i}); // nothing here`));
  const t = Date.now();
  const out = SC.matcher(ids)(lines.join("\n"));
  const ms = Date.now() - t;
  assert.equal(out.length, 800, "two IDs on every 50th line");
  assert.ok(ms < 1500, `took ${ms} ms`);
});
test("SC-07 SC-08 scanTree: 3,000 small files with 200 IDs stays fast", async () => {
  const files = {};
  for (let i = 0; i < 3000; i++) files[`src/m${Math.floor(i / 100)}/f${i}.js`] = `// REQ-${i % 200}\nexport const v${i} = ${i};\n`;
  const { root } = folder(files);
  const ids = Array.from({ length: 200 }, (_, i) => `REQ-${i}`);
  const t = Date.now();
  const res = await SC.scanTree(root, { ids });
  const ms = Date.now() - t;
  assert.equal(res.files, 3000);
  assert.equal(res.byId.get("REQ-7").length, 15);
  assert.ok(ms < 3000, `took ${ms} ms`);
});
