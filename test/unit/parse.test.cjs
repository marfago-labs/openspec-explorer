const test = require("node:test"), assert = require("node:assert/strict");
const P = require("../../app/js/parse.js");
const { req, spec, delta, proposal, tasks, index } = require("../helpers.cjs");

test.afterEach(() => P.configure());   // settings tests must not leak into the next one

test("splitId: reads one or several IDs at the start of a title", () => {
  assert.deepEqual(P.splitId("REQ-12 A link redirects"), { ids: ["REQ-12"], name: "A link redirects" });
  assert.deepEqual(P.splitId("REQ-1 REQ-2 Shared rule"), { ids: ["REQ-1", "REQ-2"], name: "Shared rule" });
});
test("splitId: ADR IDs are not built in, and the suggested pattern reads them once added", () => {
  assert.deepEqual(P.DEFAULTS.ids, ["[A-Z][A-Z0-9]{1,5}-\\d+"], "only the generic PREFIX-number style is on by default");
  assert.deepEqual(P.splitId("ADR 0021 Record decisions").ids, []);
  P.configure({ ids: [...P.DEFAULTS.ids, ...P.SUGGESTED_IDS.map((x) => x.src)] });
  assert.deepEqual(P.splitId("ADR 0021 Record decisions"), { ids: ["ADR 0021"], name: "Record decisions" });
  assert.deepEqual(P.SUGGESTED_IDS.map((x) => x.example), ["ADR 0021"], "ADR is the only style offered");
  P.configure({ ids: [...P.DEFAULTS.ids, "Matrix rows? \\d+(?:\\s*[-,]\\s*\\d+)*"] });
  assert.deepEqual(P.splitId("Matrix rows 1-2 Both rows"), { ids: ["Matrix rows 1-2"], name: "Both rows" }, "a pattern of the team's own, with spaces");
  for (const x of P.SUGGESTED_IDS) assert.ok(new RegExp("^(?:" + x.src + ")$").test(x.example), x.example + " matches its own pattern");
});
test("splitId: a title without an ID, or made only of an ID, keeps its full text", () => {
  assert.deepEqual(P.splitId("A plain title"), { ids: [], name: "A plain title" });
  assert.deepEqual(P.splitId("REQ-7"), { ids: [], name: "REQ-7" });
});
test("splitId: an ID in the middle of a title is not an ID", () => {
  assert.deepEqual(P.splitId("See REQ-1 for more").ids, []);
});
test("configure: custom patterns replace the defaults, and an empty list turns IDs off", () => {
  P.configure({ ids: ["TKT#\\d+"] });
  assert.deepEqual(P.splitId("TKT#9 Thing").ids, ["TKT#9"]);
  assert.deepEqual(P.splitId("REQ-1 Thing").ids, []);
  P.configure({ ids: [] });
  assert.deepEqual(P.splitId("REQ-1 Thing").ids, []);
});

test("showStep / storeStep: a step reads as plain text in the form and is stored back in markdown", () => {
  assert.equal(P.showStep("- **GIVEN** a thing"), "GIVEN a thing");
  assert.equal(P.storeStep("WHEN it happens"), "- **WHEN** it happens");
  assert.equal(P.storeStep(P.showStep("- **AND** more")), "- **AND** more");
  assert.equal(P.storeStep("free text"), "free text");   // not a step: left alone
});

test("parseSpec: title, purpose, requirements with body and scenarios", () => {
  const p = P.parseSpec(spec("links", [req("LNK-01 Redirect", { scenarios: [["Open", ["GIVEN a", "WHEN b", "THEN c"]], ["Gone", ["GIVEN x", "THEN y"]]] })]));
  assert.equal(p.title, "links Specification");
  assert.equal(p.purpose, "Purpose text.");
  assert.equal(p.reqs.length, 1);
  const r = p.reqs[0];
  assert.deepEqual([r.ids, r.name, r.kind], [["LNK-01"], "Redirect", null]);
  assert.equal(r.body, "The system SHALL do it.");
  assert.deepEqual(r.scenarios.map((s) => [s.title, s.steps.length]), [["Open", 3], ["Gone", 2]]);
});
test("parseSpec: delta sections give each requirement its kind", () => {
  const p = P.parseSpec("# d\n\n" + delta({ ADDED: [req("A new")], MODIFIED: [req("An old")], REMOVED: [req("A gone")] }));
  assert.deepEqual(p.reqs.map((r) => r.kind), ["ADDED", "MODIFIED", "REMOVED"]);
});
test("parseSpec: remembers the line ending of the file", () => {
  assert.equal(P.parseSpec("# s\r\n\r\n### Requirement: A\r\nBody\r\n").eol, "\r\n");
  assert.equal(P.parseSpec("# s\n").eol, "\n");
});
test("parseSpec: a file with no requirements parses to none", () => {
  assert.equal(P.parseSpec("").reqs.length, 0);
  assert.equal(P.parseSpec("# only a title\n").reqs.length, 0);
});

test("spliceReq: rewriting a requirement with itself changes nothing", () => {
  const text = spec("s", [req("A"), req("B"), req("C")]);
  const p = P.parseSpec(text);
  p.reqs.forEach((r, i) => assert.equal(P.spliceReq(text, i, r), text));
});
test("spliceReq: changes only the requirement asked for", () => {
  const text = spec("s", [req("A"), req("B")]);
  const p = P.parseSpec(text);
  const out = P.spliceReq(text, 0, { ...p.reqs[0], title: "A renamed" });
  assert.match(out, /### Requirement: A renamed/);
  assert.equal(out.split("### Requirement: B")[1], text.split("### Requirement: B")[1]);   // B untouched
});
test("spliceReq: appends when the index is past the last requirement", () => {
  const text = spec("s", [req("A")]);
  const out = P.spliceReq(text, 5, { title: "Z", body: "The system SHALL.", scenarios: [] });
  assert.deepEqual(P.parseSpec(out).reqs.map((r) => r.title), ["A", "Z"]);
});
test("spliceReq: keeps CRLF line endings", () => {
  const text = spec("s", [req("A"), req("B")]).replace(/\n/g, "\r\n");
  const p = P.parseSpec(text);
  const out = P.spliceReq(text, 1, p.reqs[1]);
  assert.equal(out, text);
  assert.ok(!/[^\r]\n/.test(out));
});

test("section and firstPara", () => {
  const md = "## Why\nFirst line\nsecond line\n\nNext para\n\n## What\nOther\n";
  assert.equal(P.section(md, "Why"), "First line\nsecond line\n\nNext para");
  assert.equal(P.section(md, "why"), P.section(md, "Why"));   // case does not matter
  assert.equal(P.section(md, "Missing"), "");
  assert.equal(P.firstPara(P.section(md, "Why")), "First line second line");
});

test("parseTasks: groups, counts, uppercase X, and tasks before any heading", () => {
  const t = P.parseTasks("- [x] loose\n\n## 1. Build\n- [ ] one\n- [X] two\n  - [x] nested\n\n## 2. Empty\n");
  assert.deepEqual([t.total, t.done], [4, 3]);
  assert.deepEqual(t.groups.map((g) => [g.title, g.items.length]), [["Tasks", 1], ["1. Build", 3]]);   // empty group dropped
  assert.deepEqual(P.parseTasks("").groups, []);
  assert.deepEqual(P.parseTasks(undefined), { groups: [], done: 0, total: 0 });
});

test("capabilities: declared specs and 'later' bullets", () => {
  const c = P.capabilities(proposal({ declared: ["links", "stats"], later: ["Job pickup", "Alarms"] }));
  assert.deepEqual(c.declared.map((d) => [d.name, d.kind]), [["links", "new"], ["stats", "new"]]);
  assert.deepEqual(c.later, ["Job pickup", "Alarms"]);
});
test("capabilities: modified capabilities are labelled, and a proposal with none gives none", () => {
  const md = "## Capabilities\n\n### Modified Capabilities\n\n- `links`: changes\n";
  assert.equal(P.capabilities(md).declared[0].kind, "modified");
  assert.deepEqual(P.capabilities("## Why\nx\n"), { declared: [], later: [] });
});
test("capabilities: the 'later' line comes from settings", () => {
  const md = "## Capabilities\n\nTo do next:\n\n- Thing\n";
  assert.deepEqual(P.capabilities(md).later, []);
  P.configure({ later: "^\\s*To do next:\\s*$" });
  assert.deepEqual(P.capabilities(md).later, ["Thing"]);
});

const baseFolder = () => ({
  "specs/links/spec.md": spec("links", [req("LNK-01 Redirect"), req("LNK-02 Expire")]),
  "changes/add-stats/.openspec.yaml": "schema: spec-driven\ncreated: 2026-12-10\n",
  "changes/add-stats/proposal.md": proposal({ declared: ["stats", "links", "ghost"], later: ["More"] }),
  "changes/add-stats/tasks.md": tasks(1, 3),
  "changes/add-stats/specs/stats/spec.md": "# d\n\n" + delta({ ADDED: [req("ST-01 Count")] }),
  "changes/add-stats/specs/links/spec.md": "# d\n\n" + delta({ MODIFIED: [req("LNK-02 Expire")] }),
  "changes/archive/2026-12-01-old/proposal.md": proposal(),
  "changes/archive/2026-12-01-old/tasks.md": tasks(2, 2),
  "changes/archive/2026-12-01-old/specs/links/spec.md": "# d\n\n" + delta({ ADDED: [req("LNK-01 Redirect")] }),
  "config.yaml": "schema: spec-driven\n",
});

test("buildIndex: capabilities, changes and the scope of every requirement", () => {
  const idx = index(baseFolder());
  assert.deepEqual([...idx.caps.keys()], ["links"]);
  assert.deepEqual([...idx.changes.keys()].sort(), ["2026-12-01-old", "add-stats"]);
  const scopes = Object.fromEntries(["current", "flight", "archive"].map((s) => [s, idx.reqs.filter((r) => r.scope === s).length]));
  assert.deepEqual(scopes, { current: 2, flight: 2, archive: 1 });
  assert.deepEqual(idx.other, ["config.yaml"]);
});
test("buildIndex: a change knows its dates, tasks, why and archive state", () => {
  const idx = index(baseFolder()), c = idx.changes.get("add-stats"), old = idx.changes.get("2026-12-01-old");
  assert.equal(c.created, "2026-12-10");
  assert.deepEqual([c.tasks.done, c.tasks.total, c.archived, c.why], [1, 3, false, "Because."]);
  assert.deepEqual([old.archived, old.tasks.done, old.tasks.total], [true, 2, 2]);
});
test("buildIndex: 'later' items count only for changes still in progress", () => {
  const idx = index(baseFolder());
  assert.deepEqual(idx.changes.get("add-stats").later, ["More"]);
  assert.deepEqual(idx.changes.get("2026-12-01-old").later, []);
});
test("buildIndex: each spec of a change is planned, drafting or merged", () => {
  const specs = Object.fromEntries(index(baseFolder()).changes.get("add-stats").specs.map((s) => [s.name, s.state]));
  assert.deepEqual(specs, { stats: "drafting", links: "drafting", ghost: "planned" });
  const old = index(baseFolder()).changes.get("2026-12-01-old").specs;
  assert.deepEqual(old.map((s) => s.state), ["merged"]);   // archived: what it shipped is in the specs
});
test("buildIndex: an open change that declares an existing spec but has no delta for it has not written it (planned)", () => {
  const f = baseFolder(); delete f["changes/add-stats/specs/links/spec.md"];
  assert.equal(index(f).changes.get("add-stats").specs.find((s) => s.name === "links").state, "planned");
});
test("buildIndex: an archived change that declares an existing spec and kept no delta counts as merged", () => {
  const f = { "specs/links/spec.md": spec("links", [req("A")]), "changes/archive/2026-01-01-old/proposal.md": proposal({ declared: ["links"] }) };
  assert.equal(index(f).changes.get("2026-01-01-old").specs[0].state, "merged");
});
test("buildIndex: counts added, modified and removed per spec", () => {
  const s = index(baseFolder()).changes.get("add-stats").specs.find((x) => x.name === "links");
  assert.deepEqual([s.added, s.modified, s.removed, s.total], [0, 1, 0, 1]);
});
test("buildIndex: a current requirement lists the changes that touched it", () => {
  const idx = index(baseFolder());
  const expire = idx.reqs.find((r) => r.scope === "current" && r.name === "Expire");
  assert.ok(expire.touchedBy.length >= 1);
});
test("buildIndex: an empty folder gives an empty index", () => {
  const idx = index({});
  assert.deepEqual([idx.caps.size, idx.changes.size, idx.reqs.length, idx.other.length], [0, 0, 0, 0]);
});
test("buildIndex: a change with no proposal, tasks or created date does not throw", () => {
  const c = index({ "changes/bare/design.md": "# d" }).changes.get("bare");
  assert.deepEqual([c.tasks.total, c.created, c.why, c.specs.length], [0, "", "", 0]);
});

// ---------- review fixes ----------
test("parseSpec: a heading or a '#' line inside a code fence stays inside the requirement", () => {
  const fenced = "# s\n\n## Requirements\n### Requirement: Real\nBody\n\n```\n### Requirement: Fake\n```\n";
  assert.deepEqual(P.parseSpec(fenced).reqs.map((r) => r.title), ["Real"]);
  const text = spec("x", [["### Requirement: Install", "Run it:", "", "```sh", "# install", "make", "```", "", "#### Scenario: Works", "- **WHEN** run", "- **THEN** done"].join("\n")]);
  const r = P.parseSpec(text).reqs[0];
  assert.ok(r.body.includes("# install") && r.body.includes("make"));
  assert.equal(r.scenarios.length, 1);
});
test("a new requirement in a delta goes under ADDED, not under the last section", () => {
  const text = "## ADDED Requirements\n" + req("One") + "\n\n## MODIFIED Requirements\n" + req("Two") + "\n\n## REMOVED Requirements\n" + req("Three") + "\n";
  const out = P.parseSpec(P.spliceReq(text, 3, { title: "Four", body: "The system SHALL.", scenarios: [] }));
  assert.deepEqual(out.reqs.map((r) => [r.title, r.kind]), [["One", "ADDED"], ["Four", "ADDED"], ["Two", "MODIFIED"], ["Three", "REMOVED"]]);
});
test("a new requirement in a delta without an ADDED section gets one", () => {
  const text = "## MODIFIED Requirements\n" + req("Two") + "\n";
  const out = P.parseSpec(P.spliceReq(text, 1, { title: "Four", body: "The system SHALL.", scenarios: [] }));
  assert.deepEqual(out.reqs.map((r) => [r.title, r.kind]), [["Two", "MODIFIED"], ["Four", "ADDED"]]);
});
test("a new requirement in a main spec is appended as before", () => {
  const out = P.parseSpec(P.spliceReq(spec("x", [req("One")]), 1, { title: "Two", body: "The system SHALL.", scenarios: [] }));
  assert.deepEqual(out.reqs.map((r) => [r.title, r.kind]), [["One", null], ["Two", null]]);
});
test("created: only a date is kept, anything else is dropped", () => {
  const c = (yaml) => index({ "changes/x/.openspec.yaml": yaml, "changes/x/proposal.md": "## Why\nx\n" }).changes.get("x").created;
  assert.equal(c("schema: spec-driven\ncreated: 2026-12-18\n"), "2026-12-18");
  assert.equal(c("created: '2026-12-18'\n"), "2026-12-18");
  assert.equal(c("created: <img/src/onerror=alert(1)>\n"), "");
  assert.equal(c("created: 2026-12-18T10:00:00Z\n"), "2026-12-18");
});
test("newReqIndex: where an appended requirement lands, also when its title repeats another", () => {
  const delta3 = "## ADDED Requirements\n" + req("One") + "\n\n## MODIFIED Requirements\n" + req("Two") + "\n\n## REMOVED Requirements\n" + req("Three") + "\n";
  assert.equal(P.newReqIndex(delta3), 1);
  const out = P.parseSpec(P.spliceReq(delta3, 3, { title: "Two", body: "The system SHALL.", scenarios: [] }));
  assert.deepEqual(out.reqs.map((r) => [r.title, r.kind]), [["One", "ADDED"], ["Two", "ADDED"], ["Two", "MODIFIED"], ["Three", "REMOVED"]]);
  assert.equal(out.reqs[P.newReqIndex(delta3)].kind, "ADDED");
  assert.equal(P.newReqIndex("## MODIFIED Requirements\n" + req("Two") + "\n"), 1);
  assert.equal(P.newReqIndex(spec("x", [req("A"), req("B")])), 2);
});

// ----- a CR on its own inside a line (an editor's leftover): read as a line break, as Markdown does
test("parseSpec: a lone CR in a requirement title ends the title there; the requirement is not lost", () => {
  const crlf = "# s Specification\r\n\r\n## Requirements\r\n\r\n### Requirement: SCR-01 A request is checked\r (matrix row 12)\r\nThe system SHALL check it.\r\n\r\n#### Scenario: Ok\r\n- **GIVEN** a\r\n- **WHEN** b\r\n- **THEN** c\r\n";
  const p = P.parseSpec(crlf);
  assert.equal(p.reqs.length, 1);
  assert.deepEqual(p.reqs[0].ids, ["SCR-01"]);
  assert.equal(p.reqs[0].name, "A request is checked");
  assert.match(p.reqs[0].body, /^\(matrix row 12\)\nThe system SHALL check it\.$/);
  assert.equal(p.reqs[0].scenarios.length, 1);
  assert.equal(p.eol, "\r\n", "the file's own line ending is kept");
});
test("parseSpec: LF, CRLF and CR-only files give the same requirements", () => {
  const lf = "## Requirements\n\n### Requirement: A-1 One\nThe system SHALL.\n\n#### Scenario: S\n- **GIVEN** a\n\n### Requirement: A-2 Two\nThe system SHALL.\n";
  const shape = (t) => P.parseSpec(t).reqs.map((r) => [r.title, r.body, r.scenarios.length]);
  assert.deepEqual(shape(lf.replace(/\n/g, "\r\n")), shape(lf));
  assert.deepEqual(shape(lf.replace(/\n/g, "\r")), shape(lf));
  assert.equal(P.parseSpec(lf.replace(/\n/g, "\r")).eol, "\r", "a CR-only file is written back with CR");
  assert.equal(P.parseSpec(lf).eol, "\n");
  assert.equal(P.parseSpec("").eol, "\n");
});
test("spliceReq: editing a requirement in a file with a lone CR writes the CR back as the file's line ending, nothing else changes", () => {
  const t = "## Requirements\r\n\r\n### Requirement: A-1 One\r (row 1)\r\nThe system SHALL.\r\n\r\n### Requirement: A-2 Two\r\nThe system SHALL.\r\n";
  const p = P.parseSpec(t);
  const out = P.spliceReq(t, 1, { ...p.reqs[1], body: "The system SHALL two." });
  assert.equal(out, "## Requirements\r\n\r\n### Requirement: A-1 One\r\n (row 1)\r\nThe system SHALL.\r\n\r\n### Requirement: A-2 Two\r\nThe system SHALL two.\r\n");
  assert.equal(P.hasStrayCR(out), false);
});
test("hasStrayCR: a CR not followed by LF", () => {
  assert.equal(P.hasStrayCR("a\r\nb\r\n"), false);
  assert.equal(P.hasStrayCR("a\nb\n"), false);
  assert.equal(P.hasStrayCR("a\r b\r\n"), true);
  assert.equal(P.hasStrayCR("a\r"), true);
  assert.equal(P.hasStrayCR(""), false);
  assert.equal(P.hasStrayCR(undefined), false);
});
test("parseTasks and capabilities read lone-CR lines too", () => {
  assert.equal(P.parseTasks("## 1. W\r- [x] 1.1 a\r- [ ] 1.2 b\r").total, 2);
  assert.deepEqual(P.capabilities("## Capabilities\r\r### New Capabilities\r\r- `x`: about x\r").declared.map((d) => d.name), ["x"]);
});
test("buildIndex: Markdown files with a lone CR are listed in strayCR; other files are not", () => {
  const idx = index({ "specs/a/spec.md": spec("a", [req("A-1 One")]).replace("A-1 One", "A-1 One\r (row 1)"), "specs/b/spec.md": spec("b", [req("B-1 Two")]).replace(/\n/g, "\r\n"),
    "changes/c/proposal.md": "## Why\rBecause.\r", "changes/c/.openspec.yaml": "schema: x\r" });
  assert.deepEqual(idx.strayCR, ["changes/c/proposal.md", "specs/a/spec.md"]);
  assert.equal(idx.reqs.filter((r) => r.cap === "a").length, 1);
});
