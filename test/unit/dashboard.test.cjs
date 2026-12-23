const test = require("node:test"), assert = require("node:assert/strict");
const D = require("../../app/js/dashboard.js");
const P = require("../../app/js/parse.js");
const { req, spec, delta, proposal, tasks, index } = require("../helpers.cjs");

const find = (checks, id) => checks.find((c) => c.id === id);
const labels = (c) => c.items.map((i) => i.label);

test("findings: requirements with no scenario, but not removals", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("A-1 Bare", { scenarios: [] }), req("A-2 Fine")]),
    "changes/c/specs/s/spec.md": "# d\n\n" + delta({ REMOVED: [req("A-3 Gone", { scenarios: [] })] }) });
  assert.deepEqual(labels(find(D.findings(idx), "no-scenario")), ["A-1 Bare"]);
});
test("findings: a scenario missing GIVEN, WHEN or THEN is named", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("A-1 Thin", { scenarios: [["Only when", ["WHEN x"]]] })]) });
  const items = find(D.findings(idx), "bad-scenario").items;
  assert.deepEqual(items.map((i) => i.note), ['scenario "Only when" has no GIVEN', 'scenario "Only when" has no THEN']);
});
test("findings: statements without SHALL or MUST", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("A-1 Soft", { body: "It should work." }), req("A-2 Hard", { body: "It MUST work." })]) });
  assert.deepEqual(labels(find(D.findings(idx), "no-shall")), ["A-1 Soft"]);
});
test("findings: duplicate titles inside one capability only", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("Same"), req("Same")]), "specs/t/spec.md": spec("t", [req("Same")]) });
  assert.equal(find(D.findings(idx), "dup").items.length, 1);
});
test("findings: the 'untraced' check can be switched off in settings", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("A-1 Alone")]) });
  assert.equal(labels(find(D.findings(idx), "untraced")).length, 1);
  assert.equal(find(D.findings(idx, { untraced: false }), "untraced"), undefined);
});
test("findings: a requirement a change touched is traced", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("A-1 Seen")]),
    "changes/c/proposal.md": proposal(), "changes/c/specs/s/spec.md": "# d\n\n" + delta({ ADDED: [req("A-1 Seen")] }) });
  assert.equal(find(D.findings(idx), "untraced").items.length, 0);
});
test("findings: 'ready to archive' uses the same rule as the change stage", () => {
  const idx = index({
    "changes/done/proposal.md": proposal(), "changes/done/tasks.md": tasks(2, 2),
    "changes/umbrella/proposal.md": proposal({ later: ["Not yet"] }), "changes/umbrella/tasks.md": tasks(2, 2),
    "changes/half/proposal.md": proposal(), "changes/half/tasks.md": tasks(1, 2),
  });
  assert.deepEqual(labels(find(D.findings(idx), "archive-ready")), ["done"]);
});
test("findings: active changes without tasks", () => {
  const idx = index({ "changes/empty/proposal.md": proposal(), "changes/archive/2026-12-01-old/proposal.md": proposal() });
  assert.deepEqual(labels(find(D.findings(idx), "no-tasks")), ["empty"]);
});
test("findings: a clean folder has nothing to report except traceability", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("A-1 Fine")]) });
  const bad = D.findings(idx, { untraced: false }).filter((c) => c.level !== "info" && c.items.length);
  assert.deepEqual(bad, []);
});

test("stats: totals, per-capability counts and the scenario distribution", () => {
  const idx = index({
    "specs/a/spec.md": spec("a", [req("A-1 One"), req("A-2 Two", { scenarios: [["x", ["GIVEN a", "WHEN b", "THEN c"]], ["y", ["GIVEN a", "WHEN b", "THEN c"]]] })]),
    "specs/b/spec.md": spec("b", [req("B-1 Bare", { scenarios: [] })]),
    "changes/c/proposal.md": proposal(), "changes/c/tasks.md": tasks(1, 4),
  });
  const s = D.stats(idx);
  assert.equal(s.cur.length, 3);
  assert.equal(s.scen, 3);
  assert.deepEqual(s.perCap.map((c) => [c.name, c.n, c.s]), [["a", 2, 3], ["b", 1, 0]]);
  assert.deepEqual(s.dist, [1, 1, 1, 0, 0]);
  assert.deepEqual(s.tasks, [1, 4]);
  assert.equal(s.active.length, 1);
});
test("stats: the timeline counts what each change added, modified and removed", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("A-1 Old")]), "changes/c/.openspec.yaml": "created: 2026-12-02\n", "changes/c/proposal.md": proposal(),
    "changes/c/specs/s/spec.md": "# d\n\n" + delta({ ADDED: [req("A-2 New")], MODIFIED: [req("A-1 Old")], REMOVED: [req("A-9 Gone")] }) });
  assert.deepEqual(D.stats(idx).timeline[0], { name: "c", archived: false, created: "2026-12-02", ADDED: 1, MODIFIED: 1, REMOVED: 1 });
});

test("build: returns HTML and escapes names", () => {
  const idx = index({ "specs/<b>x</b>/spec.md": spec("x", [req("A-1 One")]) });
  const html = D.build(idx, { esc: (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"), enc: encodeURIComponent, cfg: {} });
  assert.equal(typeof html, "string");
  assert.match(html, /Dashboard/);
  assert.ok(!html.includes("<b>x</b>"));
});

test("SC-11 findings: after a scan, main-spec requirements with an ID that no test mentions; drafts and IDless ones are left out", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 Tested"), req("AB-2 Only code"), req("AB-3 Nothing"), req("No id here")]),
    "changes/c/specs/s/spec.md": "# d\n\n" + delta({ ADDED: [req("AB-9 Draft")] }) });
  assert.equal(find(D.findings(idx), "no-test"), undefined, "no check before a scan");
  const byId = new Map([["AB-1", [{ path: "tests/t.py", line: 1, kind: "test" }]], ["AB-2", [{ path: "src/a.py", line: 1, kind: "code" }, { path: "docs/p.md", line: 1, kind: "docs" }]]]);
  const c = find(D.findings(idx, { scan: { byId } }), "no-test");
  assert.equal(c.level, "info");
  assert.deepEqual(labels(c), ["AB-2 Only code", "AB-3 Nothing"]);
});

test("SC-11 findings: requirements a change removes, or drafts with no test, are not listed", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 Kept")]),
    "changes/c/specs/s/spec.md": "# d\n\n" + delta({ REMOVED: [req("AB-1 Kept")], ADDED: [req("AB-2 New")] }) });
  const c = find(D.findings(idx, { scan: { byId: new Map([["AB-1", [{ path: "tests/t.py", line: 1, kind: "test" }]]]) } }), "no-test");
  assert.deepEqual(labels(c), [], "AB-1 is tested; AB-2 and the removal are drafts in a change");
  const none = find(D.findings(idx, { scan: { byId: new Map() } }), "no-test");
  assert.deepEqual(labels(none), ["AB-1 Kept"], "only the main-spec requirement is listed");
});
test("SC-11 findings: a scan result without byId adds no check", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 Kept")]) });
  assert.equal(find(D.findings(idx, { scan: {} }), "no-test"), undefined);
  assert.equal(find(D.findings(idx, { scan: null }), "no-test"), undefined);
});

test("findings: files with a lone CR are a warning that names each file and opens it", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 One")]).replace("AB-1 One", "AB-1 One\r (row 1)") });
  const c = find(D.findings(idx), "stray-cr");
  assert.equal(c.level, "warning");
  assert.deepEqual(labels(c), ["specs/s/spec.md"]);
  assert.equal(c.items[0].url, "/f/specs%2Fs%2Fspec.md");
  assert.deepEqual(find(D.findings(index({ "specs/s/spec.md": spec("s", [req("AB-1 One")]) })), "stray-cr").items, []);
  assert.deepEqual(find(D.findings({ ...idx, strayCR: undefined }), "stray-cr").items, [], "an index without the list has no items");
});
