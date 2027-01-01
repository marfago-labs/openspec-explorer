// MD-01..MD-04 the Markdown pieces the viewer builds its pages from: inline code and bold, and GitHub tables.
// The HTML itself (escaping, classes) is checked in the browser, in markdown-tables.feature.
const test = require("node:test"), assert = require("node:assert/strict");
const L = require("../../app/js/logic.js");

const kinds = (s) => L.mdInlineParts(s).map((p) => [p.kind, p.text]);
const table = (md, i = 0) => L.mdTable(md.split("\n"), i);

// ---------- MD-01 inline pieces ----------

test("mdInlineParts: plain text, code and bold", () => {
  assert.deepEqual(kinds("plain"), [["text", "plain"]]);
  assert.deepEqual(kinds("a `x` b"), [["text", "a "], ["code", "x"], ["text", " b"]]);
  assert.deepEqual(kinds("a **b** c"), [["text", "a "], ["bold", "b"], ["text", " c"]]);
  assert.deepEqual(kinds(""), []);
});

test("mdInlineParts: bold may hold code, and the bold text splits again into its code", () => {
  const p = kinds("**Each code is checked with `isValid()`, before it is stored,** so");
  assert.deepEqual(p, [["bold", "Each code is checked with `isValid()`, before it is stored,"], ["text", " so"]]);
  assert.deepEqual(kinds(p[0][1]), [["text", "Each code is checked with "], ["code", "isValid()"], ["text", ", before it is stored,"]]);
  assert.deepEqual(kinds("**The link is stored as JSON with its `code`.**"), [["bold", "The link is stored as JSON with its `code`."]]);
  assert.deepEqual(kinds("**`x`**"), [["bold", "`x`"]]);
  assert.deepEqual(kinds("**`a*b` and `c`**"), [["bold", "`a*b` and `c`"]], "a * inside a code span does not end the bold");
});

test("mdInlineParts: a code span binds tighter than bold, as on GitHub", () => {
  assert.deepEqual(kinds("`**not bold**`"), [["code", "**not bold**"]]);
  assert.deepEqual(kinds("**a `b** c`"), [["text", "**a "], ["code", "b** c"]]);
  assert.deepEqual(kinds("`a` **b** `c`"), [["code", "a"], ["text", " "], ["bold", "b"], ["text", " "], ["code", "c"]]);
});

test("mdInlineParts: a backtick with no partner is only a character, in or out of bold", () => {
  assert.deepEqual(kinds("it's a ` tick"), [["text", "it's a ` tick"]]);
  assert.deepEqual(kinds("**it's `odd**"), [["bold", "it's `odd"]]);
  assert.deepEqual(kinds("**a `b` c ` d**"), [["bold", "a `b` c ` d"]]);
});

test("mdInlineParts: what is not bold stays text", () => {
  assert.deepEqual(kinds("****"), [["text", "****"]]);
  assert.deepEqual(kinds("**a*b**"), [["text", "**a*b**"]], "a single * is never inside bold, as before");
  assert.deepEqual(kinds("**open only"), [["text", "**open only"]]);
  assert.deepEqual(kinds("**a*b** and **c**"), [["text", "**a*b** and "], ["bold", "c"]], "only what the pattern matched is bold");
  assert.deepEqual(kinds("a * b * c"), [["text", "a * b * c"]]);
  assert.deepEqual(kinds("** spaced **"), [["text", "** spaced **"]], "no bold that opens before a space or closes after one");
  assert.deepEqual(kinds("**a **"), [["text", "**a **"]]);
  assert.deepEqual(kinds("** a**"), [["text", "** a**"]]);
  assert.deepEqual(kinds("**a b**"), [["bold", "a b"]], "spaces inside are fine");
});

test("mdInlineParts: an empty code span, and text that only looks like markup", () => {
  assert.deepEqual(kinds("``"), [["code", ""]]);
  assert.deepEqual(kinds("<b>x</b> & <script>"), [["text", "<b>x</b> & <script>"]], "HTML is text; the page escapes it");
});

test("mdInlineParts: the pieces always add back up to the line", () => {
  const lines = ["**a `b` c**", "**a `b** c`", "`x` y **z** `", "** ** `` ` **`*`**", "a | b `c|d` e", "\\*\\*x\\*\\*"];
  for (const s of lines) {
    const back = L.mdInlineParts(s).map((p) => (p.kind === "code" ? "`" + p.text + "`" : p.kind === "bold" ? "**" + p.text + "**" : p.text)).join("");
    assert.equal(back, s, s);
  }
});

test("mdInlineParts: long hostile lines finish quickly", () => {
  const hostile = ["**a".repeat(20000), "`".repeat(40000), "**`".repeat(15000), "** `x` ".repeat(8000) + "*", "*".repeat(50000)];
  for (const s of hostile) {
    const t0 = Date.now();
    L.mdInlineParts(s);
    assert.ok(Date.now() - t0 < 1000, `took ${Date.now() - t0} ms on ${s.slice(0, 12)}…`);
  }
});

// ---------- MD-02 cells ----------

test("mdCells: the outer pipes are dropped and cells are trimmed", () => {
  assert.deepEqual(L.mdCells("| a | b |"), ["a", "b"]);
  assert.deepEqual(L.mdCells("a | b"), ["a", "b"]);
  assert.deepEqual(L.mdCells("  |a|b|  "), ["a", "b"]);
  assert.deepEqual(L.mdCells("| a |"), ["a"]);
  assert.deepEqual(L.mdCells("| | |"), ["", ""]);
  assert.deepEqual(L.mdCells("|"), [""]);
});

test("mdCells: \\| is a pipe in the cell; a pipe in a code span splits, as on GitHub", () => {
  assert.deepEqual(L.mdCells("| a \\| b | c |"), ["a | b", "c"]);
  assert.deepEqual(L.mdCells("| `a|b` | c |"), ["`a", "b`", "c"]);
  assert.deepEqual(L.mdCells("| `a\\|b` | c |"), ["`a|b`", "c"]);
  assert.deepEqual(L.mdCells("| a \\|"), ["a |"], "an escaped pipe at the end is kept, not dropped as the outer pipe");
  assert.deepEqual(L.mdCells("| a \\\\|"), ["a \\\\"], "an escaped backslash before the last pipe: the pipe is the outer one");
});

test("mdCells: other backslashes are kept as written", () => {
  assert.deepEqual(L.mdCells("| C:\\dir | \\* |"), ["C:\\dir", "\\*"]);
  assert.deepEqual(L.mdCells("| a\\ |"), ["a\\"]);
});

// ---------- MD-03 the delimiter row ----------

test("mdAlign: dashes with optional colons give the alignment of each column", () => {
  assert.deepEqual(L.mdAlign("|---|---|---|"), ["", "", ""]);
  assert.deepEqual(L.mdAlign("| :--- | :---: | ---: |"), ["left", "center", "right"]);
  assert.deepEqual(L.mdAlign("-|-"), ["", ""]);
  assert.deepEqual(L.mdAlign("|:-:|"), ["center"]);
});

test("mdAlign: anything else is not a delimiter row", () => {
  for (const s of ["---", "- - -", "| a |", "|---|x|", "| :: |", "|  |", "| -:- |", "", "| --- | --- foo |", "***|***"]) assert.equal(L.mdAlign(s), null, s);
});

// ---------- MD-04 tables ----------

test("mdTable: a header, a delimiter row and the rows up to a blank line", () => {
  const md = "| Table | Columns |\n|---|---|\n| `links` | `code` (text) |\n| `visits` | `at` |\n\nafter";
  assert.deepEqual(table(md), { head: ["Table", "Columns"], align: ["", ""], rows: [["`links`", "`code` (text)"], ["`visits`", "`at`"]], next: 4 });
});

test("mdTable: a design's table with long cells full of code reads as one table", () => {
  const md = [
    "| Table | Columns | Keys and indexes |",
    "|---|---|---|",
    "| `links` | `code` (text), `target` (URL), `state` (`active`, `expired`) | primary key `code`; checks on `hits >= 0` |",
    "| `visits` | `code`, `at` | a foreign key to `links` with `ON DELETE CASCADE` |",
    "",
    "- **The code is unique.** It never repeats.",
  ].join("\n");
  const t = table(md);
  assert.equal(t.rows.length, 2);
  assert.equal(t.rows[0][2], "primary key `code`; checks on `hits >= 0`");
  assert.equal(t.next, 4);
});

test("mdTable: a short row gets empty cells and a long row loses its extra cells", () => {
  const t = table("| a | b | c |\n|---|---|---|\n| 1 |\n| 1 | 2 | 3 | 4 | 5 |");
  assert.deepEqual(t.rows, [["1", "", ""], ["1", "2", "3"]]);
});

test("mdTable: a header alone, with no rows, is still a table", () => {
  assert.deepEqual(table("| a | b |\n|---|---|"), { head: ["a", "b"], align: ["", ""], rows: [], next: 2 });
});

test("mdTable: the table ends at a line with no pipe, a heading or a code fence", () => {
  assert.equal(table("| a |\n|---|\n| 1 |\nplain text\n| 2 |").next, 3);
  assert.equal(table("| a |\n|---|\n| 1 |\n## Next | part\n| 2 |").next, 3);
  assert.equal(table("| a |\n|---|\n| 1 |\n```\n| 2 |").next, 3);
  assert.equal(table("| a |\n|---|\n| 1 |\n   \n| 2 |").next, 3, "a line of spaces is blank");
});

test("mdTable: no table when the delimiter row is missing, wrong, or has another number of cells", () => {
  assert.equal(table("| a | b |\n| c | d |"), null);
  assert.equal(table("| a | b |\n|---|"), null, "GitHub needs as many delimiter cells as header cells");
  assert.equal(table("| a |\n|---|---|"), null);
  assert.equal(table("a | b\n---"), null, "a lone --- is a rule, not a delimiter row");
  assert.equal(table("Title\n|---|"), null, "the header needs a pipe");
  assert.equal(table("| a |"), null, "nothing after the header");
});

test("mdTable: as on GitHub, a header of dashes over a delimiter row is a table with the header ---", () => {
  assert.deepEqual(table("|---|\n|---|"), { head: ["---"], align: [""], rows: [], next: 2 });
});

test("mdTable: it starts only at the line asked for, and never past the end", () => {
  const lines = ["text", "| a |", "|---|", "| 1 |"];
  assert.equal(L.mdTable(lines, 0), null);
  assert.deepEqual(L.mdTable(lines, 1).rows, [["1"]]);
  assert.equal(L.mdTable(lines, 3), null);
  assert.equal(L.mdTable(lines, 9), null);
  assert.equal(L.mdTable([], 0), null);
});

test("mdTable: a header row whose cells hold HTML keeps it as text for the page to escape", () => {
  const t = table('| <script>alert(1)</script> | <img src=x onerror=alert(1)> |\n|:-:|---:|\n| "quoted" | a&b |');
  assert.deepEqual(t.head, ["<script>alert(1)</script>", "<img src=x onerror=alert(1)>"]);
  assert.deepEqual(t.align, ["center", "right"]);
  assert.deepEqual(t.rows, [['"quoted"', "a&b"]]);
});

test("mdTable: a large table and a very wide row are read quickly", () => {
  const big = ["| a | b | c |", "|---|---|---|", ...Array.from({ length: 20000 }, (_, i) => `| ${i} | \`x\` | y \\| z |`)];
  let t0 = Date.now();
  const t = L.mdTable(big, 0);
  assert.equal(t.rows.length, 20000);
  assert.ok(Date.now() - t0 < 1500, `${Date.now() - t0} ms`);
  const wide = "|" + " c |".repeat(5000);
  t0 = Date.now();
  const w = L.mdTable([wide, "|" + "---|".repeat(5000), wide], 0);
  assert.equal(w.head.length, 5000);
  assert.ok(Date.now() - t0 < 1500, `${Date.now() - t0} ms`);
});
