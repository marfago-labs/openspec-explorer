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
test("SC-06 matcher: the exact form, or with \"_\" for \"-\"; nothing else", () => {
  const find = SC.matcher(["LNK-03"]);
  const ids = (t) => find(t).map((m) => m.id);
  assert.deepEqual(ids("def test_LNK_03_rejects_a_bad_address():"), ["LNK-03"], "a Python test name, credited to the ID as the spec writes it");
  assert.deepEqual(ids("LNK_03"), ["LNK-03"]);
  for (const t of ["lnk-03", "lnk_03", "Lnk_03", "LNK03", "LNK -03", "LNK__03", "LNK.03", "LNK 03"]) assert.deepEqual(find(t), [], t);
  for (const t of ["LNK_030", "XLNK_03", "1LNK_03", "LNK_03x"]) assert.deepEqual(find(t), [], `${t}: the same boundaries as the exact form`);
});
test("SC-06 matcher: each \"-\" may be either, and a \"_\" in the ID itself stays a \"_\"", () => {
  assert.deepEqual(SC.matcher(["LNK-03-1"])("LNK_03-1 LNK-03_1").map((m) => m.id), ["LNK-03-1"], "both mixed forms, one mention per line");
  assert.deepEqual(SC.matcher(["MY_APP-1"])("MY_APP_1").map((m) => m.id), ["MY_APP-1"]);
  assert.deepEqual(SC.matcher(["MY_APP-1"])("MY-APP-1"), [], "the ID's own _ is not loosened into -");
  assert.deepEqual(SC.matcher(["A.1-x"])("A.1_x").map((m) => m.id), ["A.1-x"]);
  assert.deepEqual(SC.matcher(["A.1-x"])("AX1_x"), [], "escaping still holds next to the _ form");
});
test("SC-06 matcher: an ID written exactly wins over another ID's \"_\" form; a \"_\" form two IDs share counts for neither", () => {
  const two = SC.matcher(["A-B", "A_B"]);
  assert.deepEqual(two("A_B").map((m) => m.id), ["A_B"]);
  assert.deepEqual(two("A-B").map((m) => m.id), ["A-B"]);
  const clash = SC.matcher(["A-B_1", "A_B-1"]);
  assert.deepEqual(clash("A_B_1"), [], "cannot tell which one is meant");
  assert.deepEqual(clash("A-B_1 A_B-1").map((m) => m.id), ["A-B_1", "A_B-1"], "each exact form still counts");
});
test("SC-06 matcher: one mention per ID per line, whichever form it is written in", () => {
  const out = SC.matcher(["LNK-03"])("LNK-03 and test_LNK_03\nLNK_03");
  assert.deepEqual(out.map((m) => [m.id, m.line]), [["LNK-03", 1], ["LNK-03", 2]]);
});
test("SC-06 matcher: the longest known ID wins where several match at one place", () => {
  const find = SC.matcher(["LNK-03", "LNK-03-1"]);
  assert.deepEqual(find("LNK-03-1").map((m) => m.id), ["LNK-03-1"]);
  assert.deepEqual(find("LNK-03-b").map((m) => m.id), ["LNK-03"]);
  assert.deepEqual(find("LNK-03-10").map((m) => m.id), ["LNK-03"], "LNK-03-1 fails its boundary, so the shorter ID counts");
  assert.deepEqual(find("LNK-03 and LNK-03-1").map((m) => m.id), ["LNK-03", "LNK-03-1"]);
  assert.deepEqual(find("test_LNK_03_1").map((m) => m.id), ["LNK-03-1"], "the same rule for the _ form");
  assert.deepEqual(find("test_LNK_03_10").map((m) => m.id), ["LNK-03"]);
});
test("SC-06 matcher: line numbers, one mention per ID per line, the line trimmed", () => {
  const find = SC.matcher(["A-1", "B-2"]);
  const out = find("x\n   // A-1 and A-1 again, B-2   \r\nA-1\r\n\nB-2");
  assert.deepEqual(out.map((m) => [m.id, m.line]), [["A-1", 2], ["B-2", 2], ["A-1", 3], ["B-2", 5]]);
  assert.equal(out[0].text, "// A-1 and A-1 again, B-2");
  const long = SC.matcher(["A-1"])("A-1 " + "x".repeat(500))[0].text;
  assert.equal(long.length, 200);
  assert.ok(long.endsWith("x…"), "a cut line says so");
  assert.ok(!SC.matcher(["A-1"])("A-1 " + "x".repeat(196))[0].text.endsWith("…"), "a line of exactly 200 is whole");
});
test("SC-06 matcher: IDs with spaces or regex characters are taken literally; no IDs finds nothing", () => {
  assert.deepEqual(SC.matcher(["ADR 0021"])("see ADR 0021.").map((m) => m.id), ["ADR 0021"]);
  assert.deepEqual(SC.matcher(["ADR 0021"])("ADR  0021"), []);
  assert.deepEqual(SC.matcher(["A.1"])("AX1"), [], "a dot is a dot");
  assert.deepEqual(SC.matcher(["A+1"])("A+1").map((m) => m.id), ["A+1"]);
  assert.deepEqual(SC.matcher([])("A-1"), []);
  assert.deepEqual(SC.matcher(undefined)("A-1"), []);
});

// ----- SC-21 the hint where a requirement has no test: it must describe what the scan really does
const splitList = (t) => t.split(/, | or /);
const ruleParts = () => {
  const m = SC.testRule().match(/Keep the test under (.+?), or name the file (.+?)\. Markdown/);
  assert.ok(m, SC.testRule());
  return { dirs: splitList(m[1]), names: splitList(m[2]) };
};
test("SC-21 testRule: every folder and file name it lists is one kindOf counts as a test", () => {
  const { dirs, names } = ruleParts();
  assert.ok(dirs.length > 1 && names.length > 1);
  for (const d of dirs) assert.equal(SC.kindOf(`app/${d}x.py`), "test", d);
  for (const n of names) assert.equal(SC.kindOf(`src/${n.replace(/\*/g, "links")}`), "test", n);
});
test("SC-21 testRule: a file kindOf counts as a test is covered by what the rule lists", () => {
  const { dirs, names } = ruleParts();
  const glob = (g) => new RegExp("^" + g.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$");
  const said = (path) => { const p = path.split("/"); return p.slice(0, -1).some((d) => dirs.includes(d + "/")) || names.some((n) => glob(n).test(p[p.length - 1])); };
  for (const path of ["tests/a.py", "x/__tests__/a.js", "spec/a.rb", "a/test_b.py", "b_test.go", "c.test.ts", "d.spec.js", "ETest.java", "f.feature", "src/a.py", "test.py", "a/testing/b.py"])
    assert.equal(SC.kindOf(path) === "test", said(path), path);
});
test("SC-21 testSteps and noTestHint: each form they name, and the example test name, is one the scan finds", () => {
  const ids = ["LNK-03-1", "ADR 0021", "A_B"];
  const forms = splitList(SC.noTestHint(ids).match(/^No test file mentions (.+?)\. Write/)[1]);
  assert.deepEqual(forms, ["LNK-03-1", "LNK_03_1", "ADR 0021", "A_B"], "the _ form once, and only where the ID has a -");
  const find = SC.matcher(ids);
  for (const f of forms) assert.equal(find(f).length, 1, f);
  const ex = SC.testSteps(ids)[0].match(/\(as in (\S+)…\)/)[1];
  assert.deepEqual(find(`def ${ex}refuses():`).map((m) => m.id), ["LNK-03-1"], ex);
  assert.ok(!/as in/.test(SC.testSteps(["ADR 0021"])[0]), "no example for an ID that cannot be part of a test name");
  assert.ok(SC.noTestHint(ids).includes(SC.testSteps(ids).join(" ")), "the tooltip and the card say the same");
});

// ----- SC-22 the words of a mention, without the marks its language puts around them
const clean = (path, lines) => Object.fromEntries(SC.cleanMentionLines(path, lines.join("\n"), lines.map((_, i) => i + 1)));
test("SC-22 Python: comments, one-line docstrings with any quote or prefix, and code left as it is", () => {
  const out = clean("tests/test_a.py", [
    "# --- EOL-04: the fix removes lone carriage returns ---",
    '    """EOL-04: only the lone ones go; CRLF stays."""',
    "    '''EOL-04 single quotes'''",
    '    r"""EOL-04 raw"""',
    '    Rb"""EOL-04 raw bytes"""',
    '    x = "# EOL-04 inside a string"',
    "    y = 1  # EOL-04 after code",
    "def test_EOL_04_fix():",
  ]);
  assert.deepEqual(out, {
    1: "EOL-04: the fix removes lone carriage returns",
    2: "EOL-04: only the lone ones go; CRLF stays.",
    3: "EOL-04 single quotes",
    4: "EOL-04 raw",
    5: "EOL-04 raw bytes",
  }, "lines of code are not in the map: they are shown as they are");
});
test("SC-22 Python: a line inside a docstring is text, and its closing quotes and the code after them go", () => {
  const out = clean("a.py", ['def f():', '    """', '    # EOL-01 a hash in a docstring is text', '    EOL-02 ends here """ and code', '# EOL-03 a comment again']);
  assert.deepEqual(out, { 4: "EOL-02 ends here", 5: "EOL-03 a comment again" }, "line 3 is text already, with its # kept: it is shown as it is");
});
test("SC-22 Python: quotes that do not match leave the docstring open, as Python does", () => {
  const out = clean("a.py", ['"""EOL-01 opened' + "'''", "# EOL-02 still inside", '"""', "# EOL-03 outside"]);
  assert.equal(out[1], "EOL-01 opened'''", "a ''' does not close a \"\"\"");
  assert.equal(out[2], undefined, "inside the docstring the # is text, shown as it is");
  assert.equal(out[4], "EOL-03 outside");
});
test("SC-22 a mark inside a string does not open a comment or a docstring", () => {
  assert.equal(clean("a.py", ['x = "\\"\\"\\" not a docstring"', "# EOL-01"])[2], "EOL-01");
  assert.equal(clean("a.py", ["x = '\"\"\"'", "# EOL-01"])[2], "EOL-01");
  assert.equal(clean("a.js", ['const u = "http://a/*b";', "// EOL-01"])[2], "EOL-01");
  assert.equal(clean("a.js", ['const s = "a\\"/*";', "// EOL-01"])[2], "EOL-01", "an escaped quote does not end the string");
  assert.equal(clean("q.sql", ["select '--', 1 /*", "EOL-01 */"])[2], "EOL-01", "the -- is in a string; the block after it is real");
});
test("SC-22 JS and C-like: line comments, doc comments, block comments over several lines", () => {
  const out = clean("src/a.test.ts", ["/**", " * EOL-01 makes a link", " * EOL-02 */", "/* EOL-03 */ f();", "// EOL-04", "/// EOL-05", 'it("EOL-06 works", () => {});', "const u = 'http://x'; // EOL-07"]);
  assert.deepEqual(out, { 2: "EOL-01 makes a link", 3: "EOL-02", 4: "EOL-03", 5: "EOL-04", 6: "EOL-05" });
  assert.equal(clean("lib.rs", ["//! EOL-01 crate docs"])[1], "EOL-01 crate docs");
  assert.equal(clean("A.java", ["/*", "EOL-01 * not a leading star"])[2], undefined, "a star inside the line stays");
});
test("SC-22 JS: a template literal over several lines is text, and comment marks inside it do not count", () => {
  const out = clean("a.js", ["const t = `", "// EOL-01 in a template", "`;", "// EOL-02"]);
  assert.deepEqual(out, { 4: "EOL-02" });
});
test("SC-22 other languages: Lua blocks before line comments, SQL, shell and YAML, Gherkin, Markdown", () => {
  assert.deepEqual(clean("a.lua", ["--[[ EOL-01 ]]", "-- EOL-02"]), { 1: "EOL-01", 2: "EOL-02" });
  assert.deepEqual(clean("q.sql", ["-- EOL-01 x"]), { 1: "EOL-01 x" });
  assert.deepEqual(clean("ci.yml", ["# EOL-01 runs the check", "name: EOL-02"]), { 1: "EOL-01 runs the check" });
  assert.deepEqual(clean("f.feature", ["  # EOL-01 note", "  Scenario: EOL-02 a", '    """', "    # EOL-03 in a doc string", '    """']), { 1: "EOL-01 note" });
  assert.deepEqual(clean("notes.md", ["<!-- EOL-01 note -->", "## EOL-02 a heading"]), { 1: "EOL-01 note", 2: "EOL-02 a heading" });
  assert.deepEqual(clean("page.html", ["# EOL-01 not a heading in HTML", "- EOL-02 not a list"]), {}, "the Markdown marks are for Markdown files only");
  assert.deepEqual(clean("a.PY", ["# EOL-01"]), { 1: "EOL-01" }, "the extension in any case");
  assert.deepEqual(clean("Makefile", ["# EOL-01"]), {}, "a file of no known language is shown as it is");
  assert.deepEqual(clean("a.txt", ["// EOL-01"]), {});
});
test("SC-22 only the marks around the words go: URLs, flags, dashes and quotes inside stay", () => {
  assert.equal(clean("a.js", ["// see https://x.y/EOL-01 // twice"])[1], "see https://x.y/EOL-01 // twice");
  assert.equal(clean("a.sh", ["# EOL-01 call it with --fix - then # stop"])[1], "EOL-01 call it with --fix - then # stop");
  assert.equal(clean("a.py", ['# EOL-01 says "hi" and \'bye\''])[1], 'EOL-01 says "hi" and \'bye\'');
  assert.equal(clean("a.py", ["# === EOL-01 === x ==="])[1], "EOL-01 === x");
});
test("SC-22 a line that is only marks or decoration is shown as it is, never as an empty line", () => {
  const L = SC.langOf("a.py");
  for (const raw of ['"""', "#", "# ---", '""""""', "#####"]) assert.equal(SC.cleanLine(raw, L, null), raw.trim(), raw);
  assert.equal(SC.cleanLine("  */", SC.langOf("a.js"), { close: "*/", kind: "block" }), "*/");
});
test("SC-22 line numbers agree with the matcher's for every kind of line ending, and the words are cut at 200", () => {
  const text = "x\r\n# EOL-01 a\rb\n# EOL-02 " + "w".repeat(400);
  const found = SC.matcher(["EOL-01", "EOL-02"])(text);
  const out = SC.cleanMentionLines("a.py", text, found.map((m) => m.line));
  assert.deepEqual(found.map((m) => out.get(m.line).slice(0, 8)), ["EOL-01 a", "EOL-02 w"]);
  assert.equal(out.get(found[1].line).length, 200);
  assert.ok(out.get(found[1].line).endsWith("w…"));
});
test("SC-22 a file of 20,000 lines in one long docstring is cleaned quickly", () => {
  const text = ['"""'].concat(Array.from({ length: 20000 }, (_, i) => (i % 100 ? `line ${i} with "quotes' and /* marks` : `# EOL-01 at ${i}`)), ['"""']).join("\n");
  const t = Date.now();
  const out = SC.cleanMentionLines("a.py", text, Array.from({ length: 200 }, (_, i) => i * 100 + 2));
  assert.ok(Date.now() - t < 1500, `took ${Date.now() - t} ms`);
  assert.equal(out.size, 0, "inside the docstring the # lines are text and stay as they are");
});

test("SC-22 mentionFiles: one entry per file, tests then code then docs, each line once and in order", () => {
  const byId = new Map([
    ["A-1", [{ path: "src/b.py", line: 9, text: "A-1 B-2", kind: "code" }, { path: "tests/t.py", line: 3, text: "A-1", kind: "test" }, { path: "src/b.py", line: 2, text: "A-1", kind: "code" }]],
    ["B-2", [{ path: "src/b.py", line: 9, text: "A-1 B-2", kind: "code" }, { path: "docs/d.md", line: 1, text: "B-2", kind: "docs" }, { path: "src/a.py", line: 1, text: "B-2", kind: "code" }]],
  ]);
  const files = SC.mentionFiles(SC.mentionsOf(byId, ["A-1", "B-2"]).list);
  assert.deepEqual(files.map((f) => [f.kind, f.path, f.lines.map((l) => l.line)]),
    [["test", "tests/t.py", [3]], ["code", "src/a.py", [1]], ["code", "src/b.py", [2, 9]], ["docs", "docs/d.md", [1]]], "line 9 holds both IDs and is listed once");
  const m = SC.mentionsOf(byId, ["A-1", "B-2"]);
  assert.equal(files.length, m.test + m.code + m.docs, "as many rows as the counts in the summary say");
  assert.deepEqual(SC.mentionFiles([]), []);
});

test("SC-22 Markdown: the leading marks of a list item, task, heading or quote go; other lines stay", () => {
  assert.deepEqual(clean("docs/T.md", [
    "- EOL-01 a list item", "  * EOL-02 nested", "+ EOL-03 plus", "3. EOL-04 numbered", "10) EOL-05 numbered", "- [x] EOL-06 done", "2. [ ] EOL-07 open",
    "### EOL-08 heading", "> EOL-09 quoted", "> > - EOL-10 deep",
  ]), { 1: "EOL-01 a list item", 2: "EOL-02 nested", 3: "EOL-03 plus", 4: "EOL-04 numbered", 5: "EOL-05 numbered", 6: "EOL-06 done", 7: "EOL-07 open",
    8: "EOL-08 heading", 9: "EOL-09 quoted", 10: "EOL-10 deep" });
  assert.deepEqual(clean("docs/T.md", [
    "**EOL-01** bold at the start is not a list", "#EOL-02 a tag, not a heading", "1.5 GB for EOL-03", "| EOL-04 | a table row |", "EOL-05 plain", "-EOL-06 no space",
  ]), {}, "none of these starts with a mark followed by a space");
});
test("SC-22 lineParts: Markdown bold and code become pieces, IDs are cut out of them, and joined back they are the words", () => {
  const ids = ["EOL-05"];
  const t = "**What to do:** run `nox -s EOL-05` for EOL-05, then `x`";
  const p = SC.lineParts(t, ids, true);
  assert.equal(p.map((x) => x.t).join(""), "What to do: run nox -s EOL-05 for EOL-05, then x");
  assert.deepEqual(p.filter((x) => x.b).map((x) => x.t), ["What to do:"]);
  assert.deepEqual(p.filter((x) => x.code).map((x) => x.t), ["nox -s ", "EOL-05", "x"]);
  assert.deepEqual(p.filter((x) => x.id).map((x) => [x.t, !!x.code]), [["EOL-05", true], ["EOL-05", false]], "an ID inside code is still marked");
});
test("SC-22 lineParts: marks that are not closed, empty or in another kind of file stay as written", () => {
  const plain = (t, md = true) => SC.lineParts(t, ["EOL-05"], md).map((x) => (x.b ? `[b:${x.t}]` : x.code ? `[c:${x.t}]` : x.t)).join("");
  assert.equal(plain("EOL-05 checks that both run `scr…"), "EOL-05 checks that both run `scr…", "a line cut inside code");
  assert.equal(plain("**EOL-05 never closed"), "**EOL-05 never closed");
  assert.equal(plain("empty `` and ****"), "empty `` and ****");
  assert.equal(plain("a * b * c and 2**3**4"), "a * b * c and 2[b:3]4", "closed ** always counts, as in the spec pages");
  assert.equal(plain("**EOL-05** in code `x`", false), "**EOL-05** in code `x`", "only Markdown files get formatting");
  assert.deepEqual(SC.lineParts("", ["EOL-05"], true), [{ t: "" }]);
});
test("SC-22 lineParts: markup in a line stays text, in every piece", () => {
  const p = SC.lineParts("**<img src=x onerror=alert(1)>** `<script>EOL-05</script>`", ["EOL-05"], true);
  assert.deepEqual(p.map((x) => x.t), ["<img src=x onerror=alert(1)>", " ", "<script>", "EOL-05", "</script>"], "the page escapes each piece");
});

// ----- SC-22 the IDs in a line, for marking them on the page
test("SC-22 idSpans: the parts join back to the line, and the marked ones are what the matcher counts", () => {
  const ids = ["LNK-03", "LNK-03-1", "A-B_1", "A_B-1", "A.1"];
  for (const line of ["test_LNK_03_1 and LNK-03x and (LNK-03)", "A_B_1 is unclear, A-B_1 is not", "AX1 A.1 LNK-030", "", "no ids"]) {
    const sp = SC.idSpans(line, ids);
    assert.equal(sp.map((p) => p.t).join(""), line, line);
    assert.deepEqual([...new Set(sp.filter((p) => p.id).map((p) => p.id))].sort(), SC.matcher(ids)(line).map((m) => m.id).sort(), line);
  }
  assert.deepEqual(SC.idSpans("test_LNK_03_x", ["LNK-03"]), [{ t: "test_" }, { t: "LNK_03", id: "LNK-03" }, { t: "_x" }]);
  assert.deepEqual(SC.idSpans("x", []), [{ t: "x" }]);
});
test("SC-22 idSpans: every occurrence is marked, also when the matcher counts the line once", () => {
  const sp = SC.idSpans("LNK-03 then LNK_03", ["LNK-03"]);
  assert.deepEqual(sp.filter((p) => p.id).map((p) => p.t), ["LNK-03", "LNK_03"]);
});
test("SC-22 scanTree keeps the words only where they differ from the line, and a kept scan keeps them", async () => {
  const { root } = folder({ "tests/test_a.py": '"""LNK-01 the doc"""\ndef test_LNK_01(): pass\n', "src/notes.txt": "# LNK-01 no language" });
  const sc = await SC.scanTree(root, { ids: ["LNK-01"] });
  const ms = sc.byId.get("LNK-01");
  assert.deepEqual(ms.map((m) => [m.path, m.line, m.clean]), [["src/notes.txt", 1, undefined], ["tests/test_a.py", 1, "LNK-01 the doc"], ["tests/test_a.py", 2, undefined]]);
  const back = SC.unpackScan(JSON.parse(JSON.stringify(SC.packScan({ ...sc, at: 1, limits: SC.LIMITS }))));
  assert.deepEqual(back.byId.get("LNK-01"), ms.map((m) => JSON.parse(JSON.stringify(m))));
  const bad = SC.packScan({ ...sc, at: 1, limits: SC.LIMITS });
  bad.byId[0][1][1].clean = 5;
  assert.equal(SC.unpackScan(bad), null, "words that are not text make the kept scan unusable, as any other damage does");
});

// ----- SC-05 kinds
test("SC-05 kindOf: docs first, then tests, then code", () => {
  const k = SC.kindOf;
  assert.equal(k("docs/plan.txt"), "docs");
  assert.equal(k("README.md"), "docs");
  assert.equal(k("src/notes.rst"), "docs");
  assert.equal(k("src/notes.markdown"), "docs", ".markdown is Markdown, as in isMarkdown");
  assert.equal(k("tests/plan.MARKDOWN"), "docs", "any case, and docs is checked first");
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
test("SC-06 matcher: IDs with many \"-\" over long lines of near misses stay fast", () => {
  const ids = Array.from({ length: 300 }, (_, i) => `A-B-C-D-E-F-G-H-I-J-K-L-${i}`);
  const near = "A_B-C_D-E_F-G_H-I_J-K_L-x ".repeat(400);   // every ID's _ form up to the last part, which never matches
  const t = Date.now();
  const out = SC.matcher(ids)(Array.from({ length: 200 }, () => near).join("\n") + "\nA_B_C_D_E_F_G_H_I_J_K_L_7");
  const ms = Date.now() - t;
  assert.deepEqual(out.map((m) => m.id), ["A-B-C-D-E-F-G-H-I-J-K-L-7"]);
  assert.ok(ms < 3000, `took ${ms} ms`);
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

// ----- seeing the scan: the card chip and the side-list dot (SC-16, SC-17), the scan kept between visits (SC-15)
const T = (path, kind = "test") => ({ path, line: 1, text: "x", kind });

test("SC-16 mentionChip: test files first, then code and docs, joined by dots", () => {
  assert.deepEqual(SC.mentionChip({ test: 2, code: 1, docs: 1 }), { label: "2 test files · 1 code file · 1 doc", tested: true });
  assert.deepEqual(SC.mentionChip({ test: 1, code: 0, docs: 3 }), { label: "1 test file · 3 docs", tested: true });
  assert.deepEqual(SC.mentionChip({ test: 0, code: 2, docs: 0 }), { label: "No test · 2 code files", tested: false });
  assert.deepEqual(SC.mentionChip({ test: 0, code: 0, docs: 0 }), { label: "No test", tested: false });
});

test("SC-17 isTested: true only when a test file mentions one of the IDs", () => {
  const byId = new Map([["A-1", [T("src/a.py", "code"), T("docs/a.md", "docs")]], ["A-2", [T("tests/t.py")]]]);
  assert.equal(SC.isTested(byId, ["A-1"]), false, "code and docs are not tests");
  assert.equal(SC.isTested(byId, ["A-1", "A-2"]), true, "any of the requirement's IDs counts");
  assert.equal(SC.isTested(byId, ["Z-9"]), false);
  assert.equal(SC.isTested(byId, []), false);
  assert.equal(SC.isTested(byId, undefined), false);
});

test("SC-15 packScan and unpackScan: a scan survives the round trip as plain data, marked as saved", () => {
  const sc = { at: 1700000000000, files: 12, bytes: 3456, stopped: "", skippedLarge: 1, unreadable: 2, limits: { files: 10, bytes: 20 },
    byId: new Map([["A-1", [{ path: "tests/t.py", line: 3, text: "A-1 works", kind: "test", extra: "dropped" }]]]) };
  const packed = SC.packScan(sc);
  assert.deepEqual(JSON.parse(JSON.stringify(packed)), packed, "plain data only");
  assert.equal(packed.byId[0][1][0].extra, undefined, "only the known fields are kept");
  const back = SC.unpackScan(packed);
  assert.equal(back.saved, true);
  assert.deepEqual([...back.byId], [["A-1", [{ path: "tests/t.py", line: 3, text: "A-1 works", kind: "test" }]]]);
  assert.deepEqual({ ...back, byId: null }, { at: 1700000000000, files: 12, bytes: 3456, stopped: "", skippedLarge: 1, unreadable: 2, limits: { files: 10, bytes: 20 }, rulesKey: "", byId: null, saved: true });
});

test("SC-15 packScan and unpackScan: a stopped scan keeps its reason, and missing counts read as zero", () => {
  const back = SC.unpackScan(SC.packScan({ at: 1, files: 2, bytes: 3, stopped: "files", limits: SC.LIMITS, byId: new Map() }));
  assert.equal(back.stopped, "files");
  assert.equal(back.skippedLarge, 0);
  assert.equal(back.unreadable, 0);
  const bare = SC.unpackScan({ v: 1, at: 1, files: 0, byId: [] });
  assert.deepEqual({ ...bare, byId: [...bare.byId] }, { at: 1, files: 0, bytes: 0, stopped: "", skippedLarge: 0, unreadable: 0, limits: SC.LIMITS, rulesKey: "", byId: [], saved: true });
});

test("SC-15 unpackScan: anything that does not look like a saved scan is dropped, not half used", () => {
  const good = SC.packScan({ at: 1, files: 1, bytes: 1, byId: new Map([["A-1", [T("tests/t.py")]]]) });
  const bad = [
    undefined, null, "scan", 42, {}, [],
    { ...good, v: 2 },                               // a later format
    { ...good, at: "yesterday" }, { ...good, at: NaN }, { ...good, files: undefined },
    { ...good, byId: {} },                           // not a list
    { ...good, byId: [["A-1"]] },                    // no mentions
    { ...good, byId: [[7, []]] },                    // ID not text
    { ...good, byId: [["A-1", [{ path: "t.py", line: "1", text: "x", kind: "test" }]]] },
    { ...good, byId: [["A-1", [{ path: "t.py", line: 1, text: "x", kind: "secret" }]]] },
    { ...good, byId: [["A-1", [{ path: null, line: 1, text: "x", kind: "test" }]]] },
    { ...good, byId: [["A-1", [{ path: "t.py", line: 1, kind: "test" }]]] },
    { ...good, byId: [["A-1", [null]]] },
    { ...good, byId: ["A-1"] },
  ];
  for (const b of bad) assert.equal(SC.unpackScan(b), null, JSON.stringify(b));
  assert.ok(SC.unpackScan(good));
});

// ----- SC-23 the reader's additions from Settings: more that counts as a test, more folders to skip
test("SC-23 scanRules: folders, folders from the top and file names, each kept as written", () => {
  const r = SC.scanRules("e2e/\n src/IT/ \n*Tests.cs\nfoo_?.rb\n\n", "generated\nweb/vendor/\n");
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.tests.map((t) => t.src), ["e2e/", "src/IT/", "*Tests.cs", "foo_?.rb"]);
  assert.deepEqual(r.skip.map((x) => x.src), ["generated/", "web/vendor/"]);
  assert.ok(r.key, "rules give a key");
});
test("SC-23 scanRules: no lines, an empty list or nothing at all give no rules and an empty key", () => {
  for (const v of [undefined, "", "  \n ", []]) {
    const r = SC.scanRules(v, v);
    assert.deepEqual([r.tests, r.skip, r.errors, r.key], [[], [], [], ""], JSON.stringify(v));
  }
});
test("SC-23 scanRules: takes a list as saved in Settings and gives the same key as the text", () => {
  assert.equal(SC.scanRules(["e2e/", "*Tests.cs"], ["generated/"]).key, SC.scanRules("e2e/\n*Tests.cs", "generated").key);
});
test("SC-23 scanRules: a leading / or ./ means from the top only, as in .gitignore; backslashes read as /", () => {
  const r = SC.scanRules("./e2e/\n/qa/\n/src\\it\\\nwide/", "./gen\n/web\\vendor\\\nout");
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.tests.map((t) => t.src), ["/e2e/", "/qa/", "src/it/", "wide/"]);
  assert.deepEqual(r.skip.map((x) => x.src), ["/gen/", "web/vendor/", "out/"]);
  assert.equal(SC.kindOf("qa/a.js", r), "test");
  assert.equal(SC.kindOf("web/qa/a.js", r), "code", "/qa/ is the top folder only");
  assert.equal(SC.kindOf("web/wide/a.js", r), "test", "wide/ is any folder");
  assert.equal(SC.scanRules("/x.cs", "").errors.length, 1, "a file name has no folder to start from");
});
test("SC-23 scanRules: the key changes with every rule, so a scan made by other rules can be told apart", () => {
  const keys = ["e2e/", "e2e/\nqa/", "qa/"].map((t) => SC.scanRules(t, "").key);
  keys.push(SC.scanRules("", "e2e").key);
  assert.equal(new Set(keys).size, keys.length);
});
test("SC-23 scanRules: says what is wrong with a line, and keeps the good ones", () => {
  const r = SC.scanRules("e2e/\nsrc/*/\nsrc/x.cs\n../up/\n./\n", "gen*\n..\na/../b\nok");
  assert.deepEqual(r.tests.map((t) => t.src), ["e2e/"]);
  assert.deepEqual(r.skip.map((x) => x.src), ["ok/"]);
  assert.equal(r.errors.length, 7, r.errors.join("\n"));
  assert.match(r.errors[0], /"src\/\*\/": a folder takes no \* or \?/);
  assert.match(r.errors[1], /"src\/x\.cs": end a folder with \//);
  assert.match(r.errors[2], /"\.\.\/up\/" is not a folder or file name inside the scanned folder/);
  assert.match(r.errors[4], /"gen\*": a folder to skip takes no \* or \?/);
});
test("SC-23 kindOf: a folder anywhere, a folder from the top, a file name with * and ?", () => {
  const r = SC.scanRules("e2e/\nsrc/it/\n*Tests.cs\nchk_?.rb", "");
  assert.equal(SC.kindOf("web/e2e/login.js", r), "test");
  assert.equal(SC.kindOf("E2E/login.js", r), "test", "folders match in any case, as the built-in ones do");
  assert.equal(SC.kindOf("src/it/deep/a.py", r), "test");
  assert.equal(SC.kindOf("lib/src/it/a.py", r), "code", "a folder from the top only matches there");
  assert.equal(SC.kindOf("src/item/a.py", r), "code", "a whole folder name, not a prefix");
  assert.equal(SC.kindOf("App/LinkTests.cs", r), "test");
  assert.equal(SC.kindOf("App/LinkTests.cs.bak", r), "code", "the whole file name");
  assert.equal(SC.kindOf("lib/chk_a.rb", r), "test");
  assert.equal(SC.kindOf("lib/chk_ab.rb", r), "code", "? is one character");
  assert.equal(SC.kindOf("e2e.js", r), "code", "a folder rule does not match a file");
});
test("SC-23 kindOf: without additions nothing changes, and the built-in rules still apply with them", () => {
  const r = SC.scanRules("e2e/", "");
  for (const p of ["tests/a.py", "src/a.test.js", "docs/a.md", "README.md", "src/a.py", "web/e2e/a.js"]) {
    assert.equal(SC.kindOf(p), SC.kindOf(p, SC.scanRules()), p);
  }
  assert.equal(SC.kindOf("tests/a.py", r), "test");
  assert.equal(SC.kindOf("docs/a.md", r), "docs");
  assert.equal(SC.kindOf("src/a.py", r), "code");
});
test("SC-23 kindOf: an addition wins over the docs rule", () => {
  const r = SC.scanRules("docs/examples/\n*.feature.md", "");
  assert.equal(SC.kindOf("docs/examples/check.py", r), "test");
  assert.equal(SC.kindOf("specs/links.feature.md", r), "test");
  assert.equal(SC.kindOf("docs/guide.md", r), "docs");
});
test("SC-23 kindOf: characters a regular expression would read are taken as written", () => {
  const r = SC.scanRules("a+b.(x).js", "");
  assert.equal(SC.kindOf("src/a+b.(x).js", r), "test");
  assert.equal(SC.kindOf("src/aab.xx.js", r), "code");
});
test("SC-23 testRule, testSteps and noTestHint name the additions, and every name they list is one kindOf counts", () => {
  const r = SC.scanRules("e2e/\nsrc/it/\n*Tests.cs", "");
  const rule = SC.testRule(r), m = rule.match(/Keep the test under (.+?), or name the file (.+?)\. Markdown/);
  assert.ok(m, rule);
  const list = (t) => t.replace(/ or /g, ", ").split(", ");
  assert.ok(list(m[1]).includes("e2e/") && list(m[1]).includes("src/it/"), m[1]);
  assert.ok(list(m[2]).includes("*Tests.cs"), m[2]);
  for (const d of list(m[1])) assert.equal(SC.kindOf(`${d}x.py`, r), "test", d);
  for (const n of list(m[2])) assert.equal(SC.kindOf(`lib/${n.replace(/\*/g, "links")}`, r), "test", n);
  assert.ok(SC.testSteps(["LNK-01"], r).join(" ").includes("*Tests.cs"));
  assert.ok(SC.noTestHint(["LNK-01"], r).includes("e2e/"));
  assert.equal(SC.testRule(), SC.testRule(SC.scanRules()), "no additions: the built-in rule");
  assert.ok(!SC.testRule().includes("e2e/"));
});
test("SC-23 scanTree: /name skips the top folder only", async () => {
  const { root } = folder({ "generated/a.py": "LNK-01", "lib/generated/b.py": "LNK-01" });
  const res = await SC.scanTree(root, { ids: ["LNK-01"], rules: SC.scanRules("", "/generated") });
  assert.deepEqual(res.byId.get("LNK-01").map((m) => m.path), ["lib/generated/b.py"]);
});
test("SC-23 scanTree: counts the additions as tests, skips the folders given, and keeps the rules' key", async () => {
  const { root, reads } = folder({
    "e2e/login.spec_x.js": "LNK-01",
    "App/LinkTests.cs": "LNK-02",
    "src/links.py": "LNK-01 LNK-02",
    "generated/client.py": "LNK-01",
    "web/vendor/lib.js": "LNK-01",
    "lib/web/vendor/own.js": "LNK-02",
  });
  const rules = SC.scanRules("e2e/\n*Tests.cs", "generated\nweb/vendor");
  const res = await SC.scanTree(root, { ids: ["LNK-01", "LNK-02"], rules });
  const kinds = (id) => res.byId.get(id).map((m) => `${m.path}:${m.kind}`).sort();
  assert.deepEqual(kinds("LNK-01"), ["e2e/login.spec_x.js:test", "src/links.py:code"]);
  assert.deepEqual(kinds("LNK-02"), ["App/LinkTests.cs:test", "lib/web/vendor/own.js:code", "src/links.py:code"], "a folder from the top is skipped only there");
  for (const p of reads) assert.ok(!/^generated\/|^web\/vendor\//.test(p), `read ${p}`);
  assert.equal(res.rulesKey, rules.key);
  const plain = await SC.scanTree(root, { ids: ["LNK-01"] });
  assert.equal(plain.rulesKey, "");
  assert.equal(plain.byId.get("LNK-01").find((m) => m.path === "e2e/login.spec_x.js").kind, "code", "without the rule it is code");
  assert.ok(plain.byId.get("LNK-01").some((m) => m.path === "generated/client.py"), "without the rule the folder is read");
});
test("SC-23 packScan and unpackScan keep the rules' key; an odd one reads as none", () => {
  const sc = { at: 1, files: 1, bytes: 1, limits: SC.LIMITS, rulesKey: SC.scanRules("e2e/", "").key, byId: new Map() };
  assert.equal(SC.unpackScan(SC.packScan(sc)).rulesKey, sc.rulesKey);
  assert.equal(SC.unpackScan({ ...SC.packScan(sc), rulesKey: 5 }).rulesKey, "");
});
