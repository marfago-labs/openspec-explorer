"use strict";
// Pure rules behind the interface: change stage, spec state labels, archive readiness,
// quiet changes, dates. No DOM and no globals: everything a rule needs is passed in,
// so it can be tested in Node.
(function (root) {
  const STAGES = [
    { id: "proposed", label: "Proposed", icon: "○", help: "No task done yet" },
    { id: "doing", label: "Implementing", icon: "◐", help: "Some tasks done" },
    { id: "ready", label: "Ready to archive", icon: "●", help: "Every task done and nothing left to write" },
    { id: "archived", label: "Archived", icon: "✓", help: "Merged into the specs" },
  ];

  // proposed -> implementing -> ready to archive -> archived, worked out from the tasks (OpenSpec stores no stage)
  function stageOf(c) {
    if (c.archived) return "archived";
    const allDone = c.tasks.total > 0 && c.tasks.done === c.tasks.total;
    const unwritten = c.later.length || (c.specs || []).some((s) => s.state === "planned");   // named in the proposal, no delta file yet
    if (allDone && !unwritten) return "ready";   // tasks done but specs still to write: not ready
    if (allDone) return "doing";
    return c.tasks.done ? "doing" : "proposed";
  }

  // a spec drafted inside a change whose tasks are all done is waiting to be merged, not still being written
  const specKey = (c, s) => (s.state === "drafting" && stageOf(c) === "ready" ? "ready" : s.state);
  const specCounts = (x) => [x.added && `${x.added} added`, x.modified && `${x.modified} modified`, x.removed && `${x.removed} removed`].filter(Boolean).join(", ");
  // PL-01 a collapsed Pipeline card's one line: how many specs the change touches and what it did to their requirements
  function changeSummary(specs) {
    const n = (specs || []).length;
    if (!n) return "no spec";
    const sum = (k) => specs.reduce((a, s) => a + (s[k] || 0), 0);
    const c = specCounts({ added: sum("added"), modified: sum("modified"), removed: sum("removed") });
    return `${n} spec${n === 1 ? "" : "s"}${c ? " · " + c : ""}`;
  }
  // PL-02 PL-03 how much of a Pipeline lane or card shows before its "Show more" button: the rest is one press away.
  // Cut only when at least two would be hidden, so a button never stands in for a single card or spec
  const PIPE = { archived: 5, specs: 3 };
  const cutAt = (n, most) => (n > most + 1 ? most : n);

  const shortNameOf = (n) => n.replace(/^\d{4}-\d\d-\d\d-/, "");
  const shortName = (c) => (c.archived ? shortNameOf(c.name) : c.name);
  const archivedOn = (c) => { const m = c.archived && c.name.match(/^(\d{4}-\d\d-\d\d)-/); return m ? m[1] : ""; };
  const dayNum = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
  // the calendar day on this machine as YYYY-MM-DD (toISOString would give the UTC day, which can be a day off)
  const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const dayStr = (n) => new Date(n * 864e5).toISOString().slice(0, 10);

  function ago(ms, now) {
    const s = Math.round((now - ms) / 1000);
    if (s < 90) return "just now";
    if (s < 5400) return Math.round(s / 60) + " min ago";
    if (s < 129600) return Math.round(s / 3600) + " h ago";
    return localDay(new Date(ms));
  }
  const daysSince = (ms, now) => Math.floor((now - ms) / 864e5);

  // in-progress changes none of whose files was edited for staleDays or more (file dates are the only evidence)
  function quietChanges(idx, files, staleDays, now) {
    const limit = (staleDays || 7) * 864e5;
    return [...idx.changes.values()].filter((c) => !c.archived).map((c) => {
      const ts = c.files.map((p) => files.get(p) && files.get(p).mtime).filter(Boolean);
      return { c, last: ts.length ? Math.max(...ts) : 0 };
    }).filter((x) => x.last && now - x.last >= limit).sort((p, q) => p.last - q.last);
  }

  // File dates only mean something if they record real edits. After a git checkout, clone, copy or unzip most
  // files get the same moment. Judge by the middle 80% of file dates: if they sit within a day of each other
  // while the changes themselves (created: dates and archive folder names) span two days or more, the dates are
  // not trustworthy and the viewer must not present them as "last edited".
  function datesReliable(idx, files) {
    const ts = [...files].filter(([p]) => /\.(md|ya?ml)$/.test(p)).map(([, f]) => f.mtime).filter(Boolean).sort((a, b) => a - b);
    if (ts.length < 6) return { ok: true, spreadHours: 0, spanDays: 0 };           // too few to judge
    const lo = ts[Math.floor(ts.length * 0.1)], hi = ts[Math.ceil(ts.length * 0.9) - 1];
    const spreadHours = (hi - lo) / 36e5;
    const days = [...idx.changes.values()].map((c) => c.created || archivedOn(c)).filter(Boolean).map(dayNum).filter(Number.isFinite);
    const spanDays = days.length ? Math.max(...days) - Math.min(...days) : 0;
    return { ok: !(spreadHours < 24 && spanDays >= 2), spreadHours, spanDays };
  }

  // what can be checked before a change is archived. A guide only: the viewer never archives.
  function readiness(idx, c) {
    const mine = idx.reqs.filter((r) => r.change === c.name);
    const key = (r) => r.cap + "|" + r.name.trim().toLowerCase();
    const main = new Set(idx.reqs.filter((r) => r.scope === "current").map(key));
    const open = c.tasks.total - c.tasks.done, nLater = c.later.length;
    const planned = c.specs.filter((x) => x.state === "planned").map((x) => x.name);
    const noScen = mine.filter((r) => r.kind !== "REMOVED" && !r.scenarioCount);
    const missing = mine.filter((r) => (r.kind === "MODIFIED" || r.kind === "REMOVED") && !main.has(key(r)));
    const dup = mine.filter((r) => r.kind === "ADDED" && main.has(key(r)));
    const names = (rs) => rs.slice(0, 4).map((r) => r.name).join("; ") + (rs.length > 4 ? ` and ${rs.length - 4} more` : "");
    // each check: its goal, which is the heading once it is met, and while it is open a heading that states the fact,
    // so "Open" never sits next to a sentence that reads as done
    const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
    const check = (id, ok, goal, fact, detail = "") => ({ id, ok, goal, label: ok ? goal : fact, detail: ok ? "" : detail });
    const hasTasksFile = (c.files || []).some((p) => /(^|\/)tasks\.md$/.test(p));
    const checks = [
      c.tasks.total
        ? check("tasks", open === 0, "Every task is done", `${open} of ${c.tasks.total} tasks still open`)
        : check("tasks", false, "Every task is done", "No tasks yet", hasTasksFile ? "tasks.md has no tasks written as - [ ] …" : "There is no tasks.md."),
      check("later", !nLater, "Nothing left to write", `${n(nLater, "capability", "capabilities")} not written yet`, "The proposal lists them as still to be written."),
      check("planned", !planned.length, "Every spec named in the proposal is written", `${n(planned.length, "spec named in the proposal is", "specs named in the proposal are")} not written`, `Not written: ${planned.join(", ")}.`),
      check("scenarios", !noScen.length, "Every requirement has a scenario", `${n(noScen.length, "requirement has", "requirements have")} no scenario`, `Without one: ${names(noScen)}.`),
      check("exists", !missing.length, "What it modifies or removes exists in the main specs", `${n(missing.length, "requirement it modifies or removes is", "requirements it modifies or removes are")} not in the main specs`, `Not found: ${names(missing)}.`),
      check("new", !dup.length, "What it adds is not already in the main specs", `${n(dup.length, "requirement it adds is", "requirements it adds are")} already in the main specs`, `Already there: ${names(dup)}.`),
    ];
    const mineKeys = new Set(mine.map(key));
    const clash = [...idx.changes.values()].filter((o) => !o.archived && o !== c && idx.reqs.some((r) => r.change === o.name && mineKeys.has(key(r)))).map((o) => o.name);
    const notes = clash.length ? [`Also touched by ${clash.join(", ")}: agree which change is archived first.`] : [];
    return { checks, notes, passed: checks.filter((k) => k.ok).length };
  }

  // tick or untick the n-th task checkbox (counted over the whole file); everything else stays byte for byte
  function toggleTaskText(text, n, checked) {
    let k = -1;
    return text.replace(/^([ \t]*- \[)( |x|X)(\])(?=[ \t]|$)/gm, (m, a, b, c) => (++k === n ? a + (checked ? "x" : " ") + c : m));
  }

  // RL-02 "Code search link" setting: a URL template with {id}. Only http(s) is allowed, so it cannot become a javascript: link.
  function codeLinkCheck(template) {
    const t = String(template || "").trim();
    if (!t) return { ok: true, empty: true };
    let u;
    try { u = new URL(t.split("{id}").join("x")); } catch { return { ok: false, error: "Code search link is not a valid web address." }; }
    if (u.protocol !== "http:" && u.protocol !== "https:") return { ok: false, error: "Code search link must start with http: or https:." };
    if (!t.includes("{id}")) return { ok: false, error: "Code search link must contain {id}, where the requirement ID goes." };
    return { ok: true };
  }
  // RL-03 the address to search for one ID, or "" when the setting is empty or not valid
  function codeLink(template, id) {
    const c = codeLinkCheck(template);
    return c.ok && !c.empty ? String(template).trim().split("{id}").join(encodeURIComponent(String(id))) : "";
  }
  // RL-07 the one-line instruction that asks AI agents to give each new requirement an ID (for rules.specs; README gives the same line)
  const ID_RULE = "Start the name of every new requirement with an ID, the next free number with the prefix its capability already uses (for example LNK-04), or a new short prefix in capitals for a new capability. Never reuse or renumber an ID.";
  // RL-07 the one-line instruction that asks AI agents to carry requirement IDs into tests and code (README gives the same line)
  const AGENT_RULE = "When a requirement has an ID, write that exact ID (for example LNK-03) in each test that covers it, in the test title where the language allows, otherwise in its docstring or a comment. Also put it in a comment at the code that implements it. Never change its form, such as writing lnk_03.";
  // Both lines go into YAML lists as plain text, so neither may hold ": " or " #".
  // RL-08 whether a file holds the instruction; line breaks and indentation (a YAML block, a wrapped Markdown line) do not count
  const squash = (t) => String(t || "").replace(/\s+/g, " ").trim();
  // RL-09 the examples in a line are there to be swapped for the team's own: "(for example LNK-03)" takes any ID, and
  // "writing lnk_03" any ID in the wrong form it warns against. Every other word must match
  const EXAMPLES = [/\(for example [A-Z][A-Z0-9]{1,5}-\d+\)/, /writing [a-z][a-z0-9]{1,5}_\d+/];
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function ruleFoundIn(text, rule = AGENT_RULE) {
    const t = squash(text);
    let rest = squash(rule), re = "";
    for (const ex of EXAMPLES) {
      const m = ex.exec(rest);
      if (!m) continue;
      re += reEsc(rest.slice(0, m.index)) + ex.source;
      rest = rest.slice(m.index + m[0].length);
    }
    return new RegExp(re + reEsc(rest)).test(t);
  }
  // RL-08 the notes under each line. groups: [{ names, found, outside }] in the order shown; each group needs the line in one of its files.
  // outside: the files could not be reached (only the openspec folder was picked).
  const joinNames = (names, word) => names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " " + word + " " + names[names.length - 1];
  function ruleChecks(groups) {
    return groups.map((g) => g.outside
      ? { state: "outside", text: `${joinNames(g.names, "and")} ${g.names.length > 1 ? "are" : "is"} outside the picked folder.` }
      : g.found.length ? { state: "found", text: `Found in ${joinNames(g.found, "and")}.` }
      : { state: "missing", text: `Not found in ${joinNames(g.names, "or")}.` });
  }
  // The requirement to mark in the list beside a spec. tops: each requirement's top on screen; line: the reading line.
  // The last ones can never reach the line, so at the very bottom of the page the last one counts.
  function spyCurrent(tops, line, atBottom) {
    if (!tops.length) return -1;
    if (atBottom) return tops.length - 1;
    let cur = 0;
    tops.forEach((t, i) => { if (t <= line) cur = i; });
    return cur;
  }
  // What the page says about its own version. version: APP_VERSION; build: APP_BUILD (null for a copy run from local files).
  // A release is a build made exactly at the tag of its own version, with no uncommitted changes. Anything else says so.
  function versionInfo(version, build) {
    const v = String(version || "?");
    if (!build) return { release: false, kind: "local", label: `${v} (local files)`,
      detail: `Version ${v}, run from local files. They may hold changes made after that release.` };
    const at = build.commit ? ` from commit ${build.commit}` : "", on = build.date ? ` on ${build.date}` : "";
    const dirty = build.dirty ? " It also holds changes that were not committed." : "";
    if (build.tag === "v" + v && build.ahead === 0 && !build.dirty) return { release: true, kind: "release", label: v, detail: `Release ${v}, built${on}${at}.` };
    if (build.tag && build.ahead > 0) {
      const base = build.tag.replace(/^v/, "");
      return { release: false, kind: "preview", label: `${base}+${build.ahead} (${build.commit})`,
        detail: `Not a release: ${build.ahead} commit${build.ahead === 1 ? "" : "s"} after ${base}, built${on}${at}.${dirty}` };
    }
    if (build.tag && build.tag !== "v" + v) return { release: false, kind: "preview", label: `${v} (${build.commit})`,
      detail: `Not a release: built at tag ${build.tag}, but the page says ${v}${on}${at}.${dirty}` };
    return { release: false, kind: "preview", label: `${v} (${build.commit || "unknown"})`, detail: `Not a release: built${on}${at}.${dirty}` };
  }
  // A different build on the server, for the "new version" notice. text: js/build.js as the server has it now.
  // Gives the served build when its commit differs from this page's, else null. A copy run from local files has no
  // commit and is never compared.
  function parseBuild(text) {
    const m = String(text || "").match(/^const APP_BUILD = (.*);[ \t]*$/m);
    if (!m) return null;
    try { const b = JSON.parse(m[1]); return b && typeof b === "object" && typeof b.commit === "string" && b.commit ? b : null; } catch { return null; }
  }
  function newerBuild(current, text) {
    if (!current || !current.commit) return null;
    const served = parseBuild(text);
    return served && served.commit !== current.commit ? served : null;
  }
  // The served build's version as the page would show it: "0.3.0", or "0.2.0+4 (abc1234)" between releases.
  function buildLabel(build) {
    return build.tag ? versionInfo(build.tag.replace(/^v/, ""), build).label : build.commit;
  }
  // What the page shows about a newer version, so "Later" never hides it for good:
  // the bar until Later; after Later, a button at the top that brings the bar back; in the help dialog, a line with
  // Reload while one is known. check: "" | "checking" | "same" | "failed", the last check asked for in the help dialog.
  function updateView({ found, dismissed = "", check = "" } = {}) {
    const has = !!(found && found.commit);
    return {
      bar: has && found.commit !== dismissed,
      chip: has && found.commit === dismissed,
      line: has ? `${buildLabel(found)} is available.` : "",
      msg: has ? "" : check === "checking" ? "Checking…" : check === "same" ? "This is the newest version."
        : check === "failed" ? "Could not check: the server did not answer." : "",
    };
  }
  // Links in the help dialog. The changelog is the one this copy was built from: the release tag, the commit of a
  // build between releases, or main for local files (which commit they hold is not known).
  const REPO = "https://github.com/marfago-labs/openspec-explorer";
  // the files of this very copy: a release at its tag, a build between releases at its commit, local files at main
  function linkRef(version, build) {
    return versionInfo(version, build).release ? "v" + version : build && build.commit ? build.commit : "main";
  }
  function projectLinks(version, build) {
    const ref = linkRef(version, build);
    return [
      { id: "repo", label: "Source code", url: REPO },
      { id: "readme", label: "README", url: REPO + "#readme" },
      { id: "changelog", label: "Changelog", url: `${REPO}/blob/${encodeURIComponent(ref)}/CHANGELOG.md` },
      { id: "issues", label: "Report a problem", url: REPO + "/issues" },
    ];
  }
  // NV-01 Back and Forward return to where the page was. Where a page about to be drawn goes: null for the top (or the
  // requirement its address names). top: the same link clicked again; again: the page drawn again in place, which stays
  // where it is (current); otherwise the position its step of the history kept (saved), if any, the top included: a page
  // opened at a requirement and scrolled up to the top before leaving comes back at the top, not at the requirement
  function scrollTarget({ top = false, again = false, current = 0, saved } = {}) {
    if (top) return null;
    if (again) return Math.max(0, current || 0);
    return typeof saved === "number" && Number.isFinite(saved) && saved >= 0 ? saved : null;
  }
  // what a step of the history keeps: whatever it held, and the position in whole pixels
  function scrollState(state, y) {
    const keep = state && typeof state === "object" && !Array.isArray(state) ? state : {};
    return { ...keep, y: Number.isFinite(y) ? Math.max(0, Math.round(y)) : 0 };
  }
  const SCROLL_SAVE_MS = 150;   // kept this long after the scrolling stops, or at once when a link is followed
  // FR-01 the Focus count in the menu: "30/34" tasks done, and in the narrow rail the tasks left, "4", or "✓" when every
  // task is done (a change with no task yet: "0"), so the badge stays one short figure like the others
  function focusTasks(t) {
    const done = t ? t.done : 0, total = t ? t.total : 0, left = total - done;
    return { full: `${done}/${total}`, rail: total && !left ? "✓" : String(left), tip: `${done} of ${total} task${total === 1 ? "" : "s"} done` };
  }
  // SF-02 the copyright line of the footer: the holder and years in LICENSE (a unit test keeps the two the same)
  const COPYRIGHT = { year: "2026-2027", holder: "Marco Fago" };
  // SF-01 the links at the foot of the start screen: the licence of this very copy, its source, where to report a problem
  function startLinks(version, build) {
    const by = Object.fromEntries(projectLinks(version, build).map((l) => [l.id, l]));
    return [{ id: "licence", label: "MIT licence", url: `${REPO}/blob/${encodeURIComponent(linkRef(version, build))}/LICENSE` }, by.repo, by.issues];
  }
  // ADR links (only with the ADR pattern on in Settings): the number in a reference ("ADR 0023", "ADR-23"), whether a file
  // name is that record ("0023-title.md", "adr-0023-title.md"), and the ADR folder setting: a folder inside the repository
  function adrDirCheck(dir) {
    const d = String(dir || "").trim().replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
    if (!d) return { ok: true, dir: "" };
    if (/^\/|^[A-Za-z]:/.test(d) || d.split("/").some((p) => !p || p === "." || p === "..")) return { ok: false, error: "The ADR folder must be a folder inside the repository, such as docs/adr." };
    return { ok: true, dir: d };
  }
  function adrNumber(ref) { const m = /^ADR[ -]?(\d+)$/i.exec(String(ref).trim()); return m ? Number(m[1]) : null; }
  // What happens to a requirement, for the bar beside it in the list next to a spec. In a delta spec: what that spec does
  // to it (added, modified, removed, renamed). In a main spec: what the active changes do to it, removed winning over
  // modified and renamed; when none touches it, what the latest archived change that did did (the "ADDED by …" chip on
  // the card), marked archived; and nothing when no change kept here touches it. Matched by an ID in common or, with no
  // ID, by name. Archive folders start with their date, so the last name is the latest
  const STATE_RANK = { removed: 3, modified: 2, renamed: 1 };
  function reqState(reqs, r) {
    const none = { state: "", changes: [], archived: false };
    if (!r) return none;
    if (r.kind) return { state: String(r.kind).toLowerCase(), changes: r.change ? [r.change] : [], archived: r.scope === "archive" };
    if (r.scope !== "current") return none;
    const ids = new Set(r.ids || []), name = String(r.name || "").trim().toLowerCase();
    const hit = (x) => x.cap === r.cap && (ids.size ? (x.ids || []).some((id) => ids.has(id)) : !!name && String(x.name || "").trim().toLowerCase() === name);
    let state = "", changes = [], last = null;
    for (const x of reqs || []) {
      if (!x.kind || !hit(x)) continue;
      const k = String(x.kind).toLowerCase();
      if (x.scope === "archive") { if (k !== "removed" && (!last || x.change > last.change)) last = x; continue; }
      if (x.scope !== "flight" || !STATE_RANK[k]) continue;
      if (STATE_RANK[k] > (STATE_RANK[state] || 0)) { state = k; changes = []; }
      if (k === state && !changes.includes(x.change)) changes.push(x.change);
    }
    if (state) return { state, changes: changes.sort(), archived: false };
    return last ? { state: String(last.kind).toLowerCase(), changes: [last.change], archived: true } : none;
  }

  // The tooltip of a row in that list: what its bar and its dot mean, as two lines. st: reqState's answer; inDelta: the row
  // is in a delta spec (its change is "this change"); m: the files that mention the requirement in the last code scan, as
  // counts { test, code, docs }, or null when there is no scan or the requirement has no ID to look for
  const BAR = { added: ["green", "added"], modified: ["amber", "modified"], removed: ["red", "removed"], renamed: ["blue", "renamed"] };
  // Why a row has no dot, when it has none: no code scan yet, no ID to look for, or no repository folder to scan
  const NO_DOT = {
    noscan: "No dot: Scan code, at the top, shows which tests mention each requirement",
    noid: "No dot: it has no ID, so the code scan cannot look for it",
    nofolder: "No dot: to see which tests mention it, open the repository folder instead of the openspec folder",
  };
  function tocTip(st, inDelta, m, why = "noscan") {
    const b = BAR[st && st.state];
    const bar = !b ? "Bar, grey: no change kept here adds, modifies or removes it"
      : `Bar, ${b[0]}: ${b[1]} by ${inDelta ? "this change" : `${st.changes.join(", ")}${st.archived ? " (archived)" : ""}`}`;
    if (!m) return bar + "\n" + (NO_DOT[why] || NO_DOT.noscan);
    const n = (c, one, many) => `${c} ${c === 1 ? one : many}`;
    const test = Math.max(0, m.test | 0), code = Math.max(0, m.code | 0), docs = Math.max(0, m.docs | 0);
    const others = [code ? n(code, "code file", "code files") : "", docs ? n(docs, "doc", "docs") : ""].filter(Boolean).join(" and ");
    const dot = test
      ? `Dot, green: ${n(test, "test file mentions", "test files mention")} it${others ? `, and ${others}` : ""}`
      : `Dot, amber: no test file mentions it${others ? `; ${others} ${code + docs === 1 ? "does" : "do"}` : ""}`;
    return `${bar}\n${dot} (last code scan)`;
  }

  // The change you focus on is marked with a star wherever a change is named. isFocus: whether a name is that change
  // (no focus, or an empty name, is never it); focusText: the plain-text form for a list such as a <select>, the star first
  const FOCUS_STAR = "★", FOCUS_TIP = "Your focus";
  const isFocus = (focus, name) => !!focus && !!name && String(focus) === String(name);
  const focusText = (label, focus, name) => (isFocus(focus, name) ? `${FOCUS_STAR} ${label}` : String(label));

  // The widest screen on which the menu on the left is a slide-in; wider, it can narrow to a rail. style.css uses the same
  // numbers in its @media rules (max-width: 900px and min-width: 901px), and a unit test keeps the two in step
  const NARROW_MAX = 900, NARROW_QUERY = `(max-width: ${NARROW_MAX}px)`;
  const isNarrow = (width) => Number(width) <= NARROW_MAX;

  // The menu button at the top left. On a narrow screen it slides the full menu in and out; on a wide one it narrows the
  // menu to a rail of icons and counts, and widens it again. What it does and what it says, for the state the page is in
  function menuButton({ narrow = false, rail = false, open = false } = {}) {
    if (narrow) return { action: "slide", title: open ? "Close the menu" : "Menu", label: open ? "Close the menu" : "Open the menu", expanded: !!open };
    return { action: "rail", title: rail ? "Expand the menu — press [" : "Collapse the menu to icons — press [", label: rail ? "Expand the menu" : "Collapse the menu", expanded: !rail };
  }
  // [ works the menu button from the keyboard: never with Ctrl, Alt or Cmd, nor while typing in a field or a dialog is open
  function isMenuKey(e, { typing = false, dialog = false } = {}) {
    return !!e && e.key === "[" && !e.ctrlKey && !e.metaKey && !e.altKey && !typing && !dialog;
  }
  // the rail, as saved between visits: "1" means on; anything else (nothing saved, an old or broken value) means the full menu
  const railSaved = (v) => v === "1";

  // The lines of the openspec files that cite ADR n (ADR 25, ADR-0025, adr 025), for an ADR with no file yet: which change
  // plans it. entries: [path, text] pairs. Active changes first, then path order, at most `most` lines each; a change's own files name it
  function adrMentions(entries, n, most = 3) {
    if (n == null) return [];
    const re = new RegExp(`\\bADR[ -]?0*${Number(n)}(?!\\d)`, "i"), out = [];
    for (const [path, text] of entries) {
      const lines = [];
      String(text || "").split(/\r?\n/).forEach((t, i) => { if (re.test(t)) lines.push({ line: i + 1, text: t.trim() }); });
      if (!lines.length) continue;
      const m = /^changes\/(?!archive\/)([^/]+)\//.exec(path);
      out.push({ path, change: m ? m[1] : null, archived: /^changes\/archive\//.test(path), count: lines.length, lines: lines.slice(0, most) });
    }
    const rank = (x) => (x.change ? 0 : x.archived ? 2 : 1);   // active changes first, the archive last
    return out.sort((a, b) => rank(a) - rank(b) || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  }
  // ADR records are on when the ADR folder is set and one of the team's ID patterns reads "ADR 0001" as an ID (the
  // suggested ADR pattern, or one of their own)
  function adrOn(patterns, dir) {
    if (!dir) return false;
    return (patterns || []).some((p) => { try { return new RegExp(`^(?:${p})$`).test("ADR 0001"); } catch { return false; } });
  }
  // AD-HINT ADR records are off but the openspec files cite ADRs and an ADR folder is set: what to say, so the team is told
  // instead of seeing nothing. null when they are on, when the ADR folder is empty (no records wanted) or nothing cites one.
  // cited: adrCited's list, which reads "ADR 0021" whatever the ID patterns are
  function adrHint(patterns, dir, cited) {
    if (!dir || adrOn(patterns, dir) || !(cited && cited.length)) return null;
    const n = cited.length, first = cited[0].label;
    return { count: n, first, text: `The openspec folder cites ${n === 1 ? first : `${first} and ${n - 1} more`}, but ADR records are off: no ID pattern reads ADR numbers.` };
  }
  // Every ADR the openspec files cite, in number order: how it is written (ADR 0025), the files that cite it, and the
  // active changes among them. entries: [path, text] pairs
  function adrCited(entries) {
    const by = new Map(), re = /\bADR[ -]?0*(\d+)(?!\d)/gi;
    for (const [path, text] of entries || []) {
      for (const m of String(text || "").matchAll(re)) {
        const n = Number(m[1]);
        if (!by.has(n)) by.set(n, { n, label: `ADR ${String(n).padStart(4, "0")}`, files: [], changes: [] });
        const c = by.get(n);
        if (!c.files.includes(path)) c.files.push(path);
        const ch = /^changes\/(?!archive\/)([^/]+)\//.exec(path);
        if (ch && !c.changes.includes(ch[1])) c.changes.push(ch[1]);
      }
    }
    return [...by.values()].sort((a, b) => a.n - b.n).map((c) => ({ ...c, files: c.files.sort(), changes: c.changes.sort() }));
  }
  // The numbers of the records in the ADR folder, given the names of its files: Markdown files named by a number, as
  // isAdrFile reads them ("0023-title.md", "adr-0023.md"); a README or a template is not a record. Sorted, each once
  function adrRecords(names) {
    const out = new Set();
    for (const nm of names || []) { const m = /^(?:adr[-_ ]?)?(\d+)(?:[-_ .][^/]*)?\.md$/i.exec(nm); if (m) out.add(Number(m[1])); }
    return [...out].sort((a, b) => a - b);
  }
  // The cited records with no file in the ADR folder, given the names of the files there
  const adrMissing = (cited, names) => (cited || []).filter((c) => !(names || []).some((nm) => isAdrFile(nm, c.n)));

  function isAdrFile(name, n) { const m = /^(?:adr[-_ ]?)?(\d+)(?:[-_ .][^/]*)?\.md$/i.exec(name); return !!m && n != null && Number(m[1]) === n; }

  // [text](target) in Markdown, split out of a line: plain text parts, and links of three kinds. "ref" when the text is an
  // ID (isRef says so), "web" for an http:, https: or mailto: address, and "file" for anything else, which includes a
  // relative file the page cannot place and any other scheme (javascript: and the like are never made clickable)
  const MD_LINK = /\[([^\]\n]+)\]\(\s*<?([^()\s<>]+)>?(?:\s+"[^"]*")?\s*\)/g;
  function mdLinkParts(s, isRef) {
    const str = String(s), out = [];
    let at = 0;
    for (const m of str.matchAll(MD_LINK)) {
      if (m.index > at) out.push({ text: str.slice(at, m.index) });
      const [all, text, target] = m;
      out.push({ text, target, kind: isRef && isRef(text) ? "ref" : /^(https?:|mailto:)/i.test(target) ? "web" : "file" });
      at = m.index + all.length;
    }
    if (at < str.length) out.push({ text: str.slice(at) });
    return out;
  }

  // MD-01 a line of Markdown split into plain text, `code` and **bold** pieces. A code span binds tighter than bold, as
  // on GitHub: bold may hold code spans (the piece's text is then split again), "**a `b** c`" is "**a " and the code
  // "b** c", and a backtick with no partner is only a character. Bold never holds a single *, as before, and as on GitHub
  // it does not open before a space or close after one, so "** and **" is text.
  const MD_INLINE = /(`[^`]*`|\*\*(?!\s)(?:`[^`]*`|`(?![^`]*`)|[^*`])+(?<!\s)\*\*)/;
  function mdInlineParts(s) {
    const out = [];
    // split() puts what the pattern matched at the odd places: only those are code or bold, whatever the text looks like
    String(s).split(MD_INLINE).forEach((part, i) => {
      if (!part) return;
      if (i % 2 === 0) out.push({ kind: "text", text: part });
      else if (part[0] === "`") out.push({ kind: "code", text: part.slice(1, -1) });
      else out.push({ kind: "bold", text: part.slice(2, -2) });
    });
    return out;
  }

  // MD-02 the cells of a table row, as GitHub reads them: the pipes at either end are dropped, every other pipe splits,
  // also inside a code span, unless it is written \| (then it is a | in the cell). Cells are trimmed.
  function mdCells(line) {
    let s = String(line).trim();
    if (s.startsWith("|")) s = s.slice(1);
    if (s.endsWith("|") && !/(^|[^\\])(\\\\)*\\\|$/.test(s)) s = s.slice(0, -1);
    const cells = [];
    let cur = "";
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === "\\" && i + 1 < s.length) {
        cur += s[i + 1] === "|" ? "|" : c + s[i + 1];
        i++;
      } else if (c === "|") { cells.push(cur.trim()); cur = ""; }
      else cur += c;
    }
    cells.push(cur.trim());
    return cells;
  }

  // MD-03 the delimiter row under a table's header: every cell is dashes, with a colon at either end for the alignment.
  // It needs a pipe, so that a lone "---" stays a rule. Returns one alignment per column ("left", "center", "right"
  // or ""), or null when the line is not a delimiter row.
  function mdAlign(line) {
    if (!String(line).includes("|")) return null;
    const cells = mdCells(line);
    if (!cells.every((c) => /^:?-+:?$/.test(c))) return null;
    return cells.map((c) => (c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : c.startsWith(":") ? "left" : ""));
  }

  // MD-04 a table starting at lines[i]: a header row with a pipe, a delimiter row with as many cells, then every
  // following line with a pipe, up to a blank line, a heading or a code fence. A short row gets empty cells and a
  // long one loses its extra cells, so every row has the header's columns. Returns null when no table starts there.
  function mdTable(lines, i) {
    const head = lines[i], delim = lines[i + 1];
    if (head == null || delim == null || !head.includes("|")) return null;
    const align = mdAlign(delim);
    const cols = mdCells(head);
    if (!align || align.length !== cols.length) return null;
    const rows = [];
    let j = i + 2;
    for (; j < lines.length; j++) {
      const l = lines[j];
      if (!l.trim() || !l.includes("|") || /^\s*(#{1,6}\s|```)/.test(l)) break;
      const cells = mdCells(l).slice(0, cols.length);
      while (cells.length < cols.length) cells.push("");
      rows.push(cells);
    }
    return { head: cols, align, rows, next: j };
  }

  const api = { NO_DOT, REPO, mdLinkParts, mdInlineParts, mdCells, mdAlign, mdTable, adrDirCheck, adrNumber, adrMentions, isAdrFile, adrOn, adrHint, adrCited, adrMissing, adrRecords, menuButton, isMenuKey, railSaved, reqState, tocTip, NARROW_MAX, NARROW_QUERY, isNarrow, FOCUS_STAR, FOCUS_TIP, isFocus, focusText, projectLinks, startLinks, COPYRIGHT, focusTasks, scrollTarget, scrollState, SCROLL_SAVE_MS, versionInfo, parseBuild, newerBuild, buildLabel, updateView, spyCurrent, AGENT_RULE, ID_RULE, ruleFoundIn, ruleChecks, codeLinkCheck, codeLink, STAGES, stageOf, specKey, specCounts, changeSummary, PIPE, cutAt, shortNameOf, shortName, archivedOn, dayNum, dayStr, localDay, ago, daysSince, quietChanges, datesReliable, readiness, toggleTaskText };
  if (typeof module !== "undefined") module.exports = api; else root.SpecLogic = api;
})(typeof window !== "undefined" ? window : globalThis);
