"use strict";
// Pure parsing of OpenSpec files. No DOM, so it can be tested in Node.
(function (root) {
  const REQ_RE = /^### Requirement:\s*(.*?)\s*$/;
  const SCN_RE = /^#### Scenario:\s*(.*?)\s*$/;
  const HEAD_RE = /^#{1,3}\s/;
  // Line breaks as Markdown reads them: CRLF, LF, or a CR on its own. A lone CR left inside a line by an editor would
  // otherwise hide the rest of it from every pattern here, and a requirement title holding one would vanish.
  const EOL_RE = /\r\n|\r|\n/;
  const hasStrayCR = (text) => /\r(?!\n)/.test(String(text || ""));
  const STEP_RE = /^- \*\*(GIVEN|WHEN|THEN|AND)\*\*\s*(.*)$/;
  const SHOWN_RE = /^(GIVEN|WHEN|THEN|AND)\s+(.*)$/;

  // Settings that depend on how a team writes its specs. Defaults suit any OpenSpec folder.
  const DEFAULTS = {
    ids: ["[A-Z][A-Z0-9]{1,5}-\\d+"],        // requirement IDs at the start of a title, as regex sources: REQ-12, FR-3
    later: "^\\s*(Later|Future|Planned)\\b.*:\\s*$",       // the line that introduces "not written yet" bullets in a proposal
  };
  // Other ID styles some teams use, not part of OpenSpec: offered in Settings with an Add button, never on by default
  const SUGGESTED_IDS = [
    { example: "ADR 0021", what: "architecture decision records", src: "ADR[ -]\\d+" },
    { example: "Matrix row 1-2", what: "rows of a requirements matrix", src: "Matrix rows? \\d+(?:\\s*[-,]\\s*\\d+)*" },
  ];
  let idRes = [], laterRe = null;
  function configure(cfg) {
    const c = { ...DEFAULTS, ...(cfg || {}) };
    idRes = c.ids.filter((s) => s && s.trim()).map((s) => new RegExp("^(?:" + s.trim() + ")(?=\\s|$)"));
    laterRe = c.later && c.later.trim() ? new RegExp(c.later.trim(), "i") : null;
  }
  configure();

  // "REQ-1 REQ-2 A section ..." -> ids [REQ-1, REQ-2], name "A section ..." (IDs come from the settings)
  function splitId(title) {
    const ids = [];
    let rest = title;
    for (;;) {
      let hit = "";
      for (const re of idRes) { const m = rest.match(re); if (m && m[0].length > hit.length) hit = m[0]; }
      const after = hit ? rest.slice(hit.length).trim() : "";
      if (!hit || !after) break;
      ids.push(hit.replace(/\s+/g, " "));
      rest = after;
    }
    return { ids, name: rest };
  }

  const showStep = (line) => { const m = line.match(STEP_RE); return m ? m[1] + " " + m[2] : line; };
  const storeStep = (text) => { const m = text.match(SHOWN_RE); return m ? `- **${m[1]}** ${m[2]}` : text; };

  function parseSpec(text) {
    const eol = text.includes("\r\n") ? "\r\n" : text.includes("\n") || !text.includes("\r") ? "\n" : "\r";
    const lines = text.split(EOL_RE);
    let title = "", kind = null, inPurpose = false, inFence = false;
    const purpose = [], starts = [];
    lines.forEach((l, i) => {
      if (l.startsWith("```")) { inFence = !inFence; return; }
      if (inFence) return;
      let m;
      if (!title && /^# /.test(l)) title = l.slice(2).trim();
      else if ((m = l.match(/^## (ADDED|MODIFIED|REMOVED|RENAMED) Requirements/))) { kind = m[1]; inPurpose = false; }
      else if (/^## /.test(l)) { inPurpose = /^## Purpose/.test(l); if (/^## Requirements/.test(l)) kind = null; }
      else if (inPurpose) purpose.push(l);
      if ((m = l.match(REQ_RE))) starts.push({ i, kind, title: m[1] });
    });
    const reqs = starts.map((s) => {
      let end = lines.length, fence = false;
      for (let j = s.i + 1; j < lines.length; j++) {
        if (lines[j].startsWith("```")) { fence = !fence; continue; }   // a "# comment" inside a code block is not a heading
        if (!fence && HEAD_RE.test(lines[j])) { end = j; break; }
      }
      while (end > s.i + 1 && !lines[end - 1].trim()) end--;
      const body = [], scenarios = [];
      let cur = null;
      for (const l of lines.slice(s.i + 1, end)) {
        const m = l.match(SCN_RE);
        if (m) { cur = { title: m[1], steps: [] }; scenarios.push(cur); }
        else if (cur) { if (l.trim()) cur.steps.push(l); }
        else body.push(l);
      }
      const { ids, name } = splitId(s.title);
      return { start: s.i, end, kind: s.kind, title: s.title, ids, name, body: body.join("\n").trim(), scenarios };
    });
    return { title, purpose: purpose.join("\n").trim(), reqs, eol, lines };
  }

  function serializeReq(r) {
    const out = [`### Requirement: ${r.title}`];
    if (r.body) out.push(...r.body.split("\n"));
    for (const s of r.scenarios) out.push("", `#### Scenario: ${s.title}`, ...s.steps);
    return out;
  }

  // Index the requirement gets when spliceReq appends one: after the last ADDED one in a delta, else at the end.
  function newReqIndex(text) {
    const p = parseSpec(text);
    if (!p.reqs.some((r) => r.kind)) return p.reqs.length;
    let last = -1;
    p.reqs.forEach((r, k) => { if (r.kind === "ADDED") last = k; });
    return last >= 0 ? last + 1 : p.reqs.length;
  }

  // Replace requirement number i (or append when i is past the last one).
  function spliceReq(text, i, req) {
    const p = parseSpec(text);
    if (i >= p.reqs.length) {
      // in a delta file a new requirement belongs under "## ADDED Requirements", not under whichever section comes last
      if (p.reqs.some((r) => r.kind)) {
        const lastAdded = [...p.reqs].reverse().find((r) => r.kind === "ADDED");
        if (lastAdded) {
          p.lines.splice(lastAdded.end, 0, "", ...serializeReq(req));
          return p.lines.join(p.eol);
        }
        return text.replace(/\s+$/, "") + p.eol + p.eol + "## ADDED Requirements" + p.eol + p.eol + serializeReq(req).join(p.eol) + p.eol;
      }
      return text.replace(/\s+$/, "") + p.eol + p.eol + serializeReq(req).join(p.eol) + p.eol;
    }
    const { start, end } = p.reqs[i];
    p.lines.splice(start, end - start, ...serializeReq(req));   // a lone CR elsewhere in the file is written back as the file's line ending
    return p.lines.join(p.eol);
  }

  function section(text, name) {
    const lines = text.split(EOL_RE), out = [];
    let on = false;
    for (const l of lines) {
      if (/^## /.test(l)) { on = l.slice(3).trim().toLowerCase() === name.toLowerCase(); continue; }
      if (on) out.push(l);
    }
    return out.join("\n").trim();
  }

  const firstPara = (md) => (md.split(/\n\s*\n/)[0] || "").replace(/\n/g, " ").trim();

  function parseTasks(text) {
    const groups = [];
    let g = null, done = 0, total = 0;
    for (const l of (text || "").split(EOL_RE)) {
      let m;
      if ((m = l.match(/^## (.*)/))) { g = { title: m[1], items: [] }; groups.push(g); }
      else if ((m = l.match(/^[ \t]*- \[( |x|X)\](?:[ \t]+(.*))?$/))) {
        if (!g) { g = { title: "Tasks", items: [] }; groups.push(g); }
        const d = m[1] !== " ";
        g.items.push({ done: d, text: m[2] || "" });
        total++; if (d) done++;
      }
    }
    return { groups: groups.filter((x) => x.items.length), done, total };
  }

  // The proposal's "Capabilities" section: the specs the change says it will add or modify,
  // and the "later" bullets it says are not written yet.
  function capabilities(proposal) {
    const declared = [], later = [];
    let kind = "", inLater = false;
    for (const l of section(proposal, "Capabilities").split(EOL_RE)) {
      let m;
      if ((m = l.match(/^### (New|Modified) Capabilities/i))) { kind = m[1].toLowerCase(); inLater = false; continue; }
      if (laterRe && laterRe.test(l)) { inLater = true; continue; }
      if ((m = l.match(/^- `([^`]+)`\s*:?\s*(.*)$/)) && !inLater) declared.push({ name: m[1], kind: kind || "new", desc: m[2] });
      else if (inLater && (m = l.match(/^- (.*)$/))) later.push(m[1]);
      else if (inLater && /^\S/.test(l) && !/^-/.test(l)) inLater = false;
    }
    return { declared, later };
  }

  // files: Map path -> { text }. Paths are relative to the openspec folder.
  function buildIndex(files) {
    const caps = new Map(), changes = new Map(), reqs = [], other = [], strayCR = [];
    const change = (name, archived) => {
      if (!changes.has(name)) changes.set(name, { name, archived, files: [], deltas: [], proposal: "", design: "", tasksText: "", created: "" });
      return changes.get(name);
    };
    const addReqs = (path, text, base) => {
      const p = parseSpec(text);
      p.reqs.forEach((r, index) => reqs.push({ ...base, ...r, path, index, scenarioCount: r.scenarios.length }));
      return p;
    };
    for (const [path, f] of [...files].sort((a, b) => a[0].localeCompare(b[0]))) {
      const parts = path.split("/");
      if (/\.md$/.test(path) && hasStrayCR(f.text)) strayCR.push(path);
      if (parts[0] === "specs" && parts.length === 3 && parts[2] === "spec.md") {
        const p = addReqs(path, f.text, { cap: parts[1], scope: "current" });
        caps.set(parts[1], { name: parts[1], path, title: p.title, purpose: p.purpose });
      } else if (parts[0] === "changes" && parts.length > 2) {
        const archived = parts[1] === "archive";
        const c = change(archived ? parts[2] : parts[1], archived);
        const rel = parts.slice(archived ? 3 : 2);
        c.files.push(path);
        const relPath = rel.join("/");
        if (relPath === "proposal.md") c.proposal = f.text;
        else if (relPath === "design.md") c.design = f.text;
        else if (relPath === "tasks.md") c.tasksText = f.text;
        else if (relPath === ".openspec.yaml") c.created = (f.text.match(/created:\s*["']?(\d{4}-\d{2}-\d{2})/) || [])[1] || "";   // a date or nothing: it ends up in pages
        else if (rel[0] === "specs" && rel.length === 3 && rel[2] === "spec.md") {
          const p = addReqs(path, f.text, { cap: rel[1], scope: archived ? "archive" : "flight", change: c.name });
          c.deltas.push({ cap: rel[1], path, purpose: p.purpose, count: p.reqs.length });
        }
      } else other.push(path);
    }
    for (const c of changes.values()) {
      c.tasks = parseTasks(c.tasksText);
      c.why = firstPara(section(c.proposal, "Why"));
      // one row per spec the change names or ships, with how far it has got
      const { declared, later } = capabilities(c.proposal);
      const names = [...declared.map((d) => d.name), ...c.deltas.map((d) => d.cap).filter((n) => !declared.some((d) => d.name === n))];
      c.later = c.archived ? [] : later;
      c.specs = names.map((name) => {
        const d = declared.find((x) => x.name === name), delta = c.deltas.find((x) => x.cap === name);
        const mine = reqs.filter((r) => r.change === c.name && r.cap === name);
        const n = (k) => mine.filter((r) => r.kind === k).length;
        // an open change has only drafted what it has a delta file for; the main spec existing says nothing about this change
        const state = delta && delta.count ? (c.archived ? "merged" : "drafting") : c.archived && caps.has(name) ? "merged" : "planned";
        return { name, state, desc: d ? d.desc : "", added: n("ADDED"), modified: n("MODIFIED"), removed: n("REMOVED"), total: mine.length, path: delta ? delta.path : "" };
      });
    }
    const byTitle = new Map();
    for (const r of reqs) if (r.scope !== "current") {
      const k = r.cap + "|" + r.title;
      byTitle.set(k, [...(byTitle.get(k) || []), r]);
    }
    for (const r of reqs) r.touchedBy = r.scope === "current" ? byTitle.get(r.cap + "|" + r.title) || [] : [];
    return { caps, changes, reqs, other, strayCR };
  }

  const api = { EOL_RE, hasStrayCR, splitId, parseSpec, serializeReq, spliceReq, newReqIndex, showStep, storeStep, section, firstPara, parseTasks, capabilities, buildIndex, configure, DEFAULTS, SUGGESTED_IDS };
  if (typeof module !== "undefined") module.exports = api; else root.SpecParse = api;
})(typeof window !== "undefined" ? window : globalThis);
