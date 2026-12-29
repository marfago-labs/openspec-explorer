const test = require("node:test"), assert = require("node:assert/strict");
const L = require("../../app/js/logic.js");
const { req, spec, delta, proposal, tasks, folder } = require("../helpers.cjs");
const P = require("../../app/js/parse.js");

const ch = (over = {}) => ({ name: "c", archived: false, tasks: { done: 0, total: 0 }, later: [], specs: [], ...over });
const t = (done, total) => ({ done, total });

test("stageOf: from tasks only", () => {
  assert.equal(L.stageOf(ch({ tasks: t(0, 0) })), "proposed");
  assert.equal(L.stageOf(ch({ tasks: t(0, 5) })), "proposed");
  assert.equal(L.stageOf(ch({ tasks: t(1, 5) })), "doing");
  assert.equal(L.stageOf(ch({ tasks: t(5, 5) })), "ready");
  assert.equal(L.stageOf(ch({ archived: true, tasks: t(1, 5) })), "archived");
});
test("stageOf: all tasks done but specs still to write is not ready", () => {
  assert.equal(L.stageOf(ch({ tasks: t(5, 5), later: ["A later spec"] })), "doing");
});
test("stageOf: a change with no tasks is never ready", () => {
  assert.equal(L.stageOf(ch({ tasks: t(0, 0) })), "proposed");
});
test("specKey: drafting becomes 'ready' only when the change is ready to archive", () => {
  const s = { state: "drafting" };
  assert.equal(L.specKey(ch({ tasks: t(5, 5) }), s), "ready");
  assert.equal(L.specKey(ch({ tasks: t(2, 5) }), s), "drafting");
  assert.equal(L.specKey(ch({ tasks: t(5, 5), later: ["x"] }), s), "drafting");
});
test("specKey: planned and merged are never relabelled", () => {
  const done = ch({ tasks: t(5, 5) });
  assert.equal(L.specKey(done, { state: "planned" }), "planned");
  assert.equal(L.specKey(done, { state: "merged" }), "merged");
});
test("specCounts", () => {
  assert.equal(L.specCounts({ added: 2, modified: 0, removed: 1 }), "2 added, 1 removed");
  assert.equal(L.specCounts({ added: 0, modified: 0, removed: 0 }), "");
});

test("names and dates of changes", () => {
  const arch = ch({ name: "2026-12-18-open-questions", archived: true });
  assert.equal(L.shortName(arch), "open-questions");
  assert.equal(L.shortName(ch({ name: "2026-12-18-keep-prefix" })), "2026-12-18-keep-prefix");   // only archived names lose the date
  assert.equal(L.archivedOn(arch), "2026-12-18");
  assert.equal(L.archivedOn(ch({ name: "x" })), "");
  assert.equal(L.dayStr(L.dayNum("2026-12-18")), "2026-12-18");
  assert.equal(L.dayNum("2026-12-19") - L.dayNum("2026-12-18"), 1);
});

test("ago: just now, minutes, hours, then a date", () => {
  const now = Date.UTC(2026, 11, 21, 12, 0, 0), m = 60e3;
  assert.equal(L.ago(now - 30e3, now), "just now");
  assert.equal(L.ago(now - 10 * m, now), "10 min ago");
  assert.equal(L.ago(now - 3 * 60 * m, now), "3 h ago");
  assert.equal(L.ago(Date.UTC(2026, 11, 10, 8), now), "2026-12-10");
  assert.equal(L.daysSince(now - 3.5 * 864e5, now), 3);
});

test("quietChanges: in-progress changes whose files are all old, oldest first", () => {
  const now = Date.UTC(2026, 11, 21), day = 864e5;
  const f = folder({
    "changes/a/proposal.md": { text: "## Why\nx", mtime: now - 12 * day },
    "changes/a/tasks.md": { text: tasks(1, 2), mtime: now - 20 * day },
    "changes/b/proposal.md": { text: "## Why\nx", mtime: now - 9 * day },
    "changes/c/proposal.md": { text: "## Why\nx", mtime: now - 1 * day },
    "changes/d/proposal.md": { text: "## Why\nx", mtime: 0 },                    // no file date known
    "changes/archive/2026-12-01-e/proposal.md": { text: "## Why\nx", mtime: now - 30 * day },
  });
  const idx = P.buildIndex(f);
  assert.deepEqual(L.quietChanges(idx, f, 7, now).map((x) => x.c.name), ["a", "b"]);   // a: newest file 12 days old, b: 9; c is fresh, d has no date, e is archived
});
test("quietChanges: the newest file decides, the threshold is respected, bad values fall back to 7", () => {
  const now = Date.UTC(2026, 11, 21), day = 864e5;
  const f = folder({ "changes/a/proposal.md": { text: "x", mtime: now - 12 * day }, "changes/a/tasks.md": { text: "x", mtime: now - 2 * day } });
  const idx = P.buildIndex(f);
  assert.equal(L.quietChanges(idx, f, 7, now).length, 0);      // tasks.md was edited 2 days ago
  const g = folder({ "changes/a/proposal.md": { text: "x", mtime: now - 12 * day } });
  const idx2 = P.buildIndex(g);
  assert.equal(L.quietChanges(idx2, g, 14, now).length, 0);
  assert.equal(L.quietChanges(idx2, g, 3, now).length, 1);
  assert.equal(L.quietChanges(idx2, g, undefined, now).length, 1);   // default 7 days
  assert.equal(L.quietChanges(idx2, g, 12, now).length, 1);          // exactly at the limit counts
});

// ----- archive readiness
const world = (over = {}) => {
  const f = {
    "specs/links/spec.md": spec("links", [req("LNK-01 Redirect"), req("LNK-02 Expire")]),
    "changes/mine/proposal.md": proposal({ declared: ["links", "stats"] }),
    "changes/mine/tasks.md": tasks(3, 3),
    "changes/mine/specs/stats/spec.md": "# d\n\n" + delta({ ADDED: [req("ST-01 Count")] }),
    "changes/mine/specs/links/spec.md": "# d\n\n" + delta({ MODIFIED: [req("LNK-02 Expire")] }),
    ...over,
  };
  for (const k of Object.keys(f)) if (f[k] === undefined) delete f[k];   // undefined: the file is not there
  const idx = P.buildIndex(folder(f));
  return { idx, c: idx.changes.get("mine") };
};
const failing = (r) => r.checks.filter((k) => !k.ok).map((k) => k.id);

test("readiness: a finished, consistent change passes every check", () => {
  const { idx, c } = world();
  const r = L.readiness(idx, c);
  assert.deepEqual(failing(r), []);
  assert.equal(r.passed, r.checks.length);
  assert.deepEqual(r.notes, []);
});
test("readiness: open tasks, and a change with no tasks at all", () => {
  let { idx, c } = world({ "changes/mine/tasks.md": tasks(1, 3) });
  assert.deepEqual(failing(L.readiness(idx, c)), ["tasks"]);
  const k = L.readiness(idx, c).checks[0];
  assert.equal(k.label, "2 of 3 tasks still open", "while open, the heading states the fact");
  assert.equal(k.goal, "Every task is done");
  ({ idx, c } = world());
  assert.equal(L.readiness(idx, c).checks[0].label, "Every task is done", "once met, the heading is the goal");
  assert.equal(L.readiness(idx, c).checks[0].detail, "");
});
test("readiness: every open check states a fact, never its goal; every met check shows its goal", () => {
  const bare = req("ST-01 Count", { scenarios: [] });
  const { idx, c } = world({
    "changes/mine/tasks.md": tasks(0, 1),
    "changes/mine/proposal.md": proposal({ declared: ["links", "stats", "ghost"], later: ["One"] }),
    "changes/mine/specs/stats/spec.md": "# d\n\n" + delta({ ADDED: [bare] }),
    "changes/mine/specs/links/spec.md": "# d\n\n" + delta({ ADDED: [req("LNK-01 Redirect")], MODIFIED: [req("LNK-09 Nowhere")] }),
  });
  const r = L.readiness(idx, c);
  assert.deepEqual(r.checks.map((k) => k.label), [
    "1 of 1 tasks still open",
    "1 capability not written yet",
    "1 spec named in the proposal is not written",
    "1 requirement has no scenario",
    "1 requirement it modifies or removes is not in the main specs",
    "1 requirement it adds is already in the main specs",
  ]);
  for (const k of r.checks) assert.notEqual(k.label, k.goal, k.id);
  for (const k of world().c && L.readiness(world().idx, world().c).checks) assert.equal(k.label, k.goal, k.id);
});
test("readiness: with no tasks the check says so, and says whether tasks.md is missing or has none", () => {
  let { idx, c } = world({ "changes/mine/tasks.md": "" });
  let k = L.readiness(idx, c).checks[0];
  assert.equal(k.ok, false);
  assert.equal(k.label, "No tasks yet", "not \"Every task is done\", which reads as done next to Open");
  assert.equal(k.detail, "tasks.md has no tasks written as - [ ] …");
  ({ idx, c } = world({ "changes/mine/tasks.md": "## 1. Work\n* [ ] 1.1 a star is not a task line\n" }));
  assert.equal(L.readiness(idx, c).checks[0].detail, "tasks.md has no tasks written as - [ ] …");
  ({ idx, c } = world({ "changes/mine/tasks.md": undefined }));
  k = L.readiness(idx, c).checks[0];
  assert.equal(k.label, "No tasks yet");
  assert.equal(k.detail, "There is no tasks.md.");
});
test("readiness: capabilities not written yet", () => {
  const { idx, c } = world({ "changes/mine/proposal.md": proposal({ declared: ["links", "stats"], later: ["One", "Two"] }) });
  const r = L.readiness(idx, c);
  assert.deepEqual(failing(r), ["later"]);
  assert.equal(r.checks[1].label, "2 capabilities not written yet");
});
test("readiness: a spec named in the proposal that has no delta", () => {
  const { idx, c } = world({ "changes/mine/proposal.md": proposal({ declared: ["links", "stats", "ghost"] }) });
  const r = L.readiness(idx, c);
  assert.deepEqual(failing(r), ["planned"]);
  assert.match(r.checks[2].detail, /ghost/);
});
test("readiness: a requirement without a scenario (a removal needs none)", () => {
  const bare = req("ST-01 Count", { scenarios: [] });
  let { idx, c } = world({ "changes/mine/specs/stats/spec.md": "# d\n\n" + delta({ ADDED: [bare] }) });
  assert.deepEqual(failing(L.readiness(idx, c)), ["scenarios"]);
  ({ idx, c } = world({ "changes/mine/specs/links/spec.md": "# d\n\n" + delta({ REMOVED: [req("LNK-02 Expire", { scenarios: [] })] }) }));
  assert.deepEqual(failing(L.readiness(idx, c)), []);
});
test("readiness: modifying or removing something that is not in the main specs", () => {
  const { idx, c } = world({ "changes/mine/specs/links/spec.md": "# d\n\n" + delta({ MODIFIED: [req("LNK-99 Nothing like it")] }) });
  const r = L.readiness(idx, c);
  assert.deepEqual(failing(r), ["exists"]);
  assert.match(r.checks[4].detail, /Nothing like it/);
});
test("readiness: the match is by spec and requirement name, ignoring case and trailing spaces", () => {
  const { idx, c } = world({ "changes/mine/specs/links/spec.md": "# d\n\n" + delta({ MODIFIED: [req("LNK-02 EXPIRE ")] }) });
  assert.deepEqual(failing(L.readiness(idx, c)), []);
});
test("readiness: adding something the main specs already have", () => {
  const { idx, c } = world({ "changes/mine/specs/links/spec.md": "# d\n\n" + delta({ ADDED: [req("LNK-01 Redirect")] }) });
  assert.deepEqual(failing(L.readiness(idx, c)), ["new"]);
});
test("readiness: another change in progress on the same requirement is a note, not a failure", () => {
  const { idx, c } = world({
    "changes/other/proposal.md": proposal({ declared: ["links"] }),
    "changes/other/tasks.md": tasks(0, 1),
    "changes/other/specs/links/spec.md": "# d\n\n" + delta({ MODIFIED: [req("LNK-02 Expire")] }),
  });
  const r = L.readiness(idx, c);
  assert.deepEqual(failing(r), []);
  assert.equal(r.notes.length, 1);
  assert.match(r.notes[0], /other/);
});
test("readiness: an archived change elsewhere is not a clash", () => {
  const { idx, c } = world({
    "changes/archive/2026-12-01-old/proposal.md": proposal(),
    "changes/archive/2026-12-01-old/specs/links/spec.md": "# d\n\n" + delta({ MODIFIED: [req("LNK-02 Expire")] }),
  });
  assert.deepEqual(L.readiness(idx, c).notes, []);
});
test("readiness: with more than four offenders the detail is shortened", () => {
  const many = Array.from({ length: 6 }, (_, i) => req(`X-${i + 1} Thing ${i + 1}`, { scenarios: [] }));
  const { idx, c } = world({ "changes/mine/specs/stats/spec.md": "# d\n\n" + delta({ ADDED: many }) });
  assert.match(L.readiness(idx, c).checks[3].detail, /and 2 more/);
});

// ----- ticking a task
test("toggleTaskText: ticks and unticks the n-th task only", () => {
  const text = "## A\n- [ ] one\n- [x] two\n\n## B\n- [ ] three\n";
  assert.equal(L.toggleTaskText(text, 0, true), "## A\n- [x] one\n- [x] two\n\n## B\n- [ ] three\n");
  assert.equal(L.toggleTaskText(text, 1, false), "## A\n- [ ] one\n- [ ] two\n\n## B\n- [ ] three\n");
  assert.equal(L.toggleTaskText(text, 2, true), "## A\n- [ ] one\n- [x] two\n\n## B\n- [x] three\n");   // counted across groups
});
test("toggleTaskText: untouched when the index is out of range, and the file is otherwise byte for byte", () => {
  const text = "intro\r\n\r\n- [ ] a\r\n  - [X] b\r\n- not a task\r\n";
  assert.equal(L.toggleTaskText(text, 9, true), text);
  assert.equal(L.toggleTaskText(text, 1, false), "intro\r\n\r\n- [ ] a\r\n  - [ ] b\r\n- not a task\r\n");
});
test("toggleTaskText: indexes match parseTasks, so the box that was clicked is the line that changes", () => {
  const text = "- [x] loose\n\n## 1. Build\n- [ ] one\n- [X] two\n  - [x] nested\n";
  const items = P.parseTasks(text).groups.flatMap((g) => g.items);
  items.forEach((it, i) => {
    const out = L.toggleTaskText(text, i, !it.done);
    assert.equal(P.parseTasks(out).groups.flatMap((g) => g.items)[i].done, !it.done);
    assert.equal(P.parseTasks(out).total, items.length);
  });
});

// ----- are the file dates worth showing?
const aged = (obj, fn) => folder(Object.fromEntries(Object.entries(obj).map(([p, v], i) => [p, { text: v, mtime: fn(i) }])));
const history = {
  "changes/a/.openspec.yaml": "created: 2026-12-01\n", "changes/a/proposal.md": "## Why\nx", "changes/a/tasks.md": "- [ ] t",
  "changes/archive/2026-12-05-b/.openspec.yaml": "created: 2026-12-04\n", "changes/archive/2026-12-05-b/proposal.md": "x", "changes/archive/2026-12-05-b/tasks.md": "- [x] t",
  "specs/s/spec.md": "# s",
};
test("datesReliable: dates spread over weeks are believed", () => {
  const f = aged(history, (i) => Date.UTC(2026, 11, 1) + i * 3 * 864e5);
  assert.equal(L.datesReliable(P.buildIndex(f), f).ok, true);
});
test("datesReliable: files all written within hours of each other (a checkout) are not believed", () => {
  const f = aged(history, (i) => Date.UTC(2026, 11, 21, 0, 26) + i * 60e3);
  const r = L.datesReliable(P.buildIndex(f), f);
  assert.equal(r.ok, false);
  assert.ok(r.spreadHours < 1 && r.spanDays >= 2);
});
test("datesReliable: a brand-new folder whose changes are also new is believed", () => {
  const f = aged({ "changes/a/.openspec.yaml": "created: 2026-12-21\n", "changes/a/proposal.md": "x", "changes/a/tasks.md": "- [ ] t", "specs/s/spec.md": "# s", "specs/t/spec.md": "# t", "config.yaml": "x" }, (i) => Date.UTC(2026, 11, 21, 9) + i * 60e3);
  assert.equal(L.datesReliable(P.buildIndex(f), f).ok, true);
});
test("datesReliable: too few files to judge counts as reliable", () => {
  const f = aged({ "specs/s/spec.md": "# s" }, () => Date.UTC(2026, 11, 21));
  assert.equal(L.datesReliable(P.buildIndex(f), f).ok, true);
});
test("datesReliable: a few stray old files do not hide a checkout (middle 80% decides)", () => {
  const many = { ...history }; for (let i = 0; i < 20; i++) many[`specs/x${i}/spec.md`] = "# x";
  const f = aged(many, (i) => (i === 0 ? Date.UTC(2026, 10, 1) : Date.UTC(2026, 11, 21, 0, 26) + i * 60e3));
  assert.equal(L.datesReliable(P.buildIndex(f), f).ok, false);
});

test("toggleTaskText: an empty task line is counted the same way as parseTasks counts it", () => {
  const text = "## G\n- [ ] one\n- [ ]\n- [ ] three\n";
  const P = require("../../app/js/parse.js");
  assert.equal(P.parseTasks(text).total, 3);
  assert.equal(L.toggleTaskText(text, 2, true), "## G\n- [ ] one\n- [ ]\n- [x] three\n");
  assert.equal(L.toggleTaskText(text, 1, true), "## G\n- [ ] one\n- [x]\n- [ ] three\n");
});

test("stageOf: every task done but a spec named in the proposal has no delta yet is still implementing", () => {
  const c = (specs) => ({ archived: false, tasks: { done: 2, total: 2 }, later: [], specs });
  assert.equal(L.stageOf(c([{ state: "planned" }])), "doing");
  assert.equal(L.stageOf(c([{ state: "drafting" }])), "ready");
  assert.equal(L.stageOf(c([])), "ready");
});
test("localDay: the calendar day on this machine, zero padded", () => {
  assert.equal(L.localDay(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
  assert.equal(L.localDay(new Date(2026, 11, 31, 0, 1)), "2026-12-31");
});

test("RL-02 codeLinkCheck: empty is fine, http and https with {id} are fine, anything else is refused", () => {
  assert.deepEqual(L.codeLinkCheck(""), { ok: true, empty: true });
  assert.deepEqual(L.codeLinkCheck("   "), { ok: true, empty: true });
  assert.equal(L.codeLinkCheck("https://example.com/search?q={id}").ok, true);
  assert.equal(L.codeLinkCheck("http://example.com/s/{id}").ok, true);
  for (const bad of ["javascript:alert({id})", "JavaScript:alert({id})", "data:text/html,{id}", "ftp://example.com/{id}", "file:///c:/{id}", "//example.com/{id}", "not a url {id}", "https://example.com/search"]) {
    assert.equal(L.codeLinkCheck(bad).ok, false, bad);
    assert.ok(L.codeLinkCheck(bad).error, bad);
  }
  assert.match(L.codeLinkCheck("https://example.com/search").error, /must contain \{id\}/);
  assert.match(L.codeLinkCheck("javascript:alert({id})").error, /must start with http: or https:/);
  assert.match(L.codeLinkCheck("ftp://example.com/{id}").error, /must start with http: or https:/);
  assert.match(L.codeLinkCheck("not a url {id}").error, /not a valid web address/);
});
test("RL-03 codeLink: replaces every {id} and encodes the ID", () => {
  assert.equal(L.codeLink("https://example.com/s?q={id}", "LNK-03"), "https://example.com/s?q=LNK-03");
  assert.equal(L.codeLink("https://example.com/{id}/x?q={id}", "A B"), "https://example.com/A%20B/x?q=A%20B");
  assert.equal(L.codeLink("https://example.com/s?q={id}", "a&b=c#d/é"), "https://example.com/s?q=a%26b%3Dc%23d%2F%C3%A9");
  assert.equal(L.codeLink("  https://example.com/s?q={id}  ", "X-1"), "https://example.com/s?q=X-1");
  assert.equal(L.codeLink('https://example.com/s?q="{id}"', "X-1"), 'https://example.com/s?q="X-1"');
});
test("RL-02 RL-03 codeLink: empty, invalid or hostile templates give no link", () => {
  assert.equal(L.codeLink("", "X-1"), "");
  assert.equal(L.codeLink(undefined, "X-1"), "");
  assert.equal(L.codeLink("javascript:alert({id})", "X-1"), "");
  assert.equal(L.codeLink("https://example.com/search", "X-1"), "");
});

test("RL-07 the two agent instructions in the app are the same lines the README gives", () => {
  const readme = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "..", "README.md"), "utf8").replace(/\r\n?/g, "\n");
  for (const r of [L.ID_RULE, L.AGENT_RULE]) {
    assert.ok(r.length > 40);
    assert.ok(readme.includes("    - " + r + "\n"), "README's config.yaml example must quote the exact line: " + r.slice(0, 30));
  }
});

test("RL-02 codeLinkCheck: scheme case, placeholder case, odd inputs", () => {
  assert.equal(L.codeLinkCheck("HTTPS://example.com/s?q={id}").ok, true);
  assert.equal(L.codeLinkCheck("https://example.com/s?q={ID}").ok, false, "{ID} is not the placeholder");
  assert.equal(L.codeLinkCheck("https://example.com/s?q={ id }").ok, false);
  assert.equal(L.codeLinkCheck("https://{id}.example.com/").ok, true, "the ID may go in the host");
  assert.equal(L.codeLinkCheck("{id}").ok, false);
  assert.equal(L.codeLinkCheck("https:").ok, false);
  assert.equal(L.codeLinkCheck(" \tjavascript:alert({id})").ok, false, "leading blanks do not hide a script link");
  assert.equal(L.codeLinkCheck("java\nscript:alert({id})").ok, false);
  assert.deepEqual(L.codeLinkCheck(null), { ok: true, empty: true });
  assert.deepEqual(L.codeLinkCheck(undefined), { ok: true, empty: true });
  for (const bad of ["vbscript:x({id})", "blob:https://example.com/{id}", "mailto:a@example.com?subject={id}"]) assert.equal(L.codeLinkCheck(bad).ok, false, bad);
});
test("RL-03 codeLink: hostile IDs stay inside the query", () => {
  const t = "https://example.com/s?q={id}";
  for (const id of ['X-1"><img src=x onerror=alert(1)>', "X-1&type=other", "X-1#frag", "X-1/../../admin", "X-1?x=1", "X 1%", "LNK-01\u202e"]) {
    const u = new URL(L.codeLink(t, id));
    assert.equal(u.origin + u.pathname, "https://example.com/s", id);
    assert.equal(u.searchParams.get("q"), id, id);
    assert.equal([...u.searchParams.keys()].length, 1, id);
    assert.equal(u.hash, "", id);
  }
});
test("RL-03 codeLink: numbers and non-strings become text", () => {
  assert.equal(L.codeLink("https://example.com/{id}", 12), "https://example.com/12");
  assert.equal(L.codeLink("https://example.com/{id}", "ADR 0021"), "https://example.com/ADR%200021");
  assert.equal(L.codeLink("https://example.com/{id}", "Matrix row 1-2"), "https://example.com/Matrix%20row%201-2");
});
test("RL-07 ID_RULE asks for an ID at the start of every new requirement", () => {
  assert.match(L.ID_RULE, /new requirement/);
  assert.match(L.ID_RULE, /\bID\b/);
  assert.match(L.ID_RULE, /LNK-04/);
  assert.ok(new RegExp("^(?:" + "[A-Z][A-Z0-9]{1,5}-\\d+" + ")$").test("LNK-04"), "the example is an ID by the default pattern");
});
test("RL-07 both lines can go into a YAML list as plain text: one line, no ': ', no ' #', no leading YAML sign", () => {
  for (const r of [L.ID_RULE, L.AGENT_RULE]) {
    assert.ok(!/[\r\n]/.test(r), "a line break would split the list item: " + r.slice(0, 30));
    assert.ok(!r.includes(": "), "': ' would turn the item into a mapping: " + r.slice(0, 30));
    assert.ok(!r.includes(" #"), "' #' would start a comment");
    assert.ok(!/^[-?:,[\]{}#&*!|>'"%@`]/.test(r), "a YAML sign at the start");
    assert.ok(!/:$/.test(r));
  }
});
test("NV-01 scrollTarget: a step of the history goes back to the position it kept", () => {
  assert.equal(L.scrollTarget({ saved: 217 }), 217);
  assert.equal(L.scrollTarget({ saved: 1.5 }), 1.5);
});
test("NV-01 scrollTarget: a new address, or one kept at the top, opens at the top (or at its requirement)", () => {
  assert.equal(L.scrollTarget({}), null, "nothing kept: a step the user has not been to before");
  assert.equal(L.scrollTarget(), null);
  assert.equal(L.scrollTarget({ saved: undefined }), null);
  assert.equal(L.scrollTarget({ saved: null }), null);
  for (const bad of [-40, NaN, Infinity, "217", {}, [217]]) assert.equal(L.scrollTarget({ saved: bad }), null, `kept ${String(bad)}`);
});
test("NV-01 scrollTarget: kept at the top is kept too, so a page opened at a requirement comes back at the top if left there", () => {
  assert.equal(L.scrollTarget({ saved: 0 }), 0);
});
test("NV-01 scrollTarget: the same link clicked again opens at the top, whatever was kept", () => {
  assert.equal(L.scrollTarget({ top: true, saved: 217 }), null);
  assert.equal(L.scrollTarget({ top: true, again: true, current: 300, saved: 217 }), null, "top wins over drawing again in place");
});
test("NV-01 scrollTarget: a page drawn again in place stays where it is now, not where its step was kept", () => {
  assert.equal(L.scrollTarget({ again: true, current: 300, saved: 217 }), 300, "the newest place, not one kept up to 150 ms before");
  assert.equal(L.scrollTarget({ again: true, current: 0, saved: 217 }), 0, "at the top it stays at the top");
  assert.equal(L.scrollTarget({ again: true }), 0);
  assert.equal(L.scrollTarget({ again: true, current: -3 }), 0, "an overscroll on a touch screen counts as the top");
});
test("NV-01 scrollState: keeps what the step held, and the position in whole pixels", () => {
  assert.deepEqual(L.scrollState(null, 216.6), { y: 217 });
  assert.deepEqual(L.scrollState(undefined, 0), { y: 0 });
  assert.deepEqual(L.scrollState({ y: 5, other: "kept" }, 40.2), { y: 40, other: "kept" });
  assert.deepEqual(L.scrollState({ y: 5 }, -12), { y: 0 }, "an overscroll is the top");
  assert.deepEqual(L.scrollState({ y: 5 }, NaN), { y: 0 });
  assert.deepEqual(L.scrollState("a string", 10), { y: 10 }, "a state that is not an object is replaced");
  assert.deepEqual(L.scrollState([1, 2], 10), { y: 10 });
  const before = { y: 1 };
  L.scrollState(before, 99);
  assert.deepEqual(before, { y: 1 }, "the state given is not changed");
});
test("NV-01 scrollState and scrollTarget: a position kept is the position restored", () => {
  for (const y of [1, 80, 216.6, 5000]) assert.equal(L.scrollTarget({ saved: L.scrollState(null, y).y }), Math.round(y));
  assert.equal(L.scrollTarget({ saved: L.scrollState(null, 0).y }), 0);
});
test("NV-01 the page keeps its place soon after the scrolling stops", () => {
  assert.ok(Number.isInteger(L.SCROLL_SAVE_MS) && L.SCROLL_SAVE_MS > 0 && L.SCROLL_SAVE_MS <= 300, `${L.SCROLL_SAVE_MS} ms`);
});
test("NV-01 the viewer uses them: a link keeps the place first, a new page starts at the top at once, Back restores", () => {
  const app = require("node:fs").readFileSync(require("node:path").join(__dirname, "..", "..", "app", "js", "app.js"), "utf8");
  const go = app.slice(app.indexOf("function go(url)"), app.indexOf("\n}", app.indexOf("function go(url)")));
  assert.ok(go.indexOf("scrollKeep.flush()") >= 0 && go.indexOf("scrollKeep.flush()") < go.indexOf("location.hash = url"), "go() keeps the place before the address moves on");
  assert.match(app, /history\.replaceState\(L\.scrollState\(/, "the place is kept in the step of the history");
  assert.match(app, /L\.scrollTarget\(\{/, "where a page goes comes from scrollTarget");
  assert.ok(!/history\.pushState/.test(app), "steps of the history are made by the address only");
  const setView = app.slice(app.indexOf("function setView("), app.indexOf("\n}", app.indexOf("function setView(")));
  assert.match(setView, /scrollTo\(\{ top: 0, behavior: "instant" \}\)/, "a new page starts at the top at once, stopping a smooth scroll under way");
  assert.ok(!/scrollTop = 0/.test(setView));
});
test("FR-01 focusTasks: done of all in the menu, the tasks left in the rail, a tick when all are done", () => {
  assert.deepEqual(L.focusTasks({ done: 30, total: 34 }), { full: "30/34", rail: "4", tip: "30 of 34 tasks done" });
  assert.deepEqual(L.focusTasks({ done: 120, total: 120 }), { full: "120/120", rail: "✓", tip: "120 of 120 tasks done" });
  assert.deepEqual(L.focusTasks({ done: 0, total: 1 }), { full: "0/1", rail: "1", tip: "0 of 1 task done" });
  assert.equal(L.focusTasks({ done: 0, total: 0 }).rail, "0", "no task yet is not all done");
  assert.equal(L.focusTasks(null).full, "0/0");
});
test("RL-09 ruleFoundIn: the example ID in the line may be the team's own; every other word must match", () => {
  for (const [rule, own] of [[L.ID_RULE, "ABC-14"], [L.AGENT_RULE, "ABC-3"], [L.AGENT_RULE, "PAY-120"]]) {
    assert.ok(L.ruleFoundIn(rule.replace(/\bLNK-0\d\b/, own), rule), `${own} in place of the example`);
  }
  assert.ok(L.ruleFoundIn(L.AGENT_RULE.replace("LNK-03", "ABC-3").replace("lnk_03", "abc_3")), "both examples swapped, as a team would");
  assert.equal(L.ruleFoundIn(L.AGENT_RULE.replace("LNK-03", "lnk_03")), false, "not an ID: the line itself warns against that form");
  assert.equal(L.ruleFoundIn(L.AGENT_RULE.replace("lnk_03", "ABC-3")), false, "the wrong-form example in the right form says the opposite");
  assert.equal(L.ruleFoundIn(L.AGENT_RULE.replace("LNK-03", "ABC-3").replace("each test", "some tests")), false, "another word changed");
  assert.equal(L.ruleFoundIn(L.AGENT_RULE.replace("(for example LNK-03) ", "")), false, "the example left out");
});

test("RL-08 ruleFoundIn: the exact line, wherever line breaks and indentation fall", () => {
  const r = L.AGENT_RULE;
  assert.ok(L.ruleFoundIn("# Agents\n\n" + r + "\n"));
  assert.ok(L.ruleFoundIn("context: |\n  " + r + "\n"), "a YAML block");
  const words = r.split(" "), half = Math.floor(words.length / 2);
  assert.ok(L.ruleFoundIn("- " + words.slice(0, half).join(" ") + "\n  " + words.slice(half).join(" ")), "a wrapped Markdown line");
  assert.equal(L.ruleFoundIn(r.replace("LNK-03", "REQ-1")), true, "RL-09 the team's own example ID counts");
  assert.equal(L.ruleFoundIn(r.replace("each test", "every test")), false, "a reworded line is not the line");
  assert.equal(L.ruleFoundIn(r.slice(0, -1)), false, "half a line is not the line");
  assert.equal(L.ruleFoundIn(""), false);
  assert.equal(L.ruleFoundIn(undefined), false);
});
test("RL-08 ruleChecks: one note per place; a place with two files needs only one of them", () => {
  assert.deepEqual(L.ruleChecks([{ names: ["config.yaml"], found: [] }]), [{ state: "missing", text: "Not found in config.yaml." }]);
  assert.deepEqual(L.ruleChecks([{ names: ["config.yaml"], found: ["config.yaml"] }]), [{ state: "found", text: "Found in config.yaml." }]);
  assert.deepEqual(L.ruleChecks([{ names: ["AGENTS.md", "CLAUDE.md"], found: [] }]), [{ state: "missing", text: "Not found in AGENTS.md or CLAUDE.md." }]);
  assert.deepEqual(L.ruleChecks([{ names: ["AGENTS.md", "CLAUDE.md"], found: ["CLAUDE.md"] }]), [{ state: "found", text: "Found in CLAUDE.md." }]);
  assert.deepEqual(L.ruleChecks([{ names: ["AGENTS.md", "CLAUDE.md"], found: ["AGENTS.md", "CLAUDE.md"] }]), [{ state: "found", text: "Found in AGENTS.md and CLAUDE.md." }]);
  assert.deepEqual(L.ruleChecks([{ names: ["AGENTS.md", "CLAUDE.md"], outside: true }]), [{ state: "outside", text: "AGENTS.md and CLAUDE.md are outside the picked folder." }]);
  assert.deepEqual(L.ruleChecks([{ names: ["a", "b", "c"], found: [] }])[0].text, "Not found in a, b or c.");
  assert.deepEqual(L.ruleChecks([{ names: ["config.yaml"], found: [] }, { names: ["AGENTS.md", "CLAUDE.md"], found: ["AGENTS.md"] }]).map((c) => c.state), ["missing", "found"], "in the order given");
  assert.deepEqual(L.ruleChecks([]), []);
});
test("RL-08 ruleFoundIn tells the two lines apart", () => {
  assert.equal(L.ruleFoundIn(L.ID_RULE, L.AGENT_RULE), false);
  assert.equal(L.ruleFoundIn(L.AGENT_RULE, L.ID_RULE), false);
  assert.ok(L.ruleFoundIn("rules:\n  specs:\n    - " + L.ID_RULE, L.ID_RULE));
});
test("spyCurrent: the last requirement whose top passed the line; at the very bottom, the last one", () => {
  assert.equal(L.spyCurrent([], 90, false), -1);
  assert.equal(L.spyCurrent([100, 400, 700], 90, false), 0, "none passed yet: the first");
  assert.equal(L.spyCurrent([-300, 50, 400], 90, false), 1);
  assert.equal(L.spyCurrent([-900, -500, 90], 90, false), 2, "on the line counts");
  assert.equal(L.spyCurrent([-900, 60, 300, 500], 90, true), 3, "at the bottom the last ones cannot reach the line");
  assert.equal(L.spyCurrent([100], 90, true), 0);
});

test("adrNumber reads the number of an ADR reference", () => {
  assert.equal(L.adrNumber("ADR 0023"), 23);
  assert.equal(L.adrNumber("ADR-7"), 7);
  assert.equal(L.adrNumber("LNK-03"), null);
  assert.equal(L.adrNumber("ADR"), null);
});

test("isAdrFile knows the usual file names of a record, and only Markdown", () => {
  for (const name of ["0023-replace-the-contract.md", "adr-0023-x.md", "ADR_23.md", "23.md", "0023.md"]) assert.ok(L.isAdrFile(name, 23), name);
  for (const name of ["0230-x.md", "0002-x.md", "README.md", "0023-x.txt", "template.md"]) assert.ok(!L.isAdrFile(name, 23), name);
  assert.ok(!L.isAdrFile("0023-x.md", null));
});

test("adrMentions finds the lines citing an ADR, in any spelling, active changes first", () => {
  const ms = L.adrMentions([
    ["specs/links/spec.md", "Follows ADR-25."],
    ["changes/archive/2025-01-01-old/design.md", "See adr 025."],
    ["changes/deploy/tasks.md", "- [ ] 1.2 Write ADR 0025\nADR 250 and ADR 0251 are others\nADR 25 again\nADR 25 three\nADR 25 four"],
    ["changes/other/proposal.md", "Nothing here, ADR 0026."],
  ], 25);
  assert.deepEqual(ms.map((m) => [m.path, m.change, m.archived, m.count]), [
    ["changes/deploy/tasks.md", "deploy", false, 4],
    ["specs/links/spec.md", null, false, 1],
    ["changes/archive/2025-01-01-old/design.md", null, true, 1],
  ]);
  assert.deepEqual(ms[0].lines, [{ line: 1, text: "- [ ] 1.2 Write ADR 0025" }, { line: 3, text: "ADR 25 again" }, { line: 4, text: "ADR 25 three" }]);
  assert.deepEqual(L.adrMentions([["a.md", "ADR 25"]], null), []);
});

test("adrDirCheck takes a folder inside the repository, and empty turns ADR records off", () => {
  assert.deepEqual(L.adrDirCheck("docs/adr"), { ok: true, dir: "docs/adr" });
  assert.deepEqual(L.adrDirCheck(" ./docs\\decisions/ "), { ok: true, dir: "docs/decisions" });
  assert.deepEqual(L.adrDirCheck(""), { ok: true, dir: "" });
  for (const bad of ["/etc", "C:/adr", "../adr", "docs/../../x", "docs//adr"]) assert.equal(L.adrDirCheck(bad).ok, false, bad);
});

const isId = (t) => /^(?:ADR \d+|LNK-\d+)$/.test(t);
test("mdLinkParts splits a line into text and links, keeping the text around them", () => {
  assert.deepEqual(L.mdLinkParts("**Replaces:** [ADR 0021](0021-x.md) and [ADR 0023](0023-y.md).", isId), [
    { text: "**Replaces:** " },
    { text: "ADR 0021", target: "0021-x.md", kind: "ref" },
    { text: " and " },
    { text: "ADR 0023", target: "0023-y.md", kind: "ref" },
    { text: "." },
  ]);
  assert.deepEqual(L.mdLinkParts("no link here", isId), [{ text: "no link here" }]);
  assert.deepEqual(L.mdLinkParts("", isId), []);
});

test("mdLinkParts: a web address is a web link; a relative file is a file link", () => {
  assert.deepEqual(L.mdLinkParts("[guide](https://example.com/g)", isId), [{ text: "guide", target: "https://example.com/g", kind: "web" }]);
  assert.equal(L.mdLinkParts("[site](HTTP://EXAMPLE.COM)", isId)[0].kind, "web");
  assert.equal(L.mdLinkParts("[mail](mailto:a@example.com)", isId)[0].kind, "web");
  assert.equal(L.mdLinkParts("[notes](notes.md)", isId)[0].kind, "file");
  assert.equal(L.mdLinkParts("[ADR 0021](0021-x.md)", null)[0].kind, "file", "with IDs off, an ID is not a ref");
});

test("mdLinkParts never makes a dangerous scheme a web link", () => {
  for (const target of ["javascript:alert(1)", "JavaScript:alert(1)", "data:text/html,x", "vbscript:x", "file:///etc/passwd", "//evil.example/x"])
    for (const p of L.mdLinkParts(`[click](${target})`, isId)) assert.notEqual(p.kind, "web", target);
});

test("mdLinkParts reads a title and angle brackets, and leaves broken links as text", () => {
  assert.deepEqual(L.mdLinkParts('[a](b.md "Title")', isId), [{ text: "a", target: "b.md", kind: "file" }]);
  assert.deepEqual(L.mdLinkParts("[a](<b.md>)", isId), [{ text: "a", target: "b.md", kind: "file" }]);
  for (const s of ["[a] (b.md)", "[a](b c.md)", "[](b.md)", "[a](", "a](b.md)"]) assert.ok(L.mdLinkParts(s, isId).every((p) => !p.kind), s);
});

// ---------- the menu on the left: slide-in on a narrow screen, rail of icons on a wide one ----------
test("menuButton on a wide screen narrows the menu to a rail and widens it again", () => {
  assert.deepEqual(L.menuButton({ rail: false }), { action: "rail", title: "Collapse the menu to icons — press [", label: "Collapse the menu", expanded: true });
  assert.deepEqual(L.menuButton({ rail: true }), { action: "rail", title: "Expand the menu — press [", label: "Expand the menu", expanded: false });
  assert.deepEqual(L.menuButton(), L.menuButton({ narrow: false, rail: false, open: false }), "the full menu on a wide screen by default");
});

test("menuButton on a narrow screen slides the menu in and out, whatever the rail setting", () => {
  assert.deepEqual(L.menuButton({ narrow: true, open: false }), { action: "slide", title: "Menu", label: "Open the menu", expanded: false });
  assert.deepEqual(L.menuButton({ narrow: true, open: true }), { action: "slide", title: "Close the menu", label: "Close the menu", expanded: true });
  for (const open of [false, true]) assert.deepEqual(L.menuButton({ narrow: true, rail: true, open }), L.menuButton({ narrow: true, rail: false, open }), "the rail does not apply");
});

test("menuButton: the open state of the slide-in plays no part on a wide screen", () => {
  for (const rail of [false, true]) assert.deepEqual(L.menuButton({ rail, open: true }), L.menuButton({ rail, open: false }));
});

test("isMenuKey takes a plain [ only, and never while typing or with a dialog open", () => {
  assert.equal(L.isMenuKey({ key: "[" }), true);
  for (const e of [{ key: "]" }, { key: "{" }, { key: "[", ctrlKey: true }, { key: "[", metaKey: true }, { key: "[", altKey: true }]) assert.equal(L.isMenuKey(e), false, JSON.stringify(e));
  assert.equal(L.isMenuKey({ key: "[" }, { typing: true }), false);
  assert.equal(L.isMenuKey({ key: "[" }, { dialog: true }), false);
  assert.equal(L.isMenuKey(null), false);
  assert.equal(L.isMenuKey(undefined, { typing: false }), false);
});

test("railSaved turns the rail on only for the saved value 1", () => {
  assert.equal(L.railSaved("1"), true);
  for (const v of [null, undefined, "", "0", "true", "yes", 1]) assert.equal(L.railSaved(v), false, String(v));
});

test("reqState: in a delta spec, what that spec does to the requirement", () => {
  assert.deepEqual(L.reqState([], { scope: "flight", change: "c", kind: "ADDED" }), { state: "added", changes: ["c"], archived: false });
  assert.deepEqual(L.reqState([], { scope: "flight", change: "c", kind: "REMOVED" }).state, "removed");
  assert.deepEqual(L.reqState([], { scope: "archive", change: "old", kind: "MODIFIED" }).state, "modified");
  assert.deepEqual(L.reqState([], null), { state: "", changes: [], archived: false });
});

test("reqState: in a main spec, what the active changes do to it; removed wins, other specs and IDs do not count", () => {
  const main = { scope: "current", cap: "links", ids: ["LNK-01"], name: "A short link is created" };
  const fl = (change, kind, more = {}) => ({ scope: "flight", change, cap: "links", kind, ids: ["LNK-01"], ...more });
  assert.deepEqual(L.reqState([main], main), { state: "", changes: [], archived: false }, "untouched");
  assert.deepEqual(L.reqState([main, fl("edit", "MODIFIED")], main), { state: "modified", changes: ["edit"], archived: false });
  assert.deepEqual(L.reqState([main, fl("edit", "MODIFIED"), fl("drop-b", "REMOVED"), fl("drop-a", "REMOVED")], main), { state: "removed", changes: ["drop-a", "drop-b"], archived: false });
  assert.deepEqual(L.reqState([main, fl("ren", "RENAMED"), fl("edit", "MODIFIED")], main).state, "modified");
  assert.deepEqual(L.reqState([main, fl("other", "REMOVED", { cap: "accounts" }), fl("x", "REMOVED", { ids: ["LNK-02"] }), fl("add", "ADDED")], main).state, "", "another spec, another ID, or an addition in flight");
  const noId = { scope: "current", cap: "links", ids: [], name: "Links expire" };
  assert.deepEqual(L.reqState([fl("c", "REMOVED", { ids: [], name: " links expire " })], noId), { state: "removed", changes: ["c"], archived: false }, "by name when there is no ID");
});

test("reqState: with no active change on it, a main-spec requirement shows the latest archived change that touched it", () => {
  const main = { scope: "current", cap: "links", ids: ["LNK-01"], name: "A short link is created" };
  const ar = (change, kind) => ({ scope: "archive", change, cap: "links", kind, ids: ["LNK-01"] });
  assert.deepEqual(L.reqState([ar("2026-01-02-add-links", "ADDED")], main), { state: "added", changes: ["2026-01-02-add-links"], archived: true });
  assert.deepEqual(L.reqState([ar("2026-03-01-tweak", "MODIFIED"), ar("2026-01-02-add-links", "ADDED")], main), { state: "modified", changes: ["2026-03-01-tweak"], archived: true }, "the latest wins");
  assert.deepEqual(L.reqState([ar("2026-01-02-add-links", "ADDED"), { scope: "flight", change: "edit", cap: "links", kind: "MODIFIED", ids: ["LNK-01"] }], main), { state: "modified", changes: ["edit"], archived: false }, "an active change comes first");
  assert.deepEqual(L.reqState([ar("2026-01-02-old", "REMOVED")], main).state, "", "an archived removal says nothing of a requirement still here");
});

test("tocTip: the bar line says what the changes do to the requirement, and by which change", () => {
  const st = (state, changes = [], archived = false) => ({ state, changes, archived });
  const line = (...a) => L.tocTip(...a).split("\n")[0];
  assert.equal(line(st("added", ["c"]), true, null), "Bar, green: added by this change");
  assert.equal(line(st("modified", ["a", "b"]), false, null), "Bar, amber: modified by a, b");
  assert.equal(line(st("removed", ["drop"]), false, null), "Bar, red: removed by drop");
  assert.equal(line(st("renamed", ["r"]), true, null), "Bar, blue: renamed by this change");
  assert.equal(line(st("added", ["2026-01-02-add"], true), false, null), "Bar, green: added by 2026-01-02-add (archived)");
  assert.equal(line(st("added", ["2026-01-02-add"], true), true, null), "Bar, green: added by this change", "in a delta spec the change is this one");
  for (const s of [st(""), st("unknown"), null, undefined]) assert.equal(line(s, false, null), "Bar, grey: no change kept here adds, modifies or removes it");
});

test("tocTip: the dot line counts the test files that mention it, and names the other files too", () => {
  const dot = (m) => L.tocTip({ state: "" }, false, m).split("\n")[1];
  assert.equal(dot({ test: 1, code: 0, docs: 0 }), "Dot, green: 1 test file mentions it (last code scan)");
  assert.equal(dot({ test: 5, code: 3, docs: 0 }), "Dot, green: 5 test files mention it, and 3 code files (last code scan)");
  assert.equal(dot({ test: 2, code: 1, docs: 2 }), "Dot, green: 2 test files mention it, and 1 code file and 2 docs (last code scan)");
  assert.equal(dot({ test: 0, code: 0, docs: 0 }), "Dot, amber: no test file mentions it (last code scan)");
  assert.equal(dot({ test: 0, code: 1, docs: 0 }), "Dot, amber: no test file mentions it; 1 code file does (last code scan)");
  assert.equal(dot({ test: 0, code: 2, docs: 1 }), "Dot, amber: no test file mentions it; 2 code files and 1 doc do (last code scan)");
  assert.equal(dot({ test: 0, code: 0, docs: 1 }), "Dot, amber: no test file mentions it; 1 doc does (last code scan)");
  assert.equal(dot({}), "Dot, amber: no test file mentions it (last code scan)", "missing counts are none");
  assert.equal(dot(null), "No dot: Scan code, at the top, shows which tests mention each requirement");
});

test("SC-17 SC-24 tocTip: with no dot, the reason, and where to act: the one Scan code, at the top, not a page elsewhere", () => {
  const why = (w) => L.tocTip({ state: "" }, false, null, w).split("\n")[1];
  assert.equal(why("noscan"), L.NO_DOT.noscan);
  assert.match(why("noscan"), /Scan code, at the top,/);
  assert.equal(why("noid"), "No dot: it has no ID, so the code scan cannot look for it");
  assert.equal(why("nofolder"), "No dot: to see which tests mention it, open the repository folder instead of the openspec folder");
  assert.equal(why("other"), L.NO_DOT.noscan, "an unknown reason falls back to the scan");
  assert.match(L.tocTip({ state: "" }, false, { test: 1 }, "noid"), /Dot, green/, "a scan result wins over any reason");
  for (const t of Object.values(L.NO_DOT)) assert.doesNotMatch(t, /Dashboard/, "never sends the reader to another page");
});

test("tocTip is always two lines, the bar first", () => {
  for (const m of [null, { test: 0 }, { test: 3, code: 1 }]) {
    const t = L.tocTip({ state: "removed", changes: ["x"] }, false, m).split("\n");
    assert.equal(t.length, 2); assert.match(t[0], /^Bar, red: /); assert.match(t[1], /^(Dot|No dot)/);
  }
});

test("isFocus: only the change you focus on, and never with no focus or no name", () => {
  assert.equal(L.isFocus("add-analytics", "add-analytics"), true);
  assert.equal(L.isFocus("add-analytics", "expiring-links"), false);
  assert.equal(L.isFocus("add-analytics", "add-analytics-2"), false, "a longer name is another change");
  for (const [f, n] of [[null, "x"], [undefined, "x"], ["", "x"], ["x", ""], ["x", null], [null, null]]) assert.equal(L.isFocus(f, n), false, `${f} / ${n}`);
});

test("focusText puts the star before the focus in a plain-text list, and leaves other names alone", () => {
  assert.equal(L.FOCUS_STAR, "★");
  assert.equal(L.FOCUS_TIP, "Your focus");
  assert.equal(L.focusText("add-analytics", "2026-12-17-add-analytics", "2026-12-17-add-analytics"), "★ add-analytics", "the label may be a short name");
  assert.equal(L.focusText("expiring-links", "add-analytics", "expiring-links"), "expiring-links");
  assert.equal(L.focusText("x", null, "x"), "x");
  assert.equal(L.focusText(42, null, "x"), "42", "always a string");
});

// ---------- decision records cited but not written ----------
test("adrOn: an ADR folder and an ID pattern that reads ADR 0001, the suggested one or the team's own", () => {
  const ADR = P.SUGGESTED_IDS.find((x) => x.example.startsWith("ADR")).src;
  assert.equal(L.adrOn([ADR], "docs/adr"), true);
  assert.equal(L.adrOn(["[A-Z][A-Z0-9]{1,5}-\\d+", "ADR\\s\\d{4}"], "docs/adr"), true, "a pattern of their own");
  assert.equal(L.adrOn(P.DEFAULTS.ids, "docs/adr"), false, "the built-in pattern does not read ADR 0001");
  assert.equal(L.adrOn([ADR], ""), false, "no folder, no records");
  assert.equal(L.adrOn(["(unclosed", ADR], "docs/adr"), true, "a broken pattern is skipped");
  assert.equal(L.adrOn(null, "docs/adr"), false);
});

test("changeSummary: PL-01 a folded Pipeline card's one line, the specs and what was done to their requirements", () => {
  assert.equal(L.changeSummary([{ name: "a", added: 2, modified: 6, removed: 0 }, { name: "b", removed: 2 }, { name: "c" }]), "3 specs · 2 added, 6 modified, 2 removed");
  assert.equal(L.changeSummary([{ name: "a", added: 1 }]), "1 spec · 1 added");
  assert.equal(L.changeSummary([{ name: "a" }]), "1 spec", "a spec with nothing counted yet");
  assert.equal(L.changeSummary([]), "no spec");
  assert.equal(L.changeSummary(undefined), "no spec");
});

test("cutAt: PL-02 PL-03 how many show before the button; never a button for one left over", () => {
  assert.deepEqual(L.PIPE, { archived: 5, specs: 3 });
  assert.equal(L.cutAt(9, 5), 5);
  assert.equal(L.cutAt(7, 5), 5, "two hidden");
  assert.equal(L.cutAt(6, 5), 6, "one would be hidden: all show");
  assert.equal(L.cutAt(5, 5), 5);
  assert.equal(L.cutAt(0, 5), 0);
  assert.equal(L.cutAt(5, 3), 3);
  assert.equal(L.cutAt(4, 3), 4);
});

test("adrHint: AD-HINT ADR records off, an ADR folder set and ADRs cited: what to say; otherwise nothing", () => {
  const ADR = P.SUGGESTED_IDS.find((x) => x.example.startsWith("ADR")).src;
  const cited = L.adrCited([["changes/a/design.md", "ADR 0021 and ADR 99"]]);
  const h = L.adrHint(P.DEFAULTS.ids, "docs/adr", cited);
  assert.deepEqual({ count: h.count, first: h.first }, { count: 2, first: "ADR 0021" });
  assert.equal(h.text, "The openspec folder cites ADR 0021 and 1 more, but ADR records are off: no ID pattern reads ADR numbers.");
  assert.equal(L.adrHint(P.DEFAULTS.ids, "docs/adr", cited.slice(0, 1)).text, "The openspec folder cites ADR 0021, but ADR records are off: no ID pattern reads ADR numbers.", "one is named on its own");
  assert.equal(L.adrHint([...P.DEFAULTS.ids, ADR], "docs/adr", cited), null, "records on: the tile counts them instead");
  assert.equal(L.adrHint(["ADR\\s\\d{4}"], "docs/adr", cited), null, "a pattern of the team's own turns them on too");
  assert.equal(L.adrHint(P.DEFAULTS.ids, "", cited), null, "an empty ADR folder: no records wanted");
  assert.equal(L.adrHint(P.DEFAULTS.ids, "docs/adr", []), null, "nothing cited");
  assert.equal(L.adrHint(P.DEFAULTS.ids, "docs/adr", null), null);
  assert.equal(L.adrHint(null, "docs/adr", cited).count, 2, "no patterns at all");
});

test("adrCited: every ADR the files cite, in any spelling, in number order, with the files and active changes", () => {
  const c = L.adrCited([
    ["changes/deploy/tasks.md", "- [ ] Write ADR 0025, see also ADR-3 and adr 25"],
    ["changes/deploy/design.md", "Per ADR 25."],
    ["specs/host/spec.md", "**Reason**: ADR 0025"],
    ["changes/archive/2026-01-01-old/design.md", "ADR 0003 and ADR 0250, not ADR 25000"],
    ["specs/x/spec.md", "No records here. ADRs in general, ADR folder."],
  ]);
  assert.deepEqual(c.map((x) => [x.n, x.label]), [[3, "ADR 0003"], [25, "ADR 0025"], [250, "ADR 0250"], [25000, "ADR 25000"]]);
  assert.deepEqual(c[1].files, ["changes/deploy/design.md", "changes/deploy/tasks.md", "specs/host/spec.md"]);
  assert.deepEqual(c[1].changes, ["deploy"], "an archived change or a main spec is not an active change");
  assert.deepEqual(c[0].changes, ["deploy"]);
  assert.deepEqual(c[2].changes, [], "cited only in the archive");
  assert.deepEqual(L.adrCited([]), []);
  assert.deepEqual(L.adrCited(null), []);
});

test("adrMissing: the cited records with no file of that number in the ADR folder", () => {
  const cited = L.adrCited([["a.md", "ADR 0003, ADR 0025 and ADR 0230"]]);
  assert.deepEqual(L.adrMissing(cited, ["0003-keep-it.md", "adr-0230-x.md", "README.md", "0025-x.txt"]).map((x) => x.label), ["ADR 0025"], "a .txt is not a record");
  assert.deepEqual(L.adrMissing(cited, []).length, 3);
  assert.deepEqual(L.adrMissing(cited, null).length, 3);
  assert.deepEqual(L.adrMissing([], ["0001-x.md"]), []);
});

test("adrRecords: the numbers of the Markdown records in the ADR folder, each once, never a README or a template", () => {
  assert.deepEqual(L.adrRecords(["0002-b.md", "0001-a.md", "README.md", "template.md", "adr-0003-c.md", "ADR_4.md", "0005.md", "0006-x.txt", "0001-again.md", "notes-0007.md"]), [1, 2, 3, 4, 5]);
  assert.deepEqual(L.adrRecords([]), []);
  assert.deepEqual(L.adrRecords(null), []);
  for (const nm of ["0023-replace-the-contract.md", "adr-0023-x.md", "23.md"]) assert.equal(L.adrRecords([nm]).length === 1, L.isAdrFile(nm, 23), nm);
});
