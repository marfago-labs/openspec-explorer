"use strict";
// Dashboard: numbers, charts and spec-health checks computed from the index.
// Pure functions (findings, stats) are testable in Node; build() returns HTML.
(function (root) {
  const scanApi = () => (typeof module !== "undefined" ? require("./scan.js") : root.SpecScan);
  const live = (idx) => idx.reqs.filter((r) => r.scope !== "archive"); // current + in progress

  // Each check returns the items that break it. level: critical | warning | info
  function findings(idx, cfg = {}) {
    const cur = idx.reqs.filter((r) => r.scope === "current");
    const lv = live(idx).filter((r) => r.kind !== "REMOVED");
    const req = (r, note) => ({ label: `${r.ids.join(" ")} ${r.name}`.trim(), where: r.cap, url: `/f/${encodeURIComponent(r.path)}?r=${r.index}`, note });
    const stepsMissing = (r) => r.scenarios.flatMap((s) => ["GIVEN", "WHEN", "THEN"]
      .filter((k) => !s.steps.some((l) => l.includes(`**${k}**`))).map((k) => `scenario "${s.title}" has no ${k}`));
    const seen = new Map(), dups = [];
    for (const r of cur) { const k = r.cap + "|" + r.title; if (seen.has(k)) dups.push(r); seen.set(k, r); }
    const checks = [
      { id: "no-scenario", level: "critical", title: "Requirements with no scenario",
        help: "A requirement without a scenario cannot be tested.", items: lv.filter((r) => !r.scenarios.length).map((r) => req(r)) },
      { id: "bad-scenario", level: "critical", title: "Scenarios missing a GIVEN, WHEN or THEN",
        help: "Every scenario needs all three parts.", items: lv.flatMap((r) => stepsMissing(r).map((n) => req(r, n))) },
      { id: "no-shall", level: "warning", title: "Statements without SHALL",
        help: "The project writes each rule with SHALL.", items: lv.filter((r) => !/\b(SHALL|MUST)\b/.test(r.body)).map((r) => req(r)) },
      { id: "dup", level: "warning", title: "Duplicate requirement titles in one capability",
        help: "Two requirements with the same title are ambiguous.", items: dups.map((r) => req(r)) },
      { id: "stray-cr", level: "warning", title: "Files with a carriage return inside a line",
        help: "A CR that is not followed by a line feed, often left by an editor. It counts as a line break here and in Markdown, so it can cut a requirement title in two. Save the file with one kind of line ending.",
        items: (idx.strayCR || []).map((p) => ({ label: p, where: "", url: `/f/${encodeURIComponent(p)}` })) },
      ...(cfg.untraced === false ? [] : [{ id: "untraced", level: "info", title: "Current requirements no change in this folder explains",
        help: "They may predate the changes kept here.", items: cur.filter((r) => !r.touchedBy.length).map((r) => req(r)) }]),
    ];
    // SC-11 only after a code scan, only for main specs: drafts in open changes may not have tests yet
    if (cfg.scan && cfg.scan.byId) {
      checks.push({ id: "no-test", level: "info", title: "Requirements with an ID that no test mentions",
        help: `From the last code scan. A mention is not proof that a scenario is covered; drafts in open changes are not checked. ${scanApi().testRule(cfg.scanRules)}`,
        items: testStats(idx, cfg.scan).untested.map((r) => req(r)) });
    }
    // only for a team that keeps ADRs (the ADR pattern is on and the ADR folder exists): records cited but not written
    if (cfg.adr) {
      checks.push({ id: "adr-missing", level: "info", title: "Decision records cited but not written",
        help: `ADRs the openspec folder cites that have no file in ${cfg.adr.dir}/. An active change may plan one it has not written yet. ADRs are not part of OpenSpec.`,
        items: cfg.adr.missing.map((m) => ({ label: m.label, url: `/adr?n=${encodeURIComponent(m.label)}`,
          where: m.changes.length ? `cited by ${m.changes.join(", ")}` : "cited",
          note: `${m.files.length} file${m.files.length === 1 ? "" : "s"}` })) });
    }
    const ready = [...idx.changes.values()].filter((c) => !c.archived && c.tasks.total && c.tasks.done === c.tasks.total && !c.later.length && !c.specs.some((s) => s.state === "planned")); // same rule as the change stage
    checks.push({ id: "archive-ready", level: "info", title: "Changes with every task done but not archived",
      help: "Candidates to archive.", items: ready.map((c) => ({ label: c.name, where: `${c.tasks.done}/${c.tasks.total} tasks`, url: `/c/${encodeURIComponent(c.name)}` })) });
    const empty = [...idx.changes.values()].filter((c) => !c.archived && !c.tasks.total);
    checks.push({ id: "no-tasks", level: "warning", title: "Active changes with no tasks",
      help: "Nothing says what has to be done.", items: empty.map((c) => ({ label: c.name, where: "", url: `/c/${encodeURIComponent(c.name)}` })) });
    return checks;
  }

  // The main-spec requirements a scan can look for (they have an ID), and which of them a test file mentions.
  // Without a scan, scanned is false and only the counts that need no scan are filled.
  function testStats(idx, scan) {
    const cur = idx.reqs.filter((r) => r.scope === "current" && r.kind !== "REMOVED");
    const withId = cur.filter((r) => r.ids.length);
    const has = (r) => r.ids.some((id) => ((scan && scan.byId && scan.byId.get(id)) || []).some((m) => m.kind === "test"));
    const scanned = !!(scan && scan.byId);
    return { scanned, withId: withId.length, noId: cur.length - withId.length,
      tested: scanned ? withId.filter(has).length : 0, untested: scanned ? withId.filter((r) => !has(r)) : [] };
  }

  // Per capability, after a code scan: the main-spec requirements a test mentions, those none mentions, and those with no
  // ID, which a scan cannot look for. null before a scan. Same rule as testStats, so the parts add up to its tile
  function capTests(idx, scan) {
    if (!(scan && scan.byId)) return null;
    const has = (r) => r.ids.some((id) => (scan.byId.get(id) || []).some((m) => m.kind === "test"));
    const out = new Map();
    for (const c of idx.caps.values()) out.set(c.name, { tested: 0, untested: 0, noId: 0 });
    for (const r of idx.reqs) {
      if (r.scope !== "current" || r.kind === "REMOVED" || !out.has(r.cap)) continue;
      const t = out.get(r.cap);
      if (!r.ids.length) t.noId++; else if (has(r)) t.tested++; else t.untested++;
    }
    return out;
  }

  function stats(idx) {
    const cur = idx.reqs.filter((r) => r.scope === "current");
    const scen = cur.reduce((n, r) => n + r.scenarioCount, 0);
    const active = [...idx.changes.values()].filter((c) => !c.archived);
    const t = active.reduce((a, c) => [a[0] + c.tasks.done, a[1] + c.tasks.total], [0, 0]);
    const perCap = [...idx.caps.values()].map((c) => ({ name: c.name, path: c.path, n: cur.filter((r) => r.cap === c.name).length,
      s: cur.filter((r) => r.cap === c.name).reduce((n, r) => n + r.scenarioCount, 0) })).sort((a, b) => b.n - a.n);
    const dist = [0, 0, 0, 0, 0]; // 0,1,2,3,4+ scenarios
    for (const r of cur) dist[Math.min(r.scenarioCount, 4)]++;
    const timeline = [...idx.changes.values()].map((c) => {
      const rs = idx.reqs.filter((r) => r.change === c.name);
      const k = (x) => rs.filter((r) => r.kind === x).length;
      return { name: c.name, archived: c.archived, created: c.created || c.name.slice(0, 10), ADDED: k("ADDED"), MODIFIED: k("MODIFIED"), REMOVED: k("REMOVED") };
    }).sort((a, b) => a.created.localeCompare(b.created) || a.name.localeCompare(b.name));
    return { cur, scen, active, tasks: t, perCap, dist, timeline };
  }

  const LEVEL = { critical: ["✕", "Critical"], warning: ["▲", "Warning"], info: ["i", "Info"], ok: ["✓", "OK"] };

  // The tile that says how many main-spec requirements a test mentions; before a scan it says how to find out.
  function testTile(idx, scan, tile) {
    const t = testStats(idx, scan);
    if (!t.withId) return tile("With a test", "–", "No requirement in the main specs has an ID to look for.");
    if (!t.scanned) return tile("With a test", "–", `Press <b>Scan code</b> at the top to see which requirements a test mentions.`);
    const n = t.untested.length;
    return tile("With a test", `${t.tested} of ${t.withId}`, n ? `<a data-openchk="no-test">${n} with no test</a>` : "every one with an ID");
  }

  // The tile for a team that keeps ADRs: the records in the ADR folder, how many the openspec folder cites, and whether
  // each cited one is written; a link to the Spec health entry when some are not. Nothing when ADR records are off, unless
  // the openspec folder cites ADRs (AD-HINT): then it says so, with a link that adds the ADR pattern
  function adrTile(adr, tile, hint) {
    if (!adr) return hint ? tile("Decision records", "–", `${hint.text} <a data-adron>Add the ADR pattern</a>`) : "";
    const n = adr.missing.length;
    if (!adr.cited) return tile("Decision records", adr.records, "none cited");
    return tile("Decision records", adr.records, `${adr.cited} cited · ${n ? `<a data-openchk="adr-missing">${n} not written</a>` : "all written"}`);
  }

  function build(idx, h) {
    const { esc, enc } = h;
    const s = stats(idx), checks = findings(idx, h.cfg);
    const issues = checks.filter((c) => c.level !== "info").reduce((n, c) => n + c.items.length, 0);
    const tip = (v, l) => `data-tv="${esc(v)}" data-tl="${esc(l)}" tabindex="0"`;
    const tile = (label, value, sub) => `<div class="tile"><div class="tl">${esc(label)}</div><div class="tv">${esc(value)}</div>${sub ? `<div class="ts">${sub}</div>` : ""}</div>`;
    const table = (head, rows) => `<details class="tview"><summary>Table view</summary><table class="rtable"><thead><tr>${head.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></details>`;

    // A: requirements per capability (ranked horizontal bars, one hue); after a code scan each bar splits into the ones a
    // test mentions (green), the ones none mentions (amber) and the ones with no ID to look for (grey), as the dots do
    const maxN = Math.max(1, ...s.perCap.map((c) => c.n));
    const ct = capTests(idx, h.cfg && h.cfg.scan);
    const TPARTS = [["tested", "t-ok", "a test mentions it", "a test mentions them"], ["untested", "t-none", "no test mentions it", "no test mentions them"], ["noId", "t-noid", "no ID to look for", "no ID to look for"]];
    const capBars = s.perCap.map((c) => {
      const t = ct && ct.get(c.name);
      const bar = !t || !c.n ? `<i class="hbar" style="width:${(c.n / maxN) * 100}%" ${tip(c.n + " requirements", `${c.name} · ${c.s} scenarios`)}></i>`
        : TPARTS.filter(([k]) => t[k]).map(([k, cls, one, many]) => `<i class="seg ${cls}" style="flex:${t[k]}" ${tip(`${t[k]} of ${c.n} requirements`, `${c.name}: ${t[k] === 1 ? one : many}`)}>${t[k] / c.n >= 0.12 ? t[k] : ""}</i>`).join("");
      return `<div class="hrow" data-go="${esc("/f/" + enc(c.path))}">
      <span class="hl">${esc(c.name)}</span>
      <span class="htrack${t && c.n ? " stack" : ""}" style="${t && c.n ? `width:${(c.n / maxN) * 100}%` : ""}">${bar}</span>
      <span class="hv">${c.n}</span></div>`;
    }).join("");
    const capLegend = ct ? `<div class="legend"><span><i class="sw t-ok"></i>a test mentions it</span><span><i class="sw t-none"></i>no test</span>${[...ct.values()].some((t) => t.noId) ? `<span><i class="sw t-noid"></i>no ID</span>` : ""}</div>` : "";
    const capTable = ct
      ? table(["Capability", "Requirements", "Scenarios", "With a test", "No test", "No ID"], s.perCap.map((c) => { const t = ct.get(c.name); return [c.name, c.n, c.s, t.tested, t.untested, t.noId]; }))
      : table(["Capability", "Requirements", "Scenarios"], s.perCap.map((c) => [c.name, c.n, c.s]));

    // B: scenarios per requirement (columns)
    const maxD = Math.max(1, ...s.dist);
    const labels = ["0", "1", "2", "3", "4+"];
    const cols = s.dist.map((n, i) => `<div class="col"><span class="cv">${n}</span>
      <i class="cbar ${i === 0 && n ? "zero" : ""}" style="height:${Math.max(n ? 4 : 0, (n / maxD) * 110)}px" ${tip(n + " requirements", i === 0 && n ? "no scenario yet: each needs one" : labels[i] + " scenarios each")}></i>
      <span class="cl">${labels[i]}</span></div>`).join("");

    // C: what each change did (stacked horizontal bar)
    const maxT = Math.max(1, ...s.timeline.map((c) => c.ADDED + c.MODIFIED + c.REMOVED));
    const KINDS = [["ADDED", "k-added"], ["MODIFIED", "k-modified"], ["REMOVED", "k-removed"]];   // colours as the badges (style.css)
    const tl = s.timeline.map((c) => {
      const tot = c.ADDED + c.MODIFIED + c.REMOVED;
      return `<div class="hrow wide" data-go="/c/${enc(c.name)}"><span class="hl" title="${esc(c.name)}">${esc(c.name)}${h.star ? h.star(c.name) : ""}${c.archived ? "" : ' <em class="live">active</em>'}</span>
        <span class="htrack stack" style="width:${(tot / maxT) * 100}%">${KINDS.filter(([k]) => c[k]).map(([k, cls]) =>
          `<i class="seg ${cls}" style="flex:${c[k]}" ${tip(c[k] + " " + k.toLowerCase(), c.name)}>${c[k] / tot >= 0.12 ? c[k] : ""}</i>`).join("")}</span>
        <span class="hv">${tot}</span></div>`;
    }).join("");

    // Health
    const health = checks.map((c) => {
      const none = !c.items.length, lvl = none ? "ok" : c.level;
      const [icon, word] = LEVEL[lvl];
      return `<details class="check ${lvl}" id="chk-${c.id}" ${!none && c.level !== "info" ? "open" : ""}>
        <summary><span class="ico" aria-hidden="true">${icon}</span><span class="cw">${word}</span><b>${esc(c.title)}</b><span class="cn">${none ? "none" : c.items.length}</span></summary>
        <p class="meta">${esc(c.help)}</p>
        ${none ? "" : `<ul class="plain">${c.items.map((i) => `<li><a data-go="${esc(i.url)}">${esc(i.label)}</a> <span class="meta">${esc(i.where)}${i.note ? " · " + esc(i.note) : ""}</span></li>`).join("")}</ul>`}</details>`;
    }).join("");

    return `<h1>Dashboard</h1>${h.top || ""}
    <div class="tiles">
      ${tile("Requirements", s.cur.length, `${idx.caps.size} capabilities`)}
      ${tile("Scenarios", s.scen, `${(s.scen / Math.max(1, s.cur.length)).toFixed(1)} per requirement`)}
      ${tile("Active changes", s.active.length, `${s.tasks[0]} of ${s.tasks[1]} tasks done`)}
      ${tile("Health findings", issues, issues ? "critical and warning checks" : "all checks pass")}
      ${testTile(idx, h.cfg && h.cfg.scan, tile)}
      ${adrTile(h.cfg && h.cfg.adr, tile, h.cfg && h.cfg.adrHint)}
    </div>
    <div class="dgrid">
      <section class="dcard"><h2>Requirements per capability</h2>${capLegend}${capBars}
        ${capTable}</section>
      <section class="dcard"><h2>Scenarios per requirement</h2>
        <div class="cols">${cols}</div><p class="meta axis">Number of scenarios in a requirement</p>
        ${table(["Scenarios", "Requirements"], s.dist.map((n, i) => [labels[i], n]))}</section>
    </div>
    <section class="dcard"><h2>What each change did to the requirements</h2>
      <div class="legend">${KINDS.map(([k, cls]) => `<span><i class="sw ${cls}"></i>${k.toLowerCase()}</span>`).join("")}</div>
      ${tl}
      ${table(["Change", "State", "Added", "Modified", "Removed"], s.timeline.map((c) => [c.name, c.archived ? "archived" : "active", c.ADDED, c.MODIFIED, c.REMOVED]))}</section>
    <section class="dcard"><h2>Spec health</h2>${health}</section>`;
  }

  const api = { findings, stats, testStats, testTile, capTests, adrTile, build };
  if (typeof module !== "undefined") module.exports = api; else root.Dashboard = api;
})(typeof window !== "undefined" ? window : globalThis);
