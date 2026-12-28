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

// ----- SC-19 the "With a test" tile
const tileHtml = (label, value, sub) => `[${label}|${value}|${sub || ""}]`;
const scanOf = (obj) => ({ byId: new Map(Object.entries(obj).map(([id, kinds]) => [id, kinds.map((kind) => ({ path: id + "." + kind, line: 1, text: "", kind }))])) });

test("SC-19 testStats: main-spec requirements with an ID, split into tested and untested by test files only", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 Tested"), req("AB-2 Only code"), req("AB-3 Nothing"), req("No id here")]),
    "changes/c/specs/s/spec.md": "# d\n\n" + delta({ ADDED: [req("AB-9 Draft")] }) });
  const t = D.testStats(idx, scanOf({ "AB-1": ["test", "code"], "AB-2": ["code", "docs"], "AB-9": ["test"] }));
  assert.equal(t.scanned, true);
  assert.equal(t.withId, 3, "drafts in open changes are not counted");
  assert.equal(t.noId, 1);
  assert.equal(t.tested, 1);
  assert.deepEqual(t.untested.map((r) => r.ids[0]), ["AB-2", "AB-3"]);
});
test("SC-19 testStats: without a scan nothing is called tested or untested", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 One"), req("AB-2 Two")]) });
  for (const scan of [undefined, null, {}]) assert.deepEqual(D.testStats(idx, scan), { scanned: false, withId: 2, noId: 0, tested: 0, untested: [] });
});
test("SC-19 testStats agrees with the no-test check of the health list", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 Kept"), req("AB-2 Other")]),
    "changes/c/specs/s/spec.md": "# d\n\n" + delta({ REMOVED: [req("AB-1 Kept")] }) });
  const scan = scanOf({ "AB-2": ["test"] });
  assert.deepEqual(labels(find(D.findings(idx, { scan }), "no-test")), D.testStats(idx, scan).untested.map((r) => `${r.ids.join(" ")} ${r.name}`));
});
test("SC-19 testTile: before a scan it says how to find out; after, how many and a link to the ones with no test", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 Tested"), req("AB-2 Not")]) });
  assert.equal(D.testTile(idx, null, tileHtml), "[With a test|–|Press <b>Scan code</b> at the top to see which requirements a test mentions.]");
  assert.equal(D.testTile(idx, scanOf({ "AB-1": ["test"] }), tileHtml), `[With a test|1 of 2|<a data-openchk="no-test">1 with no test</a>]`);
  assert.equal(D.testTile(idx, scanOf({ "AB-1": ["test"], "AB-2": ["test"] }), tileHtml), "[With a test|2 of 2|every one with an ID]");
});
test("SC-19 testTile: with no ID in the main specs there is nothing to look for, scan or not", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("Plain title")]) });
  for (const scan of [null, scanOf({})]) assert.equal(D.testTile(idx, scan, tileHtml), "[With a test|–|No requirement in the main specs has an ID to look for.]");
});
test("SC-19 build: the tile sits with the others, and every health check has an anchor the tile can open", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 Not")]) });
  const html = D.build(idx, { esc: (s) => String(s), enc: encodeURIComponent, cfg: { scan: scanOf({}) } });
  assert.match(html, /<div class="tl">With a test<\/div><div class="tv">0 of 1<\/div>/);
  assert.match(html, /id="chk-no-test"/);
  assert.match(html, /id="chk-no-scenario"/);
});

// ---------- tests per capability, for the bars of "Requirements per capability" ----------
const capIdx = () => index({
  "specs/links/spec.md": spec("links", [req("AB-1 One"), req("AB-2 Two"), req("AB-3 Three"), req("No ID here")]),
  "specs/accounts/spec.md": spec("accounts", [req("AC-1 Sign in")]),
  "specs/empty/spec.md": spec("empty", []),
  "changes/c/specs/links/spec.md": "# d\n\n" + delta({ ADDED: [req("AB-7 Draft")], REMOVED: [req("AB-2 Two")] }),
});

test("capTests: per capability, the requirements a test mentions, those none mentions, and those with no ID", () => {
  const ct = D.capTests(capIdx(), scanOf({ "AB-1": ["test"], "AB-2": ["code"], "AC-1": ["docs", "test"], "AB-7": ["test"] }));
  assert.deepEqual(ct.get("links"), { tested: 1, untested: 2, noId: 1 }, "AB-2 is still in the main spec, so it counts; the draft AB-7 does not");
  assert.deepEqual(ct.get("accounts"), { tested: 1, untested: 0, noId: 0 });
  assert.deepEqual(ct.get("empty"), { tested: 0, untested: 0, noId: 0 }, "a spec with no requirement is listed with nothing");
});

test("capTests: only a test file counts, never code or docs", () => {
  const ct = D.capTests(capIdx(), scanOf({ "AB-1": ["code", "docs"], "AC-1": ["code"] }));
  assert.equal(ct.get("links").tested, 0);
  assert.equal(ct.get("accounts").untested, 1);
});

test("capTests: before a scan there is nothing to split", () => {
  for (const scan of [undefined, null, {}]) assert.equal(D.capTests(capIdx(), scan), null);
});

test("capTests adds up to the With a test tile, capability by capability", () => {
  const idx = capIdx(), scan = scanOf({ "AB-1": ["test"], "AC-1": ["test"] });
  const ct = D.capTests(idx, scan), t = D.testStats(idx, scan);
  const sum = (k) => [...ct.values()].reduce((n, x) => n + x[k], 0);
  assert.equal(sum("tested"), t.tested);
  assert.equal(sum("untested"), t.untested.length);
  assert.equal(sum("noId"), t.noId);
  for (const c of D.stats(idx).perCap) { const x = ct.get(c.name); assert.equal(x.tested + x.untested + x.noId, c.n, c.name); }
});

test("build: after a scan, each capability's bar splits by tests, with a legend and three more table columns", () => {
  const h = { esc: (s) => String(s), enc: (s) => s };
  const idx = capIdx(), scan = scanOf({ "AB-1": ["test"] });
  const before = D.build(idx, { ...h, cfg: {} }), after = D.build(idx, { ...h, cfg: { scan } });
  assert.ok(!/seg t-ok/.test(before) && !/No test<\/th>/.test(before), "plain bars before a scan");
  assert.match(after, /<i class="seg t-ok" style="flex:1"[^>]*data-tl="links: a test mentions it"/);
  assert.match(after, /<i class="seg t-none" style="flex:2"[^>]*data-tl="links: no test mentions them"/);
  assert.match(after, /<i class="seg t-noid" style="flex:1"[^>]*data-tl="links: no ID to look for"/);
  assert.match(after, /<th>With a test<\/th><th>No test<\/th><th>No ID<\/th>/);
  assert.match(after, /<td>links<\/td><td>4<\/td><td>4<\/td><td>1<\/td><td>2<\/td><td>1<\/td>/);
  assert.match(after, /<span><i class="sw t-noid"><\/i>no ID<\/span>/, "the legend names no ID when some requirement has none");
  const noneWithoutId = D.build(index({ "specs/a/spec.md": spec("a", [req("AC-1 X")]) }), { ...h, cfg: { scan: scanOf({}) } });
  assert.ok(!/sw t-noid/.test(noneWithoutId), "and leaves it out when every one has an ID");
});

test("build: the star of the focus goes on its row of the change chart, and nowhere else", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 One")]),
    "changes/c1/specs/s/spec.md": "# d\n\n" + delta({ ADDED: [req("AB-2 Two")] }), "changes/c2/specs/s/spec.md": "# d\n\n" + delta({ ADDED: [req("AB-3 Three")] }) });
  const out = D.build(idx, { esc: (s) => String(s), enc: (s) => s, star: (n) => (n === "c1" ? "<b>STAR</b>" : ""), cfg: {} });
  assert.equal((out.match(/<b>STAR<\/b>/g) || []).length, 1);
  assert.match(out, /data-go="\/c\/c1"><span class="hl" title="c1">c1<b>STAR<\/b>/);
  assert.ok(!/title="c2">c2<b>STAR/.test(out));
  assert.doesNotThrow(() => D.build(idx, { esc: String, enc: (s) => s, cfg: {} }), "and works with no star helper");
});

test("capTests skips requirements of a capability with no main spec, and removals", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 One")]), "changes/c/specs/new/spec.md": "# d\n\n" + delta({ ADDED: [req("NW-1 New")] }) });
  const ct = D.capTests(idx, scanOf({ "NW-1": ["test"] }));
  assert.deepEqual([...ct.keys()], ["s"]);
  assert.deepEqual(ct.get("s"), { tested: 0, untested: 1, noId: 0 });
});

test("findings: decision records cited but not written, only for a team that keeps ADRs, as info", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 One")]) });
  assert.equal(find(D.findings(idx), "adr-missing"), undefined, "no entry when ADR records are off");
  const missing = [{ n: 25, label: "ADR 0025", files: ["changes/deploy/design.md", "changes/deploy/tasks.md"], changes: ["deploy"] },
    { n: 3, label: "ADR 0003", files: ["specs/s/spec.md"], changes: [] }];
  const c = find(D.findings(idx, { adr: { dir: "docs/adr", missing } }), "adr-missing");
  assert.equal(c.level, "info");
  assert.equal(c.title, "Decision records cited but not written");
  assert.match(c.help, /no file in docs\/adr\//);
  assert.deepEqual(c.items, [
    { label: "ADR 0025", url: "/adr?n=ADR%200025", where: "cited by deploy", note: "2 files" },
    { label: "ADR 0003", url: "/adr?n=ADR%200003", where: "cited", note: "1 file" },
  ]);
  assert.deepEqual(find(D.findings(idx, { adr: { dir: "docs/adr", missing: [] } }), "adr-missing").items, [], "every record written: an empty entry");
});

test("build: records cited but not written never count as health findings", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 One")]) });
  const h = { esc: String, enc: (s) => s };
  const tileOf = (out) => /<div class="tl">Health findings<\/div><div class="tv">(\d+)<\/div>/.exec(out)[1];
  const missing = [{ n: 25, label: "ADR 0025", files: ["a.md"], changes: [] }];
  assert.equal(tileOf(D.build(idx, { ...h, cfg: { adr: { dir: "docs/adr", missing } } })), tileOf(D.build(idx, { ...h, cfg: {} })));
  assert.match(D.build(idx, { ...h, cfg: { adr: { dir: "docs/adr", missing } } }), /id="chk-adr-missing"/);
});

test("adrTile: the records in the folder, how many are cited, and whether each cited one is written", () => {
  const t = (label, value, sub) => `[${label}|${value}|${sub}]`;
  assert.equal(D.adrTile(undefined, t), "", "no tile when ADR records are off");
  assert.equal(D.adrTile(undefined, t, { count: 2, first: "ADR 0021", text: "Cited, but off." }), "[Decision records|–|Cited, but off. <a data-adron>Add the ADR pattern</a>]", "AD-HINT off, yet cited: says so, with the one-click link");
  assert.equal(D.adrTile({ records: 25, cited: 18, missing: [] }, t, { text: "x" }), "[Decision records|25|18 cited · all written]", "on: the counts, never the hint");
  assert.equal(D.adrTile({ records: 25, cited: 18, missing: [] }, t), "[Decision records|25|18 cited · all written]");
  assert.equal(D.adrTile({ records: 24, cited: 18, missing: [{ label: "ADR 0025" }] }, t), '[Decision records|24|18 cited · <a data-openchk="adr-missing">1 not written</a>]');
  assert.equal(D.adrTile({ records: 3, cited: 0, missing: [] }, t), "[Decision records|3|none cited]");
  assert.equal(D.adrTile({ records: 0, cited: 2, missing: [{}, {}] }, t), '[Decision records|0|2 cited · <a data-openchk="adr-missing">2 not written</a>]', "an empty folder");
});

test("build: the Decision records tile shows only for a team that keeps ADRs, beside the others", () => {
  const idx = index({ "specs/s/spec.md": spec("s", [req("AB-1 One")]) });
  const h = { esc: String, enc: (s) => s };
  assert.ok(!/Decision records<\/div>/.test(D.build(idx, { ...h, cfg: {} })));
  const out = D.build(idx, { ...h, cfg: { adr: { dir: "docs/adr", records: 25, cited: 18, missing: [] } } });
  assert.match(out, /<div class="tl">Decision records<\/div><div class="tv">25<\/div><div class="ts">18 cited · all written<\/div>/);
  assert.equal((out.match(/<div class="tile">/g) || []).length, 6);
});
