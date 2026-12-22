"use strict";
// Pure rules for comparing several sources (for example one git worktree per branch): what each differs
// in from the base, and where two sources changed the same thing. Works on indexes built by SpecParse;
// no DOM, no globals, nothing is read or written.
(function (root) {
  // line endings and a trailing blank line are not content: git's autocrlf alone makes copies differ byte for byte
  const text = (t) => String(t || "").replace(/\r\n?/g, "\n").replace(/\s+$/, "");
  const reqSig = (r) => [r.body, ...(r.scenarios || []).map((s) => s.title + "\n" + s.steps.join("\n"))].map(text).join("\n--\n");
  const keyOf = (r) => r.cap + "|" + r.title;

  // everything that makes two copies of a change differ
  function changeSig(c, idx) {
    const mine = idx.reqs.filter((r) => r.change === c.name).map((r) => r.kind + ":" + keyOf(r) + ":" + reqSig(r)).sort();
    return [c.proposal, c.design, c.tasksText].map(text).concat(mine).join("\n==\n");
  }
  const currentMap = (idx) => new Map(idx.reqs.filter((r) => r.scope === "current").map((r) => [keyOf(r), r]));
  const changeMap = (idx) => new Map([...idx.changes.values()].map((c) => [c.name, c]));

  // How `other` differs from `base`. Names only: callers decide how to show them.
  function diffSources(base, other) {
    const bc = changeMap(base), oc = changeMap(other);
    const changes = { onlyHere: [], onlyBase: [], archivedHere: [], archivedOnBase: [], differs: [] };
    for (const [name, c] of oc) {
      const b = bc.get(name);
      if (!b) (c.archived ? changes.archivedHere : changes.onlyHere).push(name);
      else if (b.archived && !c.archived) changes.archivedOnBase.push(name);   // finished on the base, still open here
      else if (b.archived !== c.archived) changes.differs.push(name);
      else if (changeSig(b, base) !== changeSig(c, other)) changes.differs.push(name);
    }
    for (const [name, b] of bc) if (!oc.has(name) && !b.archived) changes.onlyBase.push(name);

    const specs = { onlyHere: [], onlyBase: [], changed: [] };
    const bs = new Set([...base.caps.keys()]), os = new Set([...other.caps.keys()]);
    for (const k of os) if (!bs.has(k)) specs.onlyHere.push(k);
    for (const k of bs) if (!os.has(k)) specs.onlyBase.push(k);
    const bm = currentMap(base), om = currentMap(other);
    const byCap = new Map();
    const entry = (cap) => { if (!byCap.has(cap)) byCap.set(cap, { cap, added: [], removed: [], modified: [] }); return byCap.get(cap); };
    for (const [k, r] of om) {
      if (!bs.has(r.cap)) continue;   // a whole new spec is listed under onlyHere
      const b = bm.get(k);
      if (!b) entry(r.cap).added.push(r.title);
      else if (reqSig(b) !== reqSig(r)) entry(r.cap).modified.push(r.title);
    }
    for (const [k, r] of bm) if (os.has(r.cap) && !om.has(k)) entry(r.cap).removed.push(r.title);
    specs.changed = [...byCap.values()].sort((a, b) => a.cap.localeCompare(b.cap));
    for (const k of Object.keys(changes)) changes[k].sort();
    for (const k of ["onlyHere", "onlyBase"]) specs[k].sort();
    return { changes, specs };
  }
  const isSame = (d) => Object.values(d.changes).every((l) => !l.length) && !d.specs.onlyHere.length && !d.specs.onlyBase.length && !d.specs.changed.length;

  // Places where two sources changed the same thing, so merging them is likely to collide.
  // list: [{ key, label, idx }], baseKey: the source the others are measured from.
  function radar(list, baseKey) {
    const base = list.find((s) => s.key === baseKey);
    const others = list.filter((s) => s.key !== baseKey);
    const out = [];
    if (!base || others.length < 2) return out;
    const where = (ss) => ss.map((s) => ({ key: s.key, label: s.label }));

    // 1. the same in-flight change exists in several sources with different content
    const names = new Set();
    for (const s of list) for (const c of s.idx.changes.values()) if (!c.archived) names.add(c.name);
    for (const name of [...names].sort()) {
      const bc = changeMap(base.idx).get(name);
      const bsig = bc && !bc.archived ? changeSig(bc, base.idx) : null;
      const have = others.map((s) => { const c = changeMap(s.idx).get(name); return c && !c.archived ? { s, sig: changeSig(c, s.idx) } : null; })
        .filter(Boolean).filter((x) => x.sig !== bsig);
      if (have.length >= 2 && new Set(have.map((x) => x.sig)).size >= 2)
        out.push({ type: "change", name, where: where(have.map((x) => x.s)), note: "The same change has different content in each of these." });
    }

    // 2. the same requirement of the main specs differs from the base in several sources, in different ways
    const maps = others.map((s) => ({ s, m: currentMap(s.idx) })), bm = currentMap(base.idx);
    const keys = new Set([...bm.keys(), ...maps.flatMap((x) => [...x.m.keys()])]);
    for (const k of [...keys].sort()) {
      const b = bm.get(k), bsig = b ? reqSig(b) : null;
      const changed = maps.map((x) => { const r = x.m.get(k); return { s: x.s, r, sig: r ? reqSig(r) : null }; }).filter((x) => x.sig !== bsig);
      if (changed.length >= 2 && new Set(changed.map((x) => x.sig)).size >= 2) {
        const r = (b || changed.find((x) => x.r).r);
        out.push({ type: "requirement", cap: r.cap, title: r.title, where: where(changed.map((x) => x.s)), note: "Each of these differs from the base, and from each other." });
      }
    }

    // 3. different in-flight changes in different sources touch the same existing requirement
    // (a change the source holds exactly as the base does is not that source's own work, so it is skipped)
    const touch = new Map();   // cap|title -> [{ s, change }]
    const baseChanges = changeMap(base.idx);
    for (const s of others) {
      const mine = changeMap(s.idx);
      const own = (name) => { const b = baseChanges.get(name); return !b || b.archived || changeSig(b, base.idx) !== changeSig(mine.get(name), s.idx); };
      for (const r of s.idx.reqs) if (r.scope === "flight" && (r.kind === "MODIFIED" || r.kind === "REMOVED") && own(r.change)) {
      const k = keyOf(r), l = touch.get(k) || []; l.push({ s, change: r.change, cap: r.cap, title: r.title }); touch.set(k, l);
      }
    }
    for (const [k, l] of [...touch].sort((a, b) => a[0].localeCompare(b[0]))) {
      const srcs = [...new Set(l.map((x) => x.s.key))];
      const names2 = [...new Set(l.map((x) => x.change))];
      if (srcs.length >= 2 && names2.length >= 2)
        out.push({ type: "touch", cap: l[0].cap, title: l[0].title, where: where(srcs.map((x) => list.find((s) => s.key === x))), changes: names2, note: "Different changes modify or remove this requirement." });
    }
    return out;
  }

  const api = { reqSig, changeSig, diffSources, isSame, radar };
  if (typeof module !== "undefined") module.exports = api; else root.SpecBranches = api;
})(typeof window !== "undefined" ? window : globalThis);
