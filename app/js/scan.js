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
  // file names that mark a test anywhere, each with the pattern the hint shows: kindOf and testRule read the same list
  const TEST_NAMES = [[/^test_.*\.py$/, "test_*.py"], [/_test\.[^.]+$/, "*_test.*"], [/\.test\.[^.]+$/, "*.test.*"],
    [/\.spec\.[^.]+$/, "*.spec.*"], [/Test\.java$/, "*Test.java"], [/\.feature$/, "*.feature"]];
  // SC-23 the reader's own additions, from Settings, on top of the built-in rules: more that marks a test, more folders to leave out.
  // A test line: `name/` a folder with that name anywhere, `/name/` or `a/b/` that folder from the top of the scanned folder (as in .gitignore),
  // else a file name where * stands for any text and ? for one character. A skip line: `name` or `name/` a folder with that name anywhere,
  // `/name` or `a/b` that folder from the top. A leading ./ reads as /. Folders take no * or ?. Returns { tests, skip, key, errors }: key changes whenever the rules do.
  const globRe = (g) => new RegExp("^" + [...g].map((c) => (c === "*" ? ".*" : c === "?" ? "." : escRe(c))).join("") + "$");
  const ruleLines = (v) => (Array.isArray(v) ? v : String(v || "").split(/\r?\n/)).map((x) => String(x).trim()).filter(Boolean);
  function scanRules(tests, skip) {
    const out = { tests: [], skip: [], errors: [] };
    const top = (raw) => /^\.?[\\/]/.test(raw);                 // from the top only
    const clean = (raw) => raw.replace(/\\/g, "/").replace(/^\.?\/+/, "").replace(/\/{2,}/g, "/");
    const bad = (l) => !l || l === "/" || l.split("/").some((p) => p === ".." || p === ".");
    for (const raw of ruleLines(tests)) {
      const l = clean(raw);
      if (bad(l)) { out.errors.push(`"${raw}" is not a folder or file name inside the scanned folder.`); continue; }
      if (l.endsWith("/")) {
        const p = l.slice(0, -1);
        if (/[*?]/.test(p)) { out.errors.push(`"${raw}": a folder takes no * or ?. Name the folder, such as e2e/.`); continue; }
        if (p.includes("/")) out.tests.push({ path: p.toLowerCase(), src: l });
        else if (top(raw)) out.tests.push({ path: p.toLowerCase(), src: "/" + l });
        else out.tests.push({ dir: p.toLowerCase(), src: l });
      } else if (l.includes("/") || top(raw)) {
        out.errors.push(`"${raw}": end a folder with /, such as e2e/, or give a file name only, such as *Tests.cs.`);
      } else out.tests.push({ name: globRe(l), src: l });
    }
    for (const raw of ruleLines(skip)) {
      const l = clean(raw).replace(/\/+$/, "");
      if (bad(l)) { out.errors.push(`"${raw}" is not a folder inside the scanned folder.`); continue; }
      if (/[*?]/.test(l)) { out.errors.push(`"${raw}": a folder to skip takes no * or ?. Name the folder, such as generated.`); continue; }
      if (l.includes("/")) out.skip.push({ path: l, src: l + "/" });
      else if (top(raw)) out.skip.push({ path: l, src: "/" + l + "/" });
      else out.skip.push({ dir: l, src: l + "/" });
    }
    out.key = out.tests.length || out.skip.length ? JSON.stringify([out.tests.map((t) => t.src), out.skip.map((x) => x.src)]) : "";
    return out;
  }
  const NO_RULES = scanRules();
  // a test by the reader's additions: these win over the docs rule, so a folder of tests under docs/ can be counted
  function extraTest(rules, dirs, name) {
    const at = dirs.join("/") + "/";
    return (rules.tests || []).some((t) => (t.dir ? dirs.includes(t.dir) : t.path ? at.startsWith(t.path + "/") : t.name.test(name)));
  }
  const extraSkip = (rules, name, path) => (rules.skip || []).some((x) => (x.dir ? x.dir === name : x.path === path));
  function kindOf(path, rules = NO_RULES) {
    const parts = String(path).split("/"), name = parts[parts.length - 1], dirs = parts.slice(0, -1).map((d) => d.toLowerCase());
    if (extraTest(rules, dirs, name)) return "test";
    if (dirs.includes("docs") || /\.(md|markdown|rst)$/i.test(name)) return "docs";   // the same Markdown as isMarkdown
    if (dirs.some((d) => TEST_DIRS.has(d)) || TEST_NAMES.some(([re]) => re.test(name))) return "test";
    return "code";
  }
  const looksBinary = (text) => String(text).slice(0, BINARY_PROBE).includes("\0");

  // SC-06 whole IDs, in their exact form or with each "-" written as "_" (a Python test name cannot hold "-": test_LNK_01).
  // The longest known ID wins where several match at one place; an ID written exactly wins over another ID's "_" form,
  // and a "_" form that two IDs share counts for neither.
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const idPattern = (id) => escRe(id).replace(/-/g, "[-_]");
  const underscored = (id) => id.replace(/-/g, "_");
  function compile(ids) {
    const list = [...new Set((ids || []).map((s) => String(s)).filter(Boolean))].sort((a, b) => b.length - a.length || a.localeCompare(b));
    if (!list.length) return null;
    const exact = new Set(list), byKey = new Map(), anchored = new Map();
    for (const id of list) { const k = underscored(id); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(id); }
    const resolve = (t) => {
      if (exact.has(t)) return t;
      const hits = (byKey.get(underscored(t)) || []).filter((id) => {
        if (!anchored.has(id)) anchored.set(id, new RegExp(`^${idPattern(id)}$`));
        return anchored.get(id).test(t);
      });
      return hits.length === 1 ? hits[0] : "";
    };
    return { re: new RegExp(`(?<![A-Za-z0-9])(?:${list.map(idPattern).join("|")})(?![A-Za-z0-9])`, "g"), resolve };
  }
  function matcher(ids) {
    const c = compile(ids);
    if (!c) return () => [];
    return (text) => {
      const out = [], lines = String(text).split(/\r\n|\r|\n/);
      lines.forEach((line, i) => {
        const seen = new Set();
        for (const m of line.matchAll(c.re)) {
          const id = c.resolve(m[0]);
          if (!id || seen.has(id)) continue;
          seen.add(id);
          out.push({ id, line: i + 1, text: cutLine(line.trim()) });
        }
      });
      return out;
    };
  }
  // SC-22 a line cut into plain text and the IDs in it, by the same rule as the matcher, so a page can mark each ID
  function idSpans(text, ids) {
    const t = String(text), c = compile(ids), out = [];
    let at = 0;
    if (c) for (const m of t.matchAll(c.re)) {
      const id = c.resolve(m[0]);
      if (!id) continue;
      if (m.index > at) out.push({ t: t.slice(at, m.index) });
      out.push({ t: m[0], id });
      at = m.index + m[0].length;
    }
    if (at < t.length || !out.length) out.push({ t: t.slice(at) });
    return out;
  }

  // SC-22 a line shown in a list is cut at 200 characters, and says so with "…"
  const MAX_LINE = 200;
  const cutLine = (s) => (s.length > MAX_LINE ? s.slice(0, MAX_LINE - 1) + "…" : s);
  const isMarkdown = (path) => /\.(md|markdown)$/i.test(String(path));
  // SC-22 a Markdown line in pieces to show: **bold** and `code` (only when closed), each piece cut again where it holds an ID.
  // Pieces carry text only; the page escapes it. Anything else, such as _italics_ or [links](x), stays as written.
  function lineParts(text, ids, md) {
    const t = String(text), out = [];
    const add = (s, style) => { for (const p of idSpans(s, ids)) if (p.t) out.push({ t: p.t, ...(p.id ? { id: p.id } : {}), ...style }); };
    if (!md) add(t, {});
    else for (const part of t.split(/(`[^`]+`|\*\*[^*]+\*\*)/)) {
      if (!part) continue;
      if (part.length > 2 && part[0] === "`" && part.endsWith("`")) add(part.slice(1, -1), { code: true });
      else if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) add(part.slice(2, -2), { b: true });
      else add(part, {});
    }
    return out.length ? out : [{ t: "" }];
  }

  // ----- SC-22 the words of a mention without the comment or string marks its language puts around them.
  // Per language: line comment marks, block comments [open, close], multi-line strings and docstrings (closed by the
  // same mark), and one-line quotes (skipped, so a mark inside a string does not count). The scan follows block comments
  // and docstrings down the whole file, so a line inside one is known to be text even with no mark on it.
  const C_LIKE = { line: ["//"], block: [["/*", "*/"]], quotes: ['"', "'"] };
  const LANGS = {
    python: { line: ["#"], doc: ['"""', "'''"], quotes: ['"', "'"], docPrefix: /^[rRuUbBfF]{1,2}$/ },
    js: { line: ["//"], block: [["/*", "*/"]], doc: ["`"], quotes: ['"', "'"] },
    c: C_LIKE,
    go: { line: ["//"], block: [["/*", "*/"]], doc: ["`"], quotes: ['"', "'"] },
    hash: { line: ["#"], quotes: ['"', "'"] },
    elixir: { line: ["#"], doc: ['"""'], quotes: ['"'] },
    sql: { line: ["--"], block: [["/*", "*/"]], quotes: ["'", '"'] },
    lua: { line: ["--"], block: [["--[[", "]]"]], quotes: ['"', "'"] },
    css: { line: [], block: [["/*", "*/"]], quotes: ['"', "'"] },
    scss: { line: ["//"], block: [["/*", "*/"]], quotes: ['"', "'"] },
    markup: { line: [], block: [["<!--", "-->"]], quotes: [] },
    markdown: { line: [], block: [["<!--", "-->"]], quotes: [], md: true },
    gherkin: { line: ["#"], doc: ['"""', "```"], quotes: [] },
  };
  const EXT = {};
  for (const [lang, exts] of Object.entries({
    python: "py pyi", js: "js mjs cjs jsx ts tsx mts cts", c: "java kt kts scala cs c h cc cpp cxx hpp hh rs swift dart groovy gradle php",
    go: "go", hash: "rb sh bash zsh ps1 yml yaml toml r pl tf", elixir: "ex exs", sql: "sql", lua: "lua", css: "css", scss: "scss less",
    markup: "html htm xml svg vue svelte", markdown: "md markdown", gherkin: "feature",
  })) for (const e of exts.split(" ")) EXT[e] = lang;
  const langOf = (path) => { const m = /\.([A-Za-z0-9]+)$/.exec(String(path)); return (m && LANGS[EXT[m[1].toLowerCase()]]) || null; };
  const tokensOf = (L) => {
    if (!L.tokens) L.tokens = [
      ...(L.block || []).map(([open, close]) => ({ open, close, kind: "block" })),
      ...(L.doc || []).map((d) => ({ open: d, close: d, kind: "doc" })),
      ...(L.line || []).map((open) => ({ open, kind: "line" })),
      ...(L.quotes || []).map((q) => ({ open: q, kind: "quote" })),
    ].sort((a, b) => b.open.length - a.open.length);
    return L.tokens;
  };
  // the state at the end of one line, given the state at its start: null (code) or the block or docstring still open
  function stepLine(line, L, state) {
    let i = 0;
    if (state) { const j = line.indexOf(state.close); if (j < 0) return state; i = j + state.close.length; }
    while (i < line.length) {
      const tk = tokensOf(L).find((t) => line.startsWith(t.open, i));
      if (!tk) { i++; continue; }
      if (tk.kind === "line") return null;
      if (tk.kind === "quote") {
        let j = i + 1;
        while (j < line.length && line[j] !== tk.open) j += line[j] === "\\" ? 2 : 1;
        i = j + 1; continue;
      }
      const j = line.indexOf(tk.close, i + tk.open.length);
      if (j < 0) return { close: tk.close, kind: tk.kind };
      i = j + tk.close.length;
    }
    return null;
  }
  const MD_LEAD = /^(?:>\s?)*(?:#{1,6}\s+|(?:[-*+]|\d{1,9}[.)])\s+(?:\[[ xX]\]\s+)?)?/;
  const DECOR = /^(?:-{3,}|={3,}|#{3,}|\*{3,}|~{3,})(?=\s|$)|(?:^|\s)(?:-{3,}|={3,}|#{3,}|\*{3,}|~{3,})$/g;
  // one line's words, given whether it starts inside a block comment or docstring; a line of code is shown as it is
  function cleanLine(raw, L, state) {
    const line = String(raw).trim();
    let s = null;
    if (state) {
      s = line;
      if (state.kind === "block" && state.close === "*/") s = s.replace(/^\*+(?!\/)/, "");
      const j = s.indexOf(state.close);
      if (j >= 0) s = s.slice(0, j);
    } else {
      const tk = tokensOf(L).find((t) => t.kind !== "quote" && line.startsWith(t.open));
      const pre = !tk && L.docPrefix ? (L.doc || []).map((d) => { const k = line.indexOf(d); return k > 0 && L.docPrefix.test(line.slice(0, k)) ? [k, d] : null; }).find(Boolean) : null;
      if (tk && tk.kind === "line") {
        s = line.slice(tk.open.length);
        const last = tk.open[tk.open.length - 1];
        while (s && (s[0] === last || s[0] === "!")) s = s.slice(1);
      } else if (tk || pre) {
        const open = tk ? tk.open : pre[1], close = tk ? tk.close : pre[1];
        s = line.slice((pre ? pre[0] : 0) + open.length);
        if (open === "/*") s = s.replace(/^\*+/, "");
        const j = s.indexOf(close);
        if (j >= 0) s = s.slice(0, j);
      }
    }
    if (s === null && L.md && !state) s = line.replace(MD_LEAD, "");   // a list item, heading or quote: its words
    if (s === null) return line;
    s = s.trim();
    for (let k = 0; k < 3; k++) s = s.replace(DECOR, "").trim();
    return s || line;
  }
  // the words of the given lines of one file, only where they differ from the line itself
  function cleanMentionLines(path, text, lineNos) {
    const L = langOf(path), out = new Map();
    if (!L || !lineNos || !lineNos.length) return out;
    const want = new Set(lineNos), last = Math.max(...lineNos), lines = String(text).split(/\r\n|\r|\n/);
    let state = null;
    for (let i = 0; i < lines.length && i < last; i++) {
      if (want.has(i + 1)) {
        const c = cutLine(cleanLine(lines[i], L, state));
        if (c !== cutLine(lines[i].trim())) out.set(i + 1, c);
      }
      state = stepLine(lines[i], L, state);
    }
    return out;
  }

  // What the scan counts as a test, in words: shown wherever a requirement has none.
  const orList = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}` : xs.join(""));
  const idForms = (ids) => [...new Set((ids || []).map(String).filter(Boolean).flatMap((id) => [id, underscored(id)]))];
  // with the reader's additions from Settings, when there are any
  const TEST_WHERE = (rules = NO_RULES) => {
    const extra = rules.tests || [];
    const dirs = [...[...TEST_DIRS].map((d) => d + "/"), ...extra.filter((t) => !t.name).map((t) => t.src)];
    const names = [...TEST_NAMES.map(([, l]) => l), ...extra.filter((t) => t.name).map((t) => t.src)];
    return `Keep the test under ${orList(dirs)}, or name the file ${orList(names)}.`;
  };
  const TEST_DOCS = "Markdown and .rst files count as docs, wherever they are.";
  // the steps for one requirement: how to write its ID, where the test goes, what never counts
  function testSteps(ids, rules) {
    const forms = idForms(ids), first = (ids || []).map(String).find((id) => /^[A-Za-z0-9_]+(-[A-Za-z0-9_]+)+$/.test(id));
    return [`Write ${orList(forms)} in the test, in that case${first ? ` (as in test_${underscored(first)}_…)` : ""}.`, TEST_WHERE(rules), TEST_DOCS];
  }
  const testRule = (rules) => `A test counts when it holds the ID, exactly or with "_" for "-", in the same case. ${TEST_WHERE(rules)} ${TEST_DOCS}`;
  const noTestHint = (ids, rules) => `No test file mentions ${orList(idForms(ids))}. ${testSteps(ids, rules).join(" ")}`;

  async function listDir(dir) { const out = []; for await (const e of dir.entries()) out.push(e); return out.sort((a, b) => a[0].localeCompare(b[0])); }

  // SC-04 SC-07 SC-08 SC-14 walks one root, reading only. Returns { byId: Map id -> [{ path, line, text, kind }], files, bytes, stopped: "" | "files" | "bytes" }.
  // A subfolder holding its own .git (a nested repository, worktree or submodule) is left out.
  // SC-23 rules: the reader's additions (scanRules); the result keeps their key, so a page can tell the scan was made by other rules
  async function scanTree(rootDir, { ids, limits = LIMITS, onProgress, rules = NO_RULES } = {}) {
    const find = matcher(ids);
    const res = { byId: new Map(), files: 0, bytes: 0, stopped: "", skippedLarge: 0, unreadable: 0, rulesKey: rules.key || "" };
    let ign = NO_IGNORE;
    try { ign = parseGitignore(await (await (await rootDir.getFileHandle(".gitignore")).getFile()).text()); } catch { /* no .gitignore */ }
    async function walk(dir, prefix, entries) {
      for (const [name, h] of entries) {
        if (res.stopped) return;
        const path = prefix + name;
        if (h.kind === "directory") {
          if (skipDir(name, ign, prefix === "") || extraSkip(rules, name, path)) continue;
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
        const kind = kindOf(path, rules), found = find(text);
        const clean = cleanMentionLines(path, text, found.map((m) => m.line));
        for (const m of found) {
          if (!res.byId.has(m.id)) res.byId.set(m.id, []);
          const one = { path, line: m.line, text: m.text, kind };
          if (clean.has(m.line)) one.clean = clean.get(m.line);
          res.byId.get(m.id).push(one);
        }
      }
    }
    await walk(rootDir, "", await listDir(rootDir));
    return res;
  }

  // what one requirement's IDs are mentioned in: distinct files per kind, and every mention
  // SC-22 the mentions as one entry per file, tests first, each with its lines in order and a line once even where it holds two IDs
  function mentionFiles(list) {
    const order = { test: 0, code: 1, docs: 2 }, files = new Map();
    for (const m of list || []) {
      if (!files.has(m.path)) files.set(m.path, { path: m.path, kind: m.kind, lines: new Map() });
      if (!files.get(m.path).lines.has(m.line)) files.get(m.path).lines.set(m.line, m);
    }
    return [...files.values()].sort((a, b) => order[a.kind] - order[b.kind] || a.path.localeCompare(b.path))
      .map((f) => ({ path: f.path, kind: f.kind, lines: [...f.lines.values()].sort((a, b) => a.line - b.line) }));
  }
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

  // The short label beside a requirement: "2 test files · 1 code file · 1 doc", and whether any test mentions it.
  function mentionChip(m) {
    const n = (c, one, many) => (c ? `${c} ${c === 1 ? one : many}` : "");
    const parts = [m.test ? n(m.test, "test file", "test files") : "No test", n(m.code, "code file", "code files"), n(m.docs, "doc", "docs")].filter(Boolean);
    return { label: parts.join(" · "), tested: m.test > 0 };
  }
  const isTested = (byId, ids) => (ids || []).some((id) => (byId.get(id) || []).some((m) => m.kind === "test"));

  // A scan kept between visits (IndexedDB): plain data only, and anything that does not look like a scan is dropped.
  function packScan(sc) {
    return { v: 1, at: sc.at, files: sc.files, bytes: sc.bytes, stopped: sc.stopped || "", skippedLarge: sc.skippedLarge || 0, unreadable: sc.unreadable || 0, rulesKey: sc.rulesKey || "",
      limits: sc.limits, byId: [...sc.byId].map(([id, ms]) => [id, ms.map((m) => ({ path: m.path, line: m.line, text: m.text, kind: m.kind, ...(typeof m.clean === "string" ? { clean: m.clean } : {}) }))]) };
  }
  const KINDS = new Set(["test", "code", "docs"]);
  const okMention = (m) => m && typeof m.path === "string" && Number.isInteger(m.line) && typeof m.text === "string" && KINDS.has(m.kind)
    && (m.clean === undefined || typeof m.clean === "string");
  function unpackScan(o) {
    if (!o || o.v !== 1 || !Number.isFinite(o.at) || !Number.isFinite(o.files) || !Array.isArray(o.byId)) return null;
    const byId = new Map();
    for (const e of o.byId) {
      if (!Array.isArray(e) || typeof e[0] !== "string" || !Array.isArray(e[1]) || !e[1].every(okMention)) return null;
      byId.set(e[0], e[1]);
    }
    return { at: o.at, files: o.files, bytes: o.bytes || 0, stopped: o.stopped || "", skippedLarge: o.skippedLarge || 0, unreadable: o.unreadable || 0,
      limits: o.limits || LIMITS, rulesKey: typeof o.rulesKey === "string" ? o.rulesKey : "", byId, saved: true };
  }

  const api = { SKIP_DIRS, SECRET_RE, MAX_FILE, LIMITS, parseGitignore, skipDir, skipFile, isOpenspecDir, scanRules, kindOf, looksBinary, matcher, idSpans, lineParts, isMarkdown, cutLine, langOf, cleanLine, stepLine, cleanMentionLines, testRule, testSteps, noTestHint, scanTree, mentionsOf, mentionFiles, mentionText, mentionChip, isTested, packScan, unpackScan };
  if (typeof module !== "undefined") module.exports = api; else root.SpecScan = api;
})(typeof window !== "undefined" ? window : globalThis);
