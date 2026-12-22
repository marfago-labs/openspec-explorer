"use strict";
// Code scan (requirement-scan): find which local test files, code files and docs mention each requirement ID.
// Pure and testable in Node. scanTree() walks anything shaped like a browser folder handle:
// a directory has entries() yielding [name, handle]; a file has getFile() giving { size, text() }.
// The scan only reads: it never writes and makes no network request.
(function (root) {
  // SC-01 folders that hold dependencies, build output or caches, never source code
  const SKIP_DIRS = new Set([".git", "node_modules", ".venv", "venv", ".nox", ".tox", "__pycache__", ".pytest_cache", ".mypy_cache",
    ".ruff_cache", "dist", "build", "target", "coverage", "htmlcov", "cdk.out"]);
  // SC-02 likely secrets: never opened, so a secret can never show up as a "mention"
  const SECRET_RE = /^\.env(\..*)?$|\.(pem|key|p12|pfx|jks|keystore)$/i;
  const MAX_FILE = 1024 * 1024;                                   // files over 1 MB are skipped
  const LIMITS = { files: 20000, bytes: 200 * 1024 * 1024 };      // the scan stops at whichever comes first
  const BINARY_PROBE = 8192;                                      // a NUL byte in the first 8 KB means binary

  // SC-03 the simple forms of a root .gitignore only: `name/`, `name`, `*.ext`, and `/name/` or `/name` for the root only. Anything else is not understood and ignored.
  function parseGitignore(text) {
    const out = { names: new Set(), dirs: new Set(), exts: new Set(), rootNames: new Set(), rootDirs: new Set() };
    for (const raw of String(text || "").split(/\r?\n/)) {
      let l = raw.trim();
      if (!l || l.startsWith("#") || l.startsWith("!")) continue;
      let m;
      if ((m = l.match(/^\*(\.[A-Za-z0-9_.-]+)$/))) { out.exts.add(m[1].toLowerCase()); continue; }
      const atRoot = l.startsWith("/");                            // `/dist` is dist at the root only
      if (atRoot) l = l.slice(1);
      const dirOnly = l.endsWith("/");
      const name = dirOnly ? l.slice(0, -1) : l;
      if (!name || /[/*?[\]\\]/.test(name)) continue;            // paths and globs are not the simple forms
      if (atRoot) (dirOnly ? out.rootDirs : out.rootNames).add(name);
      else (dirOnly ? out.dirs : out.names).add(name);
    }
    return out;
  }
  const NO_IGNORE = parseGitignore("");
  const extOf = (name) => { const i = name.lastIndexOf("."); return i > 0 ? name.slice(i).toLowerCase() : ""; };

  // atRoot: the entry sits directly in the scanned folder, where the `/name` forms apply
  function skipDir(name, ign = NO_IGNORE, atRoot = false) {
    return SKIP_DIRS.has(name) || ign.dirs.has(name) || ign.names.has(name) || (atRoot && (ign.rootDirs.has(name) || ign.rootNames.has(name)));
  }
  function skipFile(name, ign = NO_IGNORE, atRoot = false) {
    if (name === ".git") return true;                              // a worktree's pointer file
    if (SECRET_RE.test(name)) return true;
    return ign.names.has(name) || (atRoot && ign.rootNames.has(name)) || (ign.exts.size > 0 && ign.exts.has(extOf(name)));
  }
  // SC-04 an OpenSpec folder other than the source's own (a sample such as examples/openspec) adds no mentions.
  // entries: [[name, handle]] of the folder. Stricter than the source finder, so a code folder named "specs" is still read.
  function isOpenspecDir(name, entries) {
    if (name === "openspec") return true;
    const dirs = new Set(entries.filter(([, h]) => h.kind === "directory").map(([n]) => n));
    const files = new Set(entries.filter(([, h]) => h.kind !== "directory").map(([n]) => n));
    return (dirs.has("specs") || dirs.has("changes")) && (files.has("config.yaml") || files.has("project.md"));
  }

  // SC-05 docs, then tests, then code
  const TEST_DIRS = new Set(["test", "tests", "__tests__", "spec"]);
  function kindOf(path) {
    const parts = String(path).split("/"), name = parts[parts.length - 1], dirs = parts.slice(0, -1).map((d) => d.toLowerCase());
    if (dirs.includes("docs") || /\.(md|rst)$/i.test(name)) return "docs";
    if (dirs.some((d) => TEST_DIRS.has(d)) || /^test_.*\.py$/.test(name) || /_test\.[^.]+$/.test(name) || /\.test\.[^.]+$/.test(name)
      || /\.spec\.[^.]+$/.test(name) || /Test\.java$/.test(name) || /\.feature$/.test(name)) return "test";
    return "code";
  }
  const looksBinary = (text) => String(text).slice(0, BINARY_PROBE).includes("\0");

  // SC-06 whole IDs, exact form; the longest known ID wins where several match at one place
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function matcher(ids) {
    const list = [...new Set((ids || []).map((s) => String(s)).filter(Boolean))].sort((a, b) => b.length - a.length || a.localeCompare(b));
    if (!list.length) return () => [];
    const re = new RegExp(`(?<![A-Za-z0-9])(?:${list.map(escRe).join("|")})(?![A-Za-z0-9])`, "g");
    return (text) => {
      const out = [], lines = String(text).split(/\r\n|\r|\n/);
      lines.forEach((line, i) => {
        const seen = new Set();
        for (const m of line.matchAll(re)) {
          if (seen.has(m[0])) continue;
          seen.add(m[0]);
          out.push({ id: m[0], line: i + 1, text: line.trim().slice(0, 200) });
        }
      });
      return out;
    };
  }

  async function listDir(dir) { const out = []; for await (const e of dir.entries()) out.push(e); return out.sort((a, b) => a[0].localeCompare(b[0])); }

  // SC-04 SC-07 SC-08 SC-14 walks one root, reading only. Returns { byId: Map id -> [{ path, line, text, kind }], files, bytes, stopped: "" | "files" | "bytes" }.
  // A subfolder holding its own .git (a nested repository, worktree or submodule) is left out.
  async function scanTree(rootDir, { ids, limits = LIMITS, onProgress } = {}) {
    const find = matcher(ids);
    const res = { byId: new Map(), files: 0, bytes: 0, stopped: "", skippedLarge: 0, unreadable: 0 };
    let ign = NO_IGNORE;
    try { ign = parseGitignore(await (await (await rootDir.getFileHandle(".gitignore")).getFile()).text()); } catch { /* no .gitignore */ }
    async function walk(dir, prefix, entries) {
      for (const [name, h] of entries) {
        if (res.stopped) return;
        const path = prefix + name;
        if (h.kind === "directory") {
          if (skipDir(name, ign, prefix === "")) continue;
          let sub;
          try { sub = await listDir(h); } catch { res.unreadable++; continue; }   // one unreadable folder must not end the whole scan
          if (sub.some(([n]) => n === ".git")) continue;
          if (isOpenspecDir(name, sub)) continue;
          await walk(h, path + "/", sub);
          continue;
        }
        if (skipFile(name, ign, prefix === "")) continue;
        if (res.files >= limits.files) { res.stopped = "files"; return; }
        let file;
        try { file = await h.getFile(); } catch { res.unreadable++; continue; }
        if (typeof file.size === "number" && file.size > MAX_FILE) { res.skippedLarge++; continue; }
        if (typeof file.size === "number" && res.bytes + file.size > limits.bytes) { res.stopped = "bytes"; return; }
        let text;
        try { text = await file.text(); } catch { res.unreadable++; continue; }
        const size = typeof file.size === "number" ? file.size : text.length;   // size was checked above when the file reports it
        if (typeof file.size !== "number" && size > MAX_FILE) { res.skippedLarge++; continue; }
        res.files++; res.bytes += size;
        if (onProgress && res.files % 100 === 0) await onProgress(res.files);
        if (looksBinary(text)) continue;
        const kind = kindOf(path);
        for (const m of find(text)) {
          if (!res.byId.has(m.id)) res.byId.set(m.id, []);
          res.byId.get(m.id).push({ path, line: m.line, text: m.text, kind });
        }
      }
    }
    await walk(rootDir, "", await listDir(rootDir));
    return res;
  }

  // what one requirement's IDs are mentioned in: distinct files per kind, and every mention
  function mentionsOf(byId, ids) {
    const list = (ids || []).flatMap((id) => (byId.get(id) || []).map((m) => ({ ...m, id })));
    const files = (k) => new Set(list.filter((m) => m.kind === k).map((m) => m.path)).size;
    return { test: files("test"), code: files("code"), docs: files("docs"), list };
  }
  // "2 test files, 1 code file, 1 doc"; empty kinds are left out
  function mentionText(m) {
    const n = (c, one, many) => (c ? `${c} ${c === 1 ? one : many}` : "");
    return [n(m.test, "test file", "test files"), n(m.code, "code file", "code files"), n(m.docs, "doc", "docs")].filter(Boolean).join(", ");
  }

  const api = { SKIP_DIRS, SECRET_RE, MAX_FILE, LIMITS, parseGitignore, skipDir, skipFile, isOpenspecDir, kindOf, looksBinary, matcher, scanTree, mentionsOf, mentionText };
  if (typeof module !== "undefined") module.exports = api; else root.SpecScan = api;
})(typeof window !== "undefined" ? window : globalThis);
