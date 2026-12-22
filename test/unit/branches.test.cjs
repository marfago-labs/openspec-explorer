const test = require("node:test");
const assert = require("node:assert/strict");
const B = require("../../app/js/branches.js");
const { req, spec, delta, proposal, tasks, index } = require("../helpers.cjs");

const main = (reqs) => ({ "specs/links/spec.md": spec("links", reqs) });
const change = (name, { tasksText = tasks(0, 2), kinds, why } = {}) => ({
  [`changes/${name}/proposal.md`]: proposal({ why }), [`changes/${name}/tasks.md`]: tasksText,
  ...(kinds ? { [`changes/${name}/specs/links/spec.md`]: delta(kinds) } : {}),
});
const src = (key, files) => ({ key, label: key, idx: index(files) });

test("identical sources show no difference", () => {
  const f = { ...main([req("A")]), ...change("x") };
  assert.ok(B.isSame(B.diffSources(index(f), index(f))));
});

test("changes only here, only on base, archived on base and differing", () => {
  const base = index({ ...main([req("A")]), ...change("shared"), ...change("baseonly"), ...change("done") });
  const other = index({ ...main([req("A")]), ...change("shared", { why: "other" }), ...change("hereonly"), ...change("done"),
    "changes/archive/2026-01-01-old/proposal.md": "## Why\nx\n" });
  // "done" is open in both; make it archived on base
  const base2 = index({ ...main([req("A")]), ...change("shared"), ...change("baseonly"), "changes/archive/2026-01-01-done/proposal.md": "## Why\nx\n" });
  const d = B.diffSources(base2, index({ ...main([req("A")]), ...change("shared", { why: "other" }), ...change("hereonly"), ...change("2026-01-01-done") }));
  assert.deepEqual(d.changes.onlyHere, ["hereonly"]);
  assert.deepEqual(d.changes.onlyBase, ["baseonly"]);
  assert.deepEqual(d.changes.differs, ["shared"]);
  assert.deepEqual(d.changes.archivedOnBase, ["2026-01-01-done"]);
  const e = B.diffSources(base, other);
  assert.deepEqual(e.changes.archivedHere, ["2026-01-01-old"]);
});

test("spec differences: new spec, missing spec, added, removed and modified requirements", () => {
  const base = index({ ...main([req("A"), req("B"), req("C")]), "specs/gone/spec.md": spec("gone", [req("G")]) });
  const other = index({ ...main([req("A"), req("B", { body: "The system SHALL differ." }), req("D")]), "specs/fresh/spec.md": spec("fresh", [req("F")]) });
  const d = B.diffSources(base, other);
  assert.deepEqual(d.specs.onlyHere, ["fresh"]);
  assert.deepEqual(d.specs.onlyBase, ["gone"]);
  assert.deepEqual(d.specs.changed, [{ cap: "links", added: ["D"], removed: ["C"], modified: ["B"] }]);
  assert.ok(!B.isSame(d));
});

test("a changed scenario counts as a modified requirement", () => {
  const a = index(main([req("A")])), b = index(main([req("A", { scenarios: [["Other", ["GIVEN z", "WHEN y", "THEN x"]]] })]));
  assert.deepEqual(B.diffSources(a, b).specs.changed[0].modified, ["A"]);
});

test("radar: the same change with different content in two sources", () => {
  const base = src("main", main([req("A")]));
  const r = B.radar([base, src("one", { ...main([req("A")]), ...change("x", { why: "one" }) }), src("two", { ...main([req("A")]), ...change("x", { why: "two" }) })], "main");
  assert.equal(r.length, 1);
  assert.equal(r[0].type, "change");
  assert.deepEqual(r[0].where.map((w) => w.label), ["one", "two"]);
});

test("radar: identical copies of a change are not a conflict", () => {
  const f = { ...main([req("A")]), ...change("x") };
  assert.deepEqual(B.radar([src("main", main([req("A")])), src("one", f), src("two", f)], "main"), []);
});

test("radar: a change that only one source touched is not a conflict, even if the base has it", () => {
  const f = { ...main([req("A")]), ...change("x") };
  assert.deepEqual(B.radar([src("main", f), src("one", { ...main([req("A")]), ...change("x", { why: "edited" }) }), src("two", f)], "main"), []);
});

test("radar: the same main-spec requirement rewritten differently in two sources", () => {
  const base = src("main", main([req("A")]));
  const r = B.radar([base, src("one", main([req("A", { body: "The system SHALL one." })])), src("two", main([req("A", { body: "The system SHALL two." })]))], "main");
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].type, r[0].cap, r[0].title], ["requirement", "links", "A"]);
});

test("radar: the same rewrite in two sources is not a conflict", () => {
  const same = main([req("A", { body: "The system SHALL both." })]);
  assert.deepEqual(B.radar([src("main", main([req("A")])), src("one", same), src("two", same)], "main"), []);
});

test("radar: different changes in different sources modifying the same requirement", () => {
  const kinds = (body) => ({ MODIFIED: [req("A", { body })] });
  const r = B.radar([src("main", main([req("A")])),
    src("one", { ...main([req("A")]), ...change("first", { kinds: kinds("The system SHALL one.") }) }),
    src("two", { ...main([req("A")]), ...change("second", { kinds: kinds("The system SHALL two.") }) })], "main");
  assert.deepEqual(r.map((x) => x.type), ["touch"]);
  assert.deepEqual(r[0].changes, ["first", "second"]);
});

test("radar needs a base and at least two other sources", () => {
  const f = main([req("A")]);
  assert.deepEqual(B.radar([src("main", f), src("one", f)], "main"), []);
  assert.deepEqual(B.radar([src("one", f), src("two", f)], "nope"), []);
});

test("radar: changes both sources hold exactly as the base does are not their own work", () => {
  const f = { ...main([req("A")]), ...change("first", { kinds: { MODIFIED: [req("A", { body: "The system SHALL one." })] } }),
    ...change("second", { kinds: { MODIFIED: [req("A", { body: "The system SHALL two." })] } }) };
  assert.deepEqual(B.radar([src("main", f), src("one", f), src("two", f)], "main"), []);
});

test("line endings alone are not a difference (CRLF checkout against LF)", () => {
  const f = { ...main([req("A")]), ...change("x", { why: "Because.", kinds: { MODIFIED: [req("A")] } }) };
  const crlf = Object.fromEntries(Object.entries(f).map(([p, t]) => [p, t.replace(/\n/g, "\r\n")]));
  const d = B.diffSources(index(f), index(crlf));
  assert.ok(B.isSame(d), JSON.stringify(d));
});

test("a real edit is still a difference when line endings also differ", () => {
  const f = { ...main([req("A")]), ...change("x", { why: "Because." }) };
  const g = Object.fromEntries(Object.entries({ ...main([req("A")]), ...change("x", { why: "Different." }) }).map(([p, t]) => [p, t.replace(/\n/g, "\r\n")]));
  assert.deepEqual(B.diffSources(index(f), index(g)).changes.differs, ["x"]);
});

// ---------- more differences ----------
const archived = (name, why = "x") => ({ [`changes/archive/${name}/proposal.md`]: `## Why\n${why}\n` });

test("a change archived on both sides is the same, unless its content differs", () => {
  const a = index({ ...main([req("A")]), ...archived("2026-01-01-old", "one") });
  assert.ok(B.isSame(B.diffSources(a, index({ ...main([req("A")]), ...archived("2026-01-01-old", "one") }))));
  assert.deepEqual(B.diffSources(a, index({ ...main([req("A")]), ...archived("2026-01-01-old", "two") })).changes.differs, ["2026-01-01-old"]);
});

test("open here but archived on the base, and the reverse, are told apart", () => {
  const open = index({ ...main([req("A")]), ...change("2026-01-01-job") }), done = index({ ...main([req("A")]), ...archived("2026-01-01-job") });
  assert.deepEqual(B.diffSources(done, open).changes.archivedOnBase, ["2026-01-01-job"]);
  assert.deepEqual(B.diffSources(open, done).changes.differs, ["2026-01-01-job"]);
});

test("a change archived only on the base is not listed as missing here", () => {
  const d = B.diffSources(index({ ...main([req("A")]), ...archived("2026-01-01-old") }), index(main([req("A")])));
  assert.deepEqual(d.changes.onlyBase, []);
  assert.ok(B.isSame(d));
});

test("what is only here for one side is only on the base for the other", () => {
  const a = index({ ...main([req("A")]), ...change("left") }), b = index({ ...main([req("A"), req("B")]), ...change("right") });
  const ab = B.diffSources(a, b), ba = B.diffSources(b, a);
  assert.deepEqual(ab.changes.onlyHere, ba.changes.onlyBase);
  assert.deepEqual(ab.changes.onlyBase, ba.changes.onlyHere);
  assert.deepEqual(ab.specs.changed[0].added, ba.specs.changed[0].removed);
});

test("trailing blank space is not a difference, an edited word is", () => {
  const a = index({ ...main([req("A")]), ...change("x", { why: "Because." }) });
  const padded = { ...main([req("A")]), ...change("x", { why: "Because." }) };
  padded["changes/x/design.md"] = "# Design\n";
  const plain = { ...padded, "changes/x/design.md": "# Design\n\n\n  \n" };
  assert.ok(B.isSame(B.diffSources(index(padded), index(plain))));
  assert.equal(B.diffSources(a, index({ ...main([req("A")]), ...change("x", { why: "Becausee." }) })).changes.differs.length, 1);
});

test("a requirement added to a spec both sources have is listed as added, not as a new spec", () => {
  const d = B.diffSources(index(main([req("A")])), index(main([req("A"), req("B")])));
  assert.deepEqual(d.specs.onlyHere, []);
  assert.deepEqual(d.specs.changed, [{ cap: "links", added: ["B"], removed: [], modified: [] }]);
});

test("a whole new spec lists no requirement by requirement", () => {
  const d = B.diffSources(index(main([req("A")])), index({ ...main([req("A")]), "specs/fresh/spec.md": spec("fresh", [req("F1"), req("F2")]) }));
  assert.deepEqual(d.specs.onlyHere, ["fresh"]);
  assert.deepEqual(d.specs.changed, []);
});

test("results come out sorted, whatever order the files were read in", () => {
  const files = { ...main([req("A")]), ...change("zeta"), ...change("alpha"), ...change("mid") };
  const rev = Object.fromEntries(Object.entries(files).reverse());
  assert.deepEqual(B.diffSources(index(main([req("A")])), index(rev)).changes.onlyHere, ["alpha", "mid", "zeta"]);
});

test("an empty folder against an empty folder is the same", () => {
  assert.ok(B.isSame(B.diffSources(index({}), index({}))));
});

// ---------- more radar ----------
test("radar: a requirement added differently in two sources is flagged, added alike is not", () => {
  const base = src("main", main([req("A")]));
  const differently = B.radar([base, src("one", main([req("A"), req("N", { body: "The system SHALL one." })])), src("two", main([req("A"), req("N", { body: "The system SHALL two." })]))], "main");
  assert.deepEqual(differently.map((x) => x.title), ["N"]);
  const alike = main([req("A"), req("N")]);
  assert.deepEqual(B.radar([base, src("one", alike), src("two", alike)], "main"), []);
});

test("radar: removed in one source and rewritten in another is flagged", () => {
  const r = B.radar([src("main", main([req("A"), req("B")])), src("one", main([req("A")])), src("two", main([req("A"), req("B", { body: "The system SHALL change." })]))], "main");
  assert.deepEqual(r.map((x) => [x.type, x.title]), [["requirement", "B"]]);
});

test("radar: with three sources only the two that collide are named", () => {
  const f = main([req("A")]);
  const r = B.radar([src("main", f), src("one", main([req("A", { body: "The system SHALL one." })])), src("two", main([req("A", { body: "The system SHALL two." })])), src("three", f)], "main");
  assert.deepEqual(r[0].where.map((w) => w.key), ["one", "two"]);
});

test("radar: archived changes are history, not a collision", () => {
  const f = main([req("A")]);
  assert.deepEqual(B.radar([src("main", f), src("one", { ...f, ...archived("2026-01-01-x", "one") }), src("two", { ...f, ...archived("2026-01-01-x", "two") })], "main"), []);
});

test("radar: the same change modifying a requirement in two sources is the change rule's business, not a touch", () => {
  const k = { MODIFIED: [req("A", { body: "The system SHALL one." })] }, k2 = { MODIFIED: [req("A", { body: "The system SHALL two." })] };
  const r = B.radar([src("main", main([req("A")])), src("one", { ...main([req("A")]), ...change("same", { kinds: k }) }), src("two", { ...main([req("A")]), ...change("same", { kinds: k2 }) })], "main");
  assert.deepEqual(r.map((x) => x.type), ["change"]);
});

test("radar: removing and modifying the same requirement in different changes is a touch", () => {
  const r = B.radar([src("main", main([req("A")])),
    src("one", { ...main([req("A")]), ...change("drop", { kinds: { REMOVED: [req("A")] } }) }),
    src("two", { ...main([req("A")]), ...change("tweak", { kinds: { MODIFIED: [req("A", { body: "The system SHALL two." })] } }) })], "main");
  assert.deepEqual(r.map((x) => x.type), ["touch"]);
});

test("radar: findings are ordered by type and name, the same every time", () => {
  const one = { ...main([req("A", { body: "The system SHALL one." })]), ...change("b-change", { why: "1" }), ...change("a-change", { why: "1" }) };
  const two = { ...main([req("A", { body: "The system SHALL two." })]), ...change("b-change", { why: "2" }), ...change("a-change", { why: "2" }) };
  const run = () => B.radar([src("main", main([req("A")])), src("one", one), src("two", two)], "main").map((x) => x.type + ":" + (x.name || x.title));
  assert.deepEqual(run(), ["change:a-change", "change:b-change", "requirement:A"]);
  assert.deepEqual(run(), run());
});

test("signatures: the same requirement text gives the same signature, a changed scenario does not", () => {
  const a = index(main([req("A")])).reqs[0], b = index(main([req("A")])).reqs[0];
  assert.equal(B.reqSig(a), B.reqSig(b));
  assert.notEqual(B.reqSig(a), B.reqSig(index(main([req("A", { scenarios: [["Works", ["GIVEN a", "WHEN b", "THEN d"]]] })])).reqs[0]));
});
