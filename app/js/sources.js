"use strict";
// Pure rules for working with several OpenSpec folders ("sources"), for example one git worktree per branch.
// A source is only a folder with a label. Git, when present, supplies a branch name and a base guess;
// without git every rule here falls back to folder names and a choice made in Settings.
(function (root) {
  // contents of .git/HEAD: "ref: refs/heads/spec/x" -> { branch: "spec/x" }; a bare hash -> { detached: "abc1234" }
  function parseHead(text) {
    const t = String(text || "").trim();
    let m;
    if ((m = t.match(/^ref:\s*refs\/heads\/(.+)$/))) return { branch: m[1].trim() };
    if ((m = t.match(/^ref:\s*(.+)$/))) return { branch: m[1].trim() };
    if (/^[0-9a-f]{7,64}$/i.test(t)) return { detached: t.slice(0, 7) };
    return null;
  }

  // a worktree's .git is a file: "gitdir: /path/to/repo/.git/worktrees/name"
  function parseGitdirFile(text) {
    const m = String(text || "").match(/^gitdir:\s*(.+?)\s*$/m);
    return m ? m[1] : null;
  }

  // The path in a .git file is absolute, but the browser only sees the folder the user picked. If that folder's
  // name appears in the path, return the segments after it, to be walked from the picked folder; else null.
  function segmentsWithin(absPath, rootName) {
    const segs = String(absPath || "").replace(/\\/g, "/").split("/").filter(Boolean);
    const at = segs.map((s) => s.toLowerCase()).lastIndexOf(String(rootName || "").toLowerCase());
    return at < 0 ? null : segs.slice(at + 1);
  }

  // contents of refs/remotes/origin/HEAD: "ref: refs/remotes/origin/main" -> "main"
  function originHeadBranch(text) {
    const m = String(text || "").trim().match(/^ref:\s*refs\/remotes\/[^/]+\/(.+)$/);
    return m ? m[1].trim() : "";
  }


  // contents of .git/packed-refs: lines "<hash> refs/heads/x" and "<hash> refs/remotes/origin/x"
  function parsePackedRefs(text) {
    const local = [], remote = [];
    for (const l of String(text || "").split(/\r?\n/)) {
      let m;
      if ((m = l.match(/^[0-9a-f]{7,64}\s+refs\/heads\/(.+?)\s*$/i))) local.push(m[1]);
      else if ((m = l.match(/^[0-9a-f]{7,64}\s+refs\/remotes\/[^/]+\/(.+?)\s*$/i))) remote.push(m[1]);
    }
    return { local, remote };
  }

  // Branches git knows that no source on screen stands for. Names only; `held` are the branches the sources show.
  //   checkedOut: branches checked out in some folder, local: local branches, remote: remote branch names without the remote.
  function unseenBranches({ local = [], remote = [], checkedOut = [], held = [] }) {
    const uniq = (l) => [...new Set(l)].sort((a, b) => a.localeCompare(b));
    const has = new Set(held), out = new Set(checkedOut), loc = new Set(local);
    return {
      checkedOut: uniq(checkedOut.filter((b) => !has.has(b))),                                   // a folder exists, but without openspec files
      localOnly: uniq(local.filter((b) => !has.has(b) && !out.has(b))),                            // a branch with no folder
      remoteOnly: uniq(remote.filter((b) => b !== "HEAD" && !has.has(b) && !out.has(b) && !loc.has(b))),
    };
  }

  const COMMON_BASES = ["main", "master", "trunk", "develop"];

  // a source: { key, folder, branch?, detached? }. Overrides: { key: { label } } chosen by the user.
  function labelOf(s, overrides) {
    const o = overrides && overrides[s.key];
    return (o && o.label && o.label.trim()) || s.branch || (s.detached ? "detached " + s.detached : "") || s.folder || "openspec";
  }
  // two sources must never share a label
  function labelAll(sources, overrides) {
    const seen = new Map();
    return sources.map((s) => {
      const base = labelOf(s, overrides), n = (seen.get(base) || 0) + 1;
      seen.set(base, n);
      return n === 1 ? base : `${base} (${n})`;
    });
  }

  // a source the user chose to hide (for example a sample folder that happens to sit in the same tree)
  const isHidden = (key, overrides) => !!(overrides && overrides[key] && overrides[key].hidden);
  const visible = (sources, overrides) => sources.filter((s) => !isHidden(s.key, overrides));

  // which source is the base the others are compared with: the user's choice, then git's default branch, then
  // a source named main/master/trunk/develop, then the first one
  function pickBase(sources, { saved, originHead } = {}) {
    if (!sources.length) return "";
    if (saved && sources.some((s) => s.key === saved)) return saved;
    if (originHead) { const h = sources.find((s) => s.branch === originHead); if (h) return h.key; }
    for (const name of COMMON_BASES) {
      const h = sources.find((s) => (s.branch || s.folder || "").toLowerCase() === name);
      if (h) return h.key;
    }
    return sources[0].key;
  }

  // folder names that tell what a picked folder is: the openspec folder itself, or a place holding it
  const looksLikeOpenspec = (names) => names.includes("specs") || names.includes("changes");

  const api = { parseHead, parsePackedRefs, unseenBranches, parseGitdirFile, segmentsWithin, originHeadBranch, labelOf, labelAll, isHidden, visible, pickBase, looksLikeOpenspec, COMMON_BASES };
  if (typeof module !== "undefined") module.exports = api; else root.SpecSources = api;
})(typeof window !== "undefined" ? window : globalThis);
