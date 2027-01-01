"use strict";
// OpenSpec Explorer UI. No dependencies, no server logic: reads and writes the picked
// folder through the File System Access API (Chrome / Edge).

const P = window.SpecParse;
const L = window.SpecLogic;
const S = window.SpecSources;
const SB = window.SpecBranches;
const { STAGES, stageOf, specKey, specCounts, shortNameOf, shortName, archivedOn, dayNum, dayStr } = L;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const enc = encodeURIComponent;

// ---------- icons: one inline SVG set (stroke follows the text colour, so both themes work) ----------
const ICONS = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  scan: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M7 12h10"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  focus: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  pipeline: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="6" rx="1"/>',
  timeline: '<path d="M4 6h8M8 12h12M4 18h10"/>',
  compare: '<path d="M8 3L4 7l4 4M4 7h12M16 21l4-4-4-4M20 17H8"/>',
  branches: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="9" r="2"/><path d="M6 7v10M18 11c0 4-6 3-12 6"/>',
  matrix: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h6"/>',
  change: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 7v10M18 10c0 5-12 3-12 7"/>',
  done: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  archive: '<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  warn: '<path d="M12 3.5L2.5 20h19z"/><path d="M12 10v4.5M12 17.5h.01"/>',
};
const icon = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;
document.querySelectorAll("i[data-ic]").forEach((el) => { el.outerHTML = icon(el.dataset.ic); });

let files = new Map(); // path -> { handle, text }
const narrow = matchMedia(L.NARROW_QUERY);   // up to this width the menu is a slide-in, wider it can be a rail (style.css)
let idx = null;        // result of P.buildIndex
let rootDir = null;    // the folder the user picked (it may hold one openspec folder or several)

// ---------- sources: one openspec folder each (for example one git worktree per branch) ----------
// files / idx always belong to the active source, so every page works on one source at a time.
let sources = [];      // [{ key, folder, dir, parent, files, label, branch?, detached? }]
let activeKey = "";
let gitRefs = { local: [], remote: [], checkedOut: [] };   // branch names git knows, when a main repo's .git was readable
let scans = new Map();  // SC-09 source key -> the last code scan of that source's folder, kept between visits (saved: true when read back)
let originHead = "";   // the default branch git reports, when a main repo's .git was readable
const SRC_ACTIVE_KEY = "sv-source", SRC_BASE_KEY = "sv-base", SRC_LABELS_KEY = "sv-sources";
const srcOverrides = () => { try { return JSON.parse(localStorage.getItem(SRC_LABELS_KEY) || "{}") || {}; } catch { return {}; } };
const activeSrc = () => sources.find((x) => x.key === activeKey) || null;
const shownSources = () => S.visible(sources, srcOverrides());      // hidden sources stay loaded but are not offered
const baseKey = () => S.pickBase(shownSources(), { saved: localStorage.getItem(SRC_BASE_KEY), originHead });
const srcTag = () => (shownSources().length > 1 && activeSrc() ? ` (${activeSrc().label})` : "");
function relabel() { const labels = S.labelAll(sources, srcOverrides()); sources.forEach((x, i) => { x.label = labels[i]; }); }
const rq = { q: "", exact: false, cap: "", notest: false, scope: { current: true, flight: true, archive: false } }; // exact: query came from a clicked reference, so "row 1" must not match "row 12"

// ---------- folder access ----------

async function walk(dir, prefix, into) {
  for await (const [name, h] of dir.entries()) {
    if (h.kind === "directory") {
      if (name !== "node_modules" && name !== ".git") await walk(h, prefix + name + "/", into);
    } else if (/\.(md|ya?ml)$/.test(name)) {
      const file = await h.getFile();
      into.set(prefix + name, { handle: h, text: await file.text(), mtime: file.lastModified || 0 });
    }
  }
}

// What did the user pick? The openspec folder itself, a folder holding one, or a folder holding several
// (for example the folder next to which every git worktree sits). Looks two levels down, no deeper.
const quietDir = (n) => !n.startsWith(".") && n !== "node_modules";
async function subdirs(dir) { const out = []; for await (const [n, h] of dir.entries()) if (h.kind === "directory" && quietDir(n)) out.push([n, h]); return out; }
async function openspecIn(dir) { try { return await dir.getDirectoryHandle("openspec"); } catch { return null; } }
async function discover(dir) {
  const names = []; for await (const [n] of dir.entries()) names.push(n);
  if (dir.name === "openspec") return [{ key: ".", folder: dir.name, dir, parent: null }];
  if (names.includes("openspec")) { const o = await openspecIn(dir); if (o) return [{ key: ".", folder: dir.name, dir: o, parent: dir }]; }
  if (S.looksLikeOpenspec(names)) return [{ key: ".", folder: dir.name, dir, parent: null }];
  const found = [];
  for (const [n, h] of await subdirs(dir)) {
    const o = await openspecIn(h);
    if (o) found.push({ key: n, folder: n, dir: o, parent: h });
    else for (const [n2, h2] of await subdirs(h)) { const o2 = await openspecIn(h2); if (o2) found.push({ key: n + "/" + n2, folder: n2, dir: o2, parent: h2 }); }
    if (found.length >= 40) break;
  }
  return found.length ? found : [{ key: ".", folder: dir.name, dir, parent: null }];
}

// the branch of a source from git's own files, when they can be read; otherwise nothing is known and the folder name is the label
async function readAt(dir, path) {
  const parts = path.split("/"); let d = dir;
  for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p);
  return (await (await d.getFileHandle(parts[parts.length - 1])).getFile()).text();
}
async function readGit(src, picked) {
  if (!src.parent) return {};
  let gitDir = null, isMain = false;
  try { gitDir = await src.parent.getDirectoryHandle(".git"); isMain = true; }
  catch {
    try {   // a worktree: ".git" is a file pointing at a folder that has to sit inside what the user picked
      const gd = S.parseGitdirFile(await readAt(src.parent, ".git")), segs = gd && S.segmentsWithin(gd, picked.name);
      if (segs) { let d = picked; for (const g of segs) d = await d.getDirectoryHandle(g); gitDir = d; }
    } catch { /* not readable: no label from git */ }
  }
  if (!gitDir) return {};
  const out = {};
  try { Object.assign(out, S.parseHead(await readAt(gitDir, "HEAD")) || {}); } catch { /* no HEAD */ }
  if (isMain) {
    try { out.originHead = S.originHeadBranch(await readAt(gitDir, "refs/remotes/origin/HEAD")); } catch { /* no remote */ }
    out.refs = await readRefs(gitDir);
  }
  return out;
}
// every ref name the main .git holds (loose files and packed-refs), plus the branches checked out in its worktrees
async function readRefs(gitDir) {
  const local = [], remote = [], checkedOut = [];
  const walkRefs = async (dir, prefix, into, budget) => {
    for await (const [name, h] of dir.entries()) {
      if (budget.n-- <= 0) return;
      if (h.kind === "directory") await walkRefs(h, prefix + name + "/", into, budget);
      else into.push(prefix + name);
    }
  };
  try { await walkRefs(await (await gitDir.getDirectoryHandle("refs")).getDirectoryHandle("heads"), "", local, { n: 500 }); } catch { /* none */ }
  try {
    const rem = await (await gitDir.getDirectoryHandle("refs")).getDirectoryHandle("remotes");
    for await (const [name, h] of rem.entries()) if (h.kind === "directory") await walkRefs(h, "", remote, { n: 500 });
  } catch { /* none */ }
  try { const p = S.parsePackedRefs(await readAt(gitDir, "packed-refs")); local.push(...p.local); remote.push(...p.remote); } catch { /* none */ }
  try {
    const wt = await gitDir.getDirectoryHandle("worktrees");
    for await (const [, h] of wt.entries()) if (h.kind === "directory") {
      try { const b = S.parseHead(await readAt(h, "HEAD")); if (b && b.branch) checkedOut.push(b.branch); } catch { /* no HEAD */ }
    }
  } catch { /* no worktrees */ }
  try { const b = S.parseHead(await readAt(gitDir, "HEAD")); if (b && b.branch) checkedOut.push(b.branch); } catch { /* no HEAD */ }
  return { local, remote, checkedOut };
}

const idb = {
  open: () => new Promise((res, rej) => {
    const r = indexedDB.open("openspec-explorer", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("h");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }),
  async get(key = "dir") {
    try {
      const db = await this.open();
      return await new Promise((res) => { const q = db.transaction("h").objectStore("h").get(key); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
    } catch { return null; }
  },
  async set(v, key = "dir") {
    try { const db = await this.open(); db.transaction("h", "readwrite").objectStore("h").put(v, key); } catch { /* handle not storable: ignore */ }
  },
};

// A spinner while a folder is read, so a slow disk does not look like a frozen page.
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
async function busy(on, text) {
  document.body.classList.toggle("busy", on);
  let el = $("busy");
  if (!on) { if (el) el.hidden = true; return; }
  if (!el) {
    el = document.createElement("div");
    el.id = "busy"; el.setAttribute("role", "status");
    el.innerHTML = `<span class="spin" aria-hidden="true"></span><span class="bt"></span>`;
    document.body.appendChild(el);
  }
  el.hidden = false;
  el.querySelector(".bt").textContent = text;
  await frame();   // let the browser paint the spinner before the reading starts
}

async function loadDir(dir) {
  const status = $("status");
  try {
    status.textContent = "Reading " + dir.name + " ...";
    await busy(true, "Reading " + dir.name + " ...");
    const loaded = [];
    const found = await discover(dir);
    let n = 0;
    for (const f of found) {
      n++;
      if (found.length > 1) await busy(true, `Reading ${f.folder} (${n} of ${found.length}) ...`);
      const m = new Map(); await walk(f.dir, "", m); if (m.size) loaded.push({ ...f, files: m });
    }
    if (!loaded.length) {
      status.textContent = `No .md or .yaml files found in "${dir.name}". Pick an openspec folder, or a folder that holds one or more.`;
      return;
    }
    loaded.sort((a, b) => a.key.localeCompare(b.key));   // the same order whatever the file system returns
    if (loaded.length > 1) await busy(true, "Reading git info ...");
    for (const x of loaded) Object.assign(x, await readGit(x, dir));
    rootDir = dir;
    sources = loaded;
    scans = demo ? scans : await savedScans(dir, loaded);   // DM-03 the demo keeps its scans in memory only
    originHead = loaded.map((x) => x.originHead).find(Boolean) || "";
    gitRefs = loaded.map((x) => x.refs).filter(Boolean).reduce((a, r) => ({ local: [...a.local, ...r.local], remote: [...a.remote, ...r.remote], checkedOut: [...a.checkedOut, ...r.checkedOut] }), { local: [], remote: [], checkedOut: [] });
    relabel();
    if (!demo) idb.set(dir);   // DM-03 a reload opens the demo again, not as the last folder
    $("reload").hidden = false;
    $("reopen").hidden = true;
    const wanted = localStorage.getItem(SRC_ACTIVE_KEY);
    activeKey = shownSources().some((x) => x.key === wanted) ? wanted : baseKey();
    files = activeSrc().files;
    rebuild();
    renderSourceSwitch();
    sourceStatus();
    render();
    if (demo && !scans.has(activeKey)) await runScan();   // DM-02 the demo shows its tests at once
  } catch (e) {
    status.textContent = `Error: ${e.name}: ${e.message}`;
    console.error(e);
  } finally {
    busy(false);
  }
}

// the folder the user picked, then what is shown from it
function sourceStatus() {
  const a = activeSrc();
  const n = shownSources().length;
  const name = n > 1 ? a.label : a.label === "openspec" || !a.label ? a.dir.name : a.label;
  const picked = rootDir && rootDir.name !== name ? `${rootDir.name} › ` : "";
  $("status").textContent = `${picked}${name}: ${files.size} files${n > 1 ? ` · ${n} sources` : ""}`;
  $("status").title = rootDir ? `Picked folder: ${rootDir.name}` : "";
}
// SC-13 the scanned folder, as a path from the picked folder: "work/my-repo"
const scanPath = (x) => (x.key === "." ? rootDir.name : `${rootDir.name}/${x.key}`);
function renderSourceSwitch() {
  const el = $("srcsel"), base = baseKey();
  const shown = shownSources();
  el.hidden = shown.length < 2;
  el.innerHTML = [...shown].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" })).map((x) => `<option value="${esc(x.key)}" ${x.key === activeKey ? "selected" : ""}>${esc(x.label)}${x.key === base ? " (base)" : ""}</option>`).join("");
  el.title = "Which openspec folder (for example which branch) you are looking at";
}
function useSource(key) {
  const x = shownSources().find((y) => y.key === key); if (!x) return;
  activeKey = key; localStorage.setItem(SRC_ACTIVE_KEY, key);
  files = x.files;
  rebuild();
  renderSourceSwitch(); sourceStatus(); render();
  if (demo && !scans.has(key)) runScan();
}

async function pickFolder() {
  let dir;
  if (!window.showDirectoryPicker) { $("status").textContent = "This browser has no folder access. Use Chrome or Edge."; return; }
  try { dir = await window.showDirectoryPicker({ mode: "readwrite" }); }
  catch (e) {
    $("status").textContent = e.name === "AbortError" ? "No folder picked." : `Folder refused: ${e.name}: ${e.message}`;
    return;
  }
  if (demo) leaveDemo();
  await loadDir(dir);
}
$("srcsel").onchange = (e) => useSource(e.target.value);

function rebuild() { idx = P.buildIndex(files); adrList.key = ""; renderTree(); }   // the ADR folder is read again too

// What every file said when the page was last drawn. An edit is only saved if the file still says that,
// so a save never rests on a form, editor or checkbox list that was drawn from older text.
let drawn = new Map();
const snapshot = () => { drawn = new Map([...files].map(([p, f]) => [p, f.text])); };
const STALE = "The file changed on disk since this page was drawn, so nothing was saved. The file was reloaded";
async function writeFile(path, text) {
  const f = files.get(path);
  const onDisk = await (await f.handle.getFile()).text();
  if (onDisk !== f.text || drawn.get(path) !== f.text) {
    f.text = onDisk;
    rebuild();
    const e = new Error(STALE + ".");
    e.stale = true;
    throw e;
  }
  const w = await f.handle.createWritable();
  await w.write(text);
  await w.close();
  f.text = text;
  f.mtime = Date.now();
  drawn.set(path, text);
  rebuild();
}

// ---------- text rendering ----------

// ---------- settings (how this team writes IDs; remembered in the browser) ----------

const SETTINGS_KEY = "sv-settings";
// RL-01 RL-06 codeSearch is empty by default, and like every setting it is kept in this browser only
const settingsDefaults = () => ({ ...P.DEFAULTS, warnMain: true, untraced: true, staleDays: 7, codeSearch: "", adrDir: "docs/adr", scanTests: [], scanSkip: [] });
const savedSettings = () => { try { return { ...settingsDefaults(), ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch { return settingsDefaults(); } };
let settings = savedSettings();
let REF_RE = /(?!)/g;
// RL-04 ID tags, each with a small "search the code" icon when the Code search link setting is filled in
function idTags(ids, sep = "") {
  return ids.map((i) => {
    const href = L.codeLink(settings.codeSearch, i);
    const t = `Search the code for ${i}`;
    return `<span class="id">${esc(i)}</span>` + (href ? `<a class="codelink" href="${esc(href)}" target="_blank" rel="noopener noreferrer" title="${esc(t)}" aria-label="${esc(t)}">${icon("search")}</a>` : "");
  }).join(sep);
}
function applySettings() {
  P.configure(settings);
  const src = settings.ids.filter((s) => s && s.trim()).map((s) => "(?:" + s.trim() + ")");
  REF_RE = src.length ? new RegExp("\\b(?:" + src.join("|") + ")\\b", "g") : /(?!)/g;
}
applySettings();
const NOT_REF = /^(SHA|UTF|ISO|RFC|TLS|AES|MD)-/;

function normRef(ref) {
  let m;
  if ((m = ref.match(/^ADR[ -](\d+)$/))) return "ADR " + m[1];
  return ref.replace(/\s+/g, " ");
}

const linkify = (s) => s.replace(REF_RE, (m) => NOT_REF.test(m) ? m : `<a class="ref" data-ref="${esc(m)}">${m}</a>`);

// [text](target) in Markdown (split by L.mdLinkParts): an ID as text is the ID's own link, a web address opens in a new
// tab, and any other target leaves the text, with the target on hover. With links off, every link is only its text.
const isRef = (t) => new RegExp("^(?:" + REF_RE.source + ")$").test(t) && !NOT_REF.test(t);
function mdLinks(s, links) {
  const lk = links ? linkify : (x) => x;
  return L.mdLinkParts(s, links ? isRef : null).map((p) =>
    !p.kind ? lk(esc(p.text))
    : p.kind === "ref" ? `<a class="ref" data-ref="${esc(p.text)}" title="${esc(p.target)}">${esc(p.text)}</a>`
    : p.kind === "web" && links ? `<a href="${esc(p.target)}" target="_blank" rel="noopener noreferrer">${esc(p.text)}</a>`
    : `<span class="mdlink" title="${esc(p.target)}">${lk(esc(p.text))}</span>`).join("");
}
// MD-01 `code`, **bold** (which may hold code) and links, every piece of text escaped
function inline(s, links = true) {
  return L.mdInlineParts(s).map((p) =>
    p.kind === "code" ? `<code>${esc(p.text)}</code>`
    : p.kind === "bold" ? `<b>${L.mdInlineParts(p.text).map((q) => (q.kind === "code" ? `<code>${esc(q.text)}</code>` : mdLinks(q.text, links))).join("")}</b>`
    : mdLinks(p.text, links)).join("");
}

// MD-04 a GitHub table in its own box, which scrolls sideways when the table is wider than the page
const ALIGN = { left: "al-left", center: "al-center", right: "al-right" };   // only these class names reach the page
function tableHtml(t) {
  const cell = (tag, text, i) => `<${tag}${ALIGN[t.align[i]] ? ` class="${ALIGN[t.align[i]]}"` : ""}>${inline(text)}</${tag}>`;
  return `<div class="mdtable"><table><thead><tr>${t.head.map((c, i) => cell("th", c, i)).join("")}</tr></thead>` +
    `<tbody>${t.rows.map((r) => `<tr>${r.map((c, i) => cell("td", c, i)).join("")}</tr>`).join("")}</tbody></table></div>`;
}

function stepHtml(line) {
  const m = line.match(/^- \*\*(GIVEN|WHEN|THEN|AND)\*\*\s*(.*)$/);
  return m ? `<li class="step"><b class="${m[1].toLowerCase()}">${m[1]}</b>${inline(m[2])}</li>` : `<li>${inline(line.replace(/^- /, ""))}</li>`;
}

// GIVEN / WHEN / THEN as three columns; AND stays with the phase it follows
function stepCols(steps) {
  const cols = { given: [], when: [], then: [] };
  let cur = "given";
  for (const line of steps) {
    const m = line.match(/^- \*\*(GIVEN|WHEN|THEN|AND)\*\*\s*(.*)$/);
    if (!m) { cols[cur].push(`<li>${inline(line.replace(/^- /, ""))}</li>`); continue; }
    if (m[1] !== "AND") cur = m[1].toLowerCase();
    cols[cur].push(`<li>${m[1] === "AND" ? `<b class="and">AND</b>` : ""}${inline(m[2])}</li>`);
  }
  return `<div class="sccols">${["given", "when", "then"].map((k) => `<div class="sccol k-${k}"><h5>${k.toUpperCase()}</h5>${cols[k].length ? `<ul>${cols[k].join("")}</ul>` : `<p class="none">–</p>`}</div>`).join("")}</div>`;
}

function mdHtml(md) {
  const out = [];
  let inList = false, inCode = false;
  const close = () => { if (inList) { out.push("</ul>"); inList = false; } };
  const lines = md.split(P.EOL_RE);   // the same line breaks as the parser, so the page and the counts agree
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("```")) { close(); out.push(inCode ? "</pre>" : "<pre>"); inCode = !inCode; continue; }
    if (inCode) { out.push(esc(line) + "\n"); continue; }
    let m, t;
    const item = /^\s*[-*]\s+(?:\[( |x|X)\]\s+)?(.*)/;
    if ((m = line.match(/^(#{1,6})\s+(.*)/))) { close(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); }
    else if (!item.test(line) && (t = L.mdTable(lines, i))) { close(); out.push(tableHtml(t)); i = t.next - 1; }
    else if ((m = line.match(item))) {
      if (!inList) { out.push("<ul>"); inList = true; }
      if (m[1] !== undefined) out.push(`<li class="task"><input type="checkbox" disabled ${m[1] !== " " ? "checked" : ""}> ${inline(m[2])}</li>`);
      else out.push(stepHtml(line.trim()));
    } else if (line.trim()) { close(); out.push(`<p>${inline(line)}</p>`); }
    else close();
  }
  close();
  return out.join("\n");
}

const bar = (done, total) => {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return `<span class="bar" title="${done} of ${total}"><i style="width:${pct}%"></i></span>`;
};
const trunc = (s, n) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "") + "…" : s);
const fileUrl = (path, i) => `/f/${enc(path)}${i != null ? "?r=" + i : ""}`;
const kindChip = (k) => (k ? `<span class="kind ${k.toLowerCase()}">${k}</span>` : "");

// ---------- navigation ----------

function parseHash() {
  const raw = location.hash.slice(1) || "/";
  const [p, qs] = raw.split("?");
  return { parts: p.split("/").slice(1).map(decodeURIComponent), params: new URLSearchParams(qs || ""), raw };
}

function go(url) {
  scrollKeep.flush();   // NV-01 where this page was, before the address moves on
  if (location.hash === "#" + url) { scrollKeep.top = true; render(); } else location.hash = url;   // the same link again: from the top
}

// NV-01 Back and Forward return to where the page was. Each step of the history keeps how far its page was scrolled
// (history.state.y, kept by the browser for that step, also across a reload); a new address opens at the top, or at the
// requirement it names. A page drawn again in place (the scan, Reload, the ADR folder read) stays where it is; a saved requirement is still shown at the top
const scrollKeep = {
  timer: 0, href: null, top: false,
  save() { try { history.replaceState(L.scrollState(history.state, $("main").scrollTop), ""); } catch { /* the page still works */ } },
  flush() { clearTimeout(this.timer); if (this.href === location.href) this.save(); },
  // where the page about to be drawn goes: null for the top (or its requirement)
  target() {
    const top = this.top;
    this.top = false;
    return L.scrollTarget({ top, again: location.href === this.href, current: $("main").scrollTop, saved: history.state && history.state.y });
  },
  restore(y) {
    const m = $("main");
    m.scrollTo({ top: y, behavior: "instant" });   // at once, not the smooth scroll of the page
    requestAnimationFrame(() => { if (Math.abs(m.scrollTop - y) > 1) m.scrollTo({ top: y, behavior: "instant" }); });
  },
};
$("main").addEventListener("scroll", () => {
  const href = location.href;
  clearTimeout(scrollKeep.timer);
  scrollKeep.timer = setTimeout(() => { if (location.href === href) scrollKeep.save(); }, L.SCROLL_SAVE_MS);   // never into the next step's entry
}, { passive: true });

function openRef(ref) {
  const n = normRef(ref);
  const hits = idx.reqs.filter((r) => r.scope === "current" && r.ids.includes(n));
  if (hits.length === 1) return go(fileUrl(hits[0].path, hits[0].index));
  if (!hits.length && L.adrNumber(n) != null && adrDir() && activeSrc() && activeSrc().parent) return go("/adr?n=" + enc(n));   // no requirement has it: the record itself
  searchRef(n);
}
function searchRef(n) { rq.q = n; rq.exact = true; rq.cap = ""; go("/reqs"); }

// An ADR reference with no requirement of that ID: the record's file, read only, from the ADR folder (a setting) of the
// repository folder that holds this source's openspec folder, the folder the code scan reads. ADRs are not part of OpenSpec.
const adrDir = () => L.adrDirCheck(settings.adrDir).dir || "";
async function findAdr(n) {
  const x = activeSrc(), dir = adrDir();
  if (!x || !x.parent || n == null || !dir) return null;
  let d = x.parent;
  try { for (const p of dir.split("/")) d = await d.getDirectoryHandle(p); } catch { return null; }
  const names = [];
  for await (const [name, h] of d.entries()) if (h.kind === "file" && L.isAdrFile(name, n)) names.push(name);
  return names.length ? dir + "/" + names.sort()[0] : null;
}
// The names of the files in the ADR folder, read once for each source, folder and load of the openspec folder (rebuild
// clears it); null when ADR records are off, there is no repository folder, or the ADR folder is missing
async function adrList() {
  const x = activeSrc(), dir = adrDir();
  const key = `${activeKey}|${dir}|${settings.ids.join("\n")}`;
  if (adrList.key === key) return adrList.names;
  let names = null;
  if (x && x.parent && L.adrOn(settings.ids, dir)) {
    try {
      let d = x.parent;
      for (const p of dir.split("/")) d = await d.getDirectoryHandle(p);
      names = [];
      for await (const [name, h] of d.entries()) if (h.kind === "file") names.push(name);
    } catch { names = null; }
  }
  adrList.key = key; adrList.names = names;
  return names;
}
// For the Dashboard: the ADRs the openspec files cite that have no file yet, or undefined when ADR records are off
function adrHealth() {
  if (adrList.names == null || adrList.key !== `${activeKey}|${adrDir()}|${settings.ids.join("\n")}`) return undefined;
  const cited = adrCitedHere();
  return { dir: adrDir(), records: L.adrRecords(adrList.names).length, cited: cited.length, missing: L.adrMissing(cited, adrList.names) };
}
// AD-HINT for the Dashboard: ADR records are off, yet the openspec folder cites ADRs
const adrCitedHere = () => L.adrCited([...files].map(([p, f]) => [p, f.text]));
const adrHint = () => L.adrHint(settings.ids, adrDir(), adrCitedHere());
// One click from the Dashboard: the suggested ADR pattern joins the ID patterns, saved as Settings would save it
function addAdrPattern() {
  const src = P.SUGGESTED_IDS[0].src;
  if (settings.ids.includes(src) || !discardOk()) return;
  settings = { ...settings, ids: [...settings.ids, src] };
  if (!demo) localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));   // DM-03
  applySettings();
  if (idx) { rebuild(); render(); }
  $("status").textContent = "ADR pattern added. Settings, Requirement IDs, can take it out again.";
}
async function viewAdr(ref) {
  const label = normRef(ref), here = location.hash;
  const search = `<a data-refsearch="${esc(label)}">Requirements that mention ${esc(label)}</a>`;
  setView(`<h1>${esc(label)}</h1><p class="hint">Looking for its file…</p>`);
  let path = null, text = null;
  try { path = await findAdr(L.adrNumber(label)); if (path) text = await readAt(activeSrc().parent, path); } catch { text = null; }
  if (location.hash !== here) return;   // another page was opened meanwhile
  if (text == null) return setView(`<h1>${esc(label)}</h1>
    <p class="hint">No requirement has this ID, and no file for it was found in <code>${esc(adrDir())}/</code> of <code>${esc(activeSrc().folder || "the repository")}</code>. The ADR folder can be changed in Settings.</p>${adrMentionsHtml(label)}<p>${search}</p>`);
  setView(`<p class="meta adrpath"><code>${esc(path)}</code> · read only, from the repository · ${search}</p><div class="adrdoc">${mdHtml(text)}</div>`);
}

// One quoted line of Markdown, inline: a heading's #, a quote's > and a list marker go, a task's box shows as a checkbox
function mentionLine(t) {
  let s = t.replace(/^#{1,6}\s+/, "").replace(/^>\s?/, "");
  const m = /^(?:[-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?/.exec(s);
  let box = "";
  if (m) { s = s.slice(m[0].length); if (m[1]) box = `<input type="checkbox" disabled${m[1] === " " ? "" : " checked"} aria-label="${m[1] === " " ? "Open task" : "Done task"}"> `; }
  return box + inline(s);
}
// For an ADR with no file: the openspec files that cite it, so a change that plans the record (it is not written yet) shows
function adrMentionsHtml(label) {
  const ms = L.adrMentions([...files].map(([p, f]) => [p, f.text]), L.adrNumber(label));
  if (!ms.length) return `<p class="hint">No file in the openspec folder mentions ${esc(label)} either.</p>`;
  const plans = [...new Set(ms.filter((m) => m.change).map((m) => m.change))];
  const lead = plans.length
    ? `It may not be written yet: ${plans.map((c) => `<a data-go="/c/${enc(c)}">${esc(c)}</a>`).join(", ")} ${plans.length === 1 ? "is a change that mentions" : "are changes that mention"} it.`
    : `These files mention it:`;
  const rows = ms.map((m) => `<li><a data-go="${esc(fileUrl(m.path))}"><code>${esc(m.path)}</code></a>${m.archived ? ` <span class="meta">archived</span>` : ""}
    <ul>${m.lines.map((l) => `<li><span class="meta">line ${l.line}</span> ${mentionLine(l.text)}</li>`).join("")}${m.count > m.lines.length ? `<li class="meta">and ${m.count - m.lines.length} more</li>` : ""}</ul></li>`).join("");
  return `<div class="adrmentions"><p>${lead}</p><ul>${rows}</ul></div>`;
}

// With the viewer scoped to the focus: the specs the change adds that are not main specs yet, so an empty or short list is explained
function newSpecsHint(fc, fs) {
  if (!fs) return "";
  const fresh = [...fs].filter((n) => !idx.caps.has(n));
  if (!fs.size) return `<p class="hint scopehint">${esc(shortName(fc))} names no specs.</p>`;
  if (!fresh.length) return "";
  const list = fresh.map((n) => `<code>${esc(n)}</code>`).join(", ");
  return `<p class="hint scopehint">${fresh.length === fs.size ? "Only new specs" : "Also new specs"} in <a data-go="/c/${enc(fc.name)}">${esc(shortName(fc))}</a>: ${list}. They join the main specs when it is archived.</p>`;
}
function renderTree() {
  const t = $("tree");
  if (!idx) return;
  const cur = location.hash.slice(1) || "/";
  // what: says what the count is when the page shows more than it counts, as Pipeline does with its archived lane
  const a = (url, label, n, ic, hint, what, mark = "") => `<a data-go="${esc(url)}" data-q="${esc(label.toLowerCase())}" title="${esc(label)}${what ? `: ${esc(what)}` : ""}${hint ? ` (${hint})` : ""}" class="${cur.split("?")[0] === url.split("?")[0] ? "active" : ""}">${icon(ic || "file")}<span class="lab">${esc(label)}${mark}</span>${n != null ? `<span class="n">${n}</span>` : ""}</a>`;
  const sec = (key, ic, title, n, body, dflt = true) => `<details class="nsec" data-sec="${key}" ${(navState[key] ?? dflt) ? "open" : ""}><summary title="${esc(title)}">${icon("chevron", "chev")}${icon(ic)}<span class="lab">${title}</span>${n != null ? `<span class="n">${n}</span>` : ""}</summary>${body}</details>`;
  const changes = [...idx.changes.values()];
  const active = changes.filter((c) => !c.archived), archived = changes.filter((c) => c.archived).reverse();
  const count = (cap) => idx.reqs.filter((r) => r.scope === "current" && r.cap === cap).length;
  const fc = focusChange(), fs = focusScope();
  const specList = [...idx.caps.values()].filter((c) => !fs || fs.has(c.name));
  const activeList = active.filter((c) => !fs || c === fc);
  // FR-01 the full count in the menu, the tasks left in the rail (style.css shows one of the two)
  const focusBadge = (c) => { const f = L.focusTasks(c.tasks); return `<span class="nfull">${esc(f.full)}</span><span class="nrail">${esc(f.rail)}</span>`; };
  t.innerHTML =
    `<div class="tfilter">${icon("search")}<input id="tq" type="search" placeholder="Filter the menu…" aria-label="Filter the menu" autocomplete="off" value="${esc(treeQ)}"></div>` +
    `<div class="nviews">` +
    a("/", "Overview", null, "home", "g o") + a("/focus", "Focus", fc ? focusBadge(fc) : null, "focus", "g f", fc ? `${L.focusTasks(fc.tasks).tip} in ${fc.name}` : "") +
    a("/dashboard", "Dashboard", null, "dashboard", "g d") + a("/pipeline", "Pipeline", active.length, "pipeline", "g p", `${active.length} active change${active.length === 1 ? "" : "s"}, archived not counted`) + a("/timeline", "Timeline", null, "timeline", "g t") +
    a("/compare", "Compare", null, "compare", "g c") + a("/matrix", "Matrix", null, "matrix", "g m") +
    (shownSources().length > 1 ? a("/branches", "Branches", shownSources().length - 1, "branches", "g b", "sources compared with the base, one row each") : "") +   // the base is not a row of its own
    a("/reqs", "All requirements", idx.reqs.filter((r) => rq.scope[r.scope] && (!fs || fs.has(r.cap))).length, "list", "g r") + `</div>` +   // as many as the page lists before a search
    sec("specs", "file", "Specs", specList.length, specList.map((c) => a(fileUrl(c.path), c.name, count(c.name), "file")).join("") + newSpecsHint(fc, fs)) +
    sec("changes", "change", "Active changes", activeList.length, activeList.map((c) => a("/c/" + enc(c.name), c.name, `${c.tasks.done}/${c.tasks.total}`, c.tasks.total && c.tasks.done === c.tasks.total ? "done" : "change", "", L.isFocus(fc && fc.name, c.name) ? L.FOCUS_TIP.toLowerCase() : "", star(c.name))).join("") || `<p class="hint">None.</p>`) +
    (fs ? "" : sec("archive", "archive", "Archive", archived.length, archived.map((c) => a("/c/" + enc(c.name), c.name, null, "archive")).join(""), false)) +
    (idx.other.length && !fs ? sec("other", "gear", "Other", idx.other.length, idx.other.map((p) => a(fileUrl(p), p, null, "gear")).join("")) : "") +
    `<p class="hint nomatch" hidden>Nothing matches.</p>`;
  filterTree();
}
// remembered open / closed state of each menu section, and the menu filter
const NAV_KEY = "sv-nav";
let navState = {}; try { navState = JSON.parse(localStorage.getItem(NAV_KEY) || "{}") || {}; } catch { navState = {}; }
let treeQ = "";
function filterTree() {
  const t = $("tree"), q = treeQ.trim().toLowerCase();
  let any = false;
  t.querySelectorAll("a[data-q]").forEach((el) => { const hit = !q || el.dataset.q.includes(q); el.hidden = !hit; if (hit) any = true; });
  t.querySelectorAll("details.nsec").forEach((d) => {
    const hits = [...d.querySelectorAll("a[data-q]")].some((el) => !el.hidden);
    d.hidden = !!q && !hits;
    if (q && hits) d.open = true;                       // while filtering, show the matches
    else if (!q) d.open = navState[d.dataset.sec] ?? d.dataset.sec !== "archive";
  });
  const nm = t.querySelector(".nomatch"); if (nm) nm.hidden = !q || any;
  const nv = t.querySelector(".nviews"); if (nv) nv.hidden = !!q && ![...nv.querySelectorAll("a[data-q]")].some((el) => !el.hidden);
}
$("tree").addEventListener("input", (e) => { if (e.target.id === "tq") { treeQ = e.target.value; filterTree(); } });
$("tree").addEventListener("toggle", (e) => {
  const d = e.target; if (!d.matches || !d.matches("details.nsec") || treeQ.trim()) return;
  navState[d.dataset.sec] = d.open; localStorage.setItem(NAV_KEY, JSON.stringify(navState));
}, true);

// ---------- views ----------

// ----- focus: the one change you are working on

const FOCUS_KEY = "sv-focus", FOCUSMODE_KEY = "sv-focusmode";
let focusName = localStorage.getItem(FOCUS_KEY) || "";      // "" = not chosen yet, "none" = chose no focus
let focusMode = localStorage.getItem(FOCUSMODE_KEY) === "1"; // scope the sidebar, requirements and matrix to the focus
function focusChange() {
  if (!idx || focusName === "none") return null;
  if (focusName && idx.changes.has(focusName) && !idx.changes.get(focusName).archived) return idx.changes.get(focusName);
  const act = [...idx.changes.values()].filter((c) => !c.archived);
  return act.length === 1 ? act[0] : null;                  // the only change in progress is the obvious focus
}
// a star after the name of the change you focus on, in every view that names changes (L.isFocus); "" for any other. A
// no-break space keeps it on the line of the name's end
function star(name) {
  const f = focusChange();
  return f && L.isFocus(f.name, name) ? `&nbsp;<span class="fstar" role="img" aria-label="${L.FOCUS_TIP}" title="${L.FOCUS_TIP}">${L.FOCUS_STAR}</span>` : "";
}
const starText = (label, name) => L.focusText(label, focusChange() && focusChange().name, name);
const focusScope = () => { const f = focusMode && focusChange(); return f ? new Set(f.specs.map((s) => s.name)) : null; };
function setFocus(name) { focusName = name || "none"; localStorage.setItem(FOCUS_KEY, focusName); render(); }
function setFocusMode(on) { focusMode = on; localStorage.setItem(FOCUSMODE_KEY, on ? "1" : "0"); render(); }
// The focus in the top bar, on every page: its name opens the Focus page, the switch scopes the viewer to its specs.
// Always there once a folder is open, so it never seems to vanish: with no focus it says why, and opens Focus to pick one.
function renderFocusChip() {
  const el = $("fchip"), f = focusChange(), s = focusScope();
  el.hidden = false;
  if (!f) {
    const busy = [...idx.changes.values()].some((c) => !c.archived);
    const [cls, label, tip] = busy ? ["none", "No focus", "No focus change. Open Focus to pick the change you are working on."]
      : ["empty", "No change in progress", "Every change in this folder is archived, so there is nothing to focus on."];
    el.className = cls;
    el.innerHTML = `<a class="fcname" data-go="/focus" title="${tip}" aria-label="${label}"><span aria-hidden="true">◎</span><span class="lbl">${label}</span></a>`;
    return;
  }
  el.className = "";
  const what = s ? `Showing only ${[...s].join(", ") || "no spec"}. Click to show everything.` : "Click to show only this change's specs in the menu, Requirements and Matrix.";
  el.innerHTML = `<a class="fcname" data-go="/focus" title="Focus: ${esc(f.name)}. Open the Focus page"><span aria-hidden="true">◎</span><span class="lbl">${esc(shortName(f))}</span></a>`
    + `<button type="button" class="fswitch${s ? " on" : ""}" role="switch" aria-checked="${s ? "true" : "false"}" aria-label="Scope to the focus" data-fmode="${s ? 0 : 1}" title="${esc(what)}"><i aria-hidden="true"></i><span class="lbl">${s ? "Scoped" : "All"}</span></button>`;
}
const ago = (ms) => L.ago(ms, Date.now());

const FTAB_KEY = "sv-focustab";
function viewFocus(params) {
  const c = focusChange();
  const act = [...idx.changes.values()].filter((x) => !x.archived);
  if (!c) {
    return setView(`<h1>Focus</h1><p class="meta">Pick the change you are working on now. This page then shows only what matters for it, and you can scope the rest of the viewer to it.</p>
      ${act.length ? `<div class="cards">${act.map((x) => `<div class="card"><h3>${esc(x.name)}</h3><p>${inline(trunc(x.why || "", 160), false)}</p>
        <div class="meta">${bar(x.tasks.done, x.tasks.total)} ${x.tasks.done}/${x.tasks.total} tasks</div><p><button class="primary" data-fpick="${esc(x.name)}">Focus on this</button></p></div>`).join("")}</div>`
        : `<p class="hint">No change is in progress.</p>`}`);
  }
  const tp = c.files.find((p) => /tasks\.md$/.test(p)) || "";
  let n = 0;
  const flat = c.tasks.groups.flatMap((g) => g.items.map((x) => ({ ...x, group: g.title, i: n++ })));
  const open = flat.filter((x) => !x.done), NEXT = 8;
  const mine = idx.reqs.filter((r) => r.change === c.name);
  const key = (r) => r.cap + "|" + r.title;
  const others = act.filter((o) => o !== c).map((o) => {
    const theirs = idx.reqs.filter((r) => r.change === o.name);
    const shared = mine.filter((r) => theirs.some((t) => key(t) === key(r))).map((r) => ({ r, t: theirs.find((t) => key(t) === key(r)) }));
    const caps = c.specs.filter((s) => o.specs.some((x) => x.name === s.name)).map((s) => s.name);
    return { o, shared, caps };
  }).filter((x) => x.shared.length || x.caps.length);
  const tabs = [
    { id: "tasks", label: "Next tasks", n: open.length },
    { id: "specs", label: "Specs", n: c.specs.length },
    { id: "overlap", label: "Overlap", n: others.length },
    { id: "tests", label: "Tests", n: mine.filter((r) => r.kind !== "REMOVED").length },
    { id: "recent", label: "Last edited" },
  ];
  const asked = (params && params.get("tab")) || localStorage.getItem(FTAB_KEY) || "tasks";
  const tab = (tabs.find((t) => t.id === asked) || tabs[0]).id;
  if (params && params.get("tab")) localStorage.setItem(FTAB_KEY, tab);
  const body = {
    tasks: () => (open.length ? `<ul class="tasks" data-path="${esc(tp)}">${open.slice(0, NEXT).map((x) =>
      `<li class="task"><label><input type="checkbox" data-task="${x.i}"> ${inline(x.text)}</label> <span class="tgroup">${esc(x.group)}</span></li>`).join("")}</ul>
      ${open.length > NEXT ? `<p class="hint">and ${open.length - NEXT} more in <a data-go="/c/${enc(c.name)}?tab=tasks">the full change</a>.</p>` : ""}<p class="hint">Tick a box to write it to tasks.md.</p>`
      : `<p class="none">${!flat.length ? "This change has no tasks yet." : c.later.length || c.specs.some((s) => s.state === "planned") ? "Every task is done, but the proposal still lists items that are not written yet." : "Every task is done. This change is ready to archive."}</p>`),
    specs: () => specRows(c, true) || `<p class="none">This change names no specs.</p>`,
    overlap: () => others.length ? others.map(({ o, shared, caps }) => `<div class="ovl"><h3><a data-go="/c/${enc(o.name)}">${esc(o.name)}</a> <small>${shared.length} requirement${shared.length === 1 ? "" : "s"} in common</small></h3>
        ${shared.length ? `<ul class="plain clk">${shared.map(({ r, t }) => `<li data-go="${esc(fileUrl(t.path, t.index))}">${r.ids.map((i) => `<span class="id">${esc(i)}</span>`).join("")} ${esc(r.name)} ${kindChip(r.kind)} <span class="meta">here</span> ${kindChip(t.kind)} <span class="meta">there</span></li>`).join("")}</ul>` : ""}
        <p class="meta">Also touches: ${caps.map(esc).join(", ")}</p> <a data-go="/compare?a=${enc(c.name)}&b=${enc(o.name)}">Compare the two</a></div>`).join("")
      : `<p class="none">No other change in progress touches the same specs.</p>`,
    tests: () => focusTests(mine),
    recent: () => (datesInfo().ok ? `<ul class="plain" id="flast"><li class="hint">Reading file dates…</li></ul>` : datesNote()),
  }[tab]();
  setView(`<h1>Focus <small>${esc(shortName(c))}</small></h1>
    <div class="fpick"><label>Working on <select id="fsel">${act.map((x) => `<option value="${esc(x.name)}" ${x === c ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
      <button data-fmode="${focusMode ? 0 : 1}" class="${focusMode ? "primary" : ""}" title="Limit the sidebar, Requirements and Matrix to this change's specs">${focusMode ? "◎ Scoped to this change" : "Scope the viewer to this change"}</button>
      <button data-fpick="none">Clear focus</button></div>
    ${stageStrip(c)}
    <div class="stats"><a class="chip ${c.tasks.total && c.tasks.done === c.tasks.total ? "done" : ""}" data-go="/focus?tab=tasks" title="Show the next tasks">${c.tasks.done} / ${c.tasks.total} tasks ${bar(c.tasks.done, c.tasks.total)}</a>
      <a class="chip" data-go="/c/${enc(c.name)}">Open the full change</a></div>
    ${c.why ? `<p class="lead">${inline(trunc(c.why, 280), false)}</p>` : ""}
    ${(() => { const r = readiness(c); return `<p class="rdyline ${r.passed === r.checks.length ? "ok" : "open"}">${r.passed === r.checks.length ? "✓ Ready" : "▲ Not ready"} to archive: ${r.passed} of ${r.checks.length} checks pass. <a data-go="/c/${enc(c.name)}?tab=overview">See the checklist</a></p>`; })()}
    <div class="mtabs ctabs" role="tablist">${tabs.map((t) => `<a role="tab" aria-selected="${t.id === tab}" class="${t.id === tab ? "on" : ""}" data-go="/focus?tab=${t.id}">${t.label}${t.n != null ? ` <span class="n">${t.n}</span>` : ""}</a>`).join("")}</div>
    <div class="ctab">${body}</div>`);
  // file dates come from the files themselves, so they show edits made outside the viewer too
  if (tab === "recent" && datesInfo().ok) Promise.all(c.files.map(async (p) => { try { const f = await files.get(p).handle.getFile(); return f.lastModified ? { p, t: f.lastModified } : null; } catch { return null; } }))
    .then((rs) => {
      const el = $("flast"); if (!el) return;
      const list = rs.filter(Boolean).sort((x, y) => y.t - x.t).slice(0, 8);
      el.innerHTML = list.length ? list.map(({ p, t }) => `<li><a data-go="${esc(fileUrl(p))}">${esc(p.replace(/^changes\/(archive\/)?[^/]+\//, ""))}</a> <span class="meta">${ago(t)}</span></li>`).join("") : `<li class="hint">The browser gave no file dates.</li>`;
    });
}

// The Focus page's Tests tab: each requirement the change adds or changes, and the test files that mention it
function focusTests(mine) {
  const list = mine.filter((r) => r.kind !== "REMOVED");
  if (!list.length) return `<p class="none">This change adds or changes no requirement yet.</p>`;
  const sc = activeScan();
  const cell = (r) => {
    if (!sc) return "";
    if (!r.ids.length) return `<td class="meta">No ID to look for</td>`;
    const tf = [...new Set(SC.mentionsOf(sc.byId, r.ids).list.filter((m) => m.kind === "test").map((m) => m.path))].sort();
    return `<td>${tf.length ? tf.map((p) => `<code class="mp">${esc(p)}</code>`).join(" ") : `<span class="tchip none" title="${esc(SC.noTestHint(r.ids, scanRules()))}">No test</span>`}</td>`;
  };
  return `${scanBar()}<table class="rtable ftests"><thead><tr><th>ID</th><th>Requirement</th><th></th>${sc ? "<th>Test files</th>" : ""}</tr></thead><tbody>${list.map((r) =>
    `<tr data-go="${esc(fileUrl(r.path, r.index) + (sc ? "&m=1" : ""))}"><td class="ids">${idTags(r.ids)}</td><td>${esc(r.name)}</td><td>${kindChip(r.kind)}</td>${cell(r)}</tr>`).join("")}</tbody></table>`;
}

// ----- pipeline: where every change stands

// artifacts the change has, in OpenSpec order
function artifacts(c) {
  return [["Proposal", !!c.proposal], ["Design", !!c.design], ["Specs", c.deltas.length > 0], ["Tasks", c.tasks.total > 0]];
}
function artifactStrip(c) {
  return `<span class="arts">${artifacts(c).map(([n, ok]) => `<span class="art ${ok ? "yes" : "no"}" title="${n}: ${ok ? "present" : "missing"}">${ok ? "✓" : "–"} ${n}</span>`).join("")}</span>`;
}
const SPEC_STATE = {
  planned: { icon: "○", label: "Planned", help: "Named in the proposal, no requirements written yet" },
  drafting: { icon: "◐", label: "Drafting", help: "Requirements written in this change, not yet in the main specs" },
  ready: { icon: "●", label: "Merges on archive", help: "Written, and every task of the change is done. It joins the main specs when the change is archived" },
  merged: { icon: "✓", label: "In specs", help: "Part of the main specs" },
};
function specRows(c, withNames) {
  if (!c.specs.length && !c.later.length) return "";
  return `<ul class="specrows">${c.specs.map((x) => {
    const key = specKey(c, x), st = SPEC_STATE[key];
    const names = withNames && x.path ? idx.reqs.filter((r) => r.change === c.name && r.cap === x.name).map((r) => `<li data-go="${esc(fileUrl(r.path, r.index))}">${kindChip(r.kind)} ${r.ids.map((i) => `<span class="id">${esc(i)}</span>`).join("")} ${esc(r.name)}</li>`).join("") : "";
    return `<li class="srow ${key}"><span class="sstate" title="${esc(st.help)}"><span class="ic">${st.icon}</span>${st.label}</span>
      <span class="sname">${x.path && withNames ? `<a data-go="${esc(fileUrl(x.path))}">${esc(x.name)}</a>` : esc(x.name)}</span>
      <span class="scount">${esc(specCounts(x) || (x.state === "planned" ? "nothing written" : ""))}</span>
      ${withNames && x.desc ? `<span class="sdesc">${inline(x.desc, false)}</span>` : ""}
      ${names ? `<ul class="snames">${names}</ul>` : ""}</li>`;
  }).join("")}${c.later.length ? `<li class="srow later"><span class="sstate"><span class="ic">○</span>Later</span><span class="sname">${c.later.length} more to write</span>${withNames ? `<ul class="snames plain">${c.later.map((t) => `<li>${inline(t, false)}</li>`).join("")}</ul>` : ""}</li>` : ""}</ul>`;
}
function stageStrip(c) {
  const at = STAGES.findIndex((x) => x.id === stageOf(c));
  return `<ol class="stages">${STAGES.map((x, i) => `<li class="${i < at ? "past" : i === at ? "now" : ""}"><span class="ic">${i < at ? "✓" : x.icon}</span>${x.label}</li>`).join("")}</ol>`;
}

// ----- timeline: changes by date

const specSummary = (c) => c.specs.map((x) => `${esc(x.name)}${specCounts(x) ? ` (${esc(specCounts(x))})` : ""}`).join(", ");

function viewTimeline() {
  const all = [...idx.changes.values()].map((c) => ({ c, start: c.created || archivedOn(c), end: archivedOn(c) })).filter((x) => x.start);
  if (!all.length) return setView(`<h1>Timeline</h1><p class="hint">No change has a date. Dates come from <code>created:</code> in .openspec.yaml and from the date at the start of an archived folder's name.</p>`);
  const today = L.localDay();
  const open = all.filter((x) => !x.end);
  const lo = Math.min(...all.map((x) => dayNum(x.start)));
  const hi = Math.max(...all.map((x) => dayNum(x.end || x.start)), open.length ? dayNum(today) : 0);
  const span = hi - lo + 1, pct = (n) => (n / span * 100).toFixed(2) + "%";
  const step = span <= 14 ? 1 : Math.ceil(span / 10);
  const ticks = []; for (let d = lo; d <= hi; d += step) ticks.push(d);

  const rows = [...all].sort((p, q) => dayNum(p.start) - dayNum(q.start) || p.c.name.localeCompare(q.c.name)).map(({ c, start, end }) => {
    const s = dayNum(start), e = Math.max(s, dayNum(end || today)), days = e - s + 1;
    const state = end ? "archived" : "open";
    return `<div class="trow" data-go="/c/${enc(c.name)}"><span class="gname" title="${esc(c.name)}">${esc(shortName(c))}${star(c.name)}</span>
      <span class="gtrack"><span class="gbar ${state}" tabindex="0" style="left:${pct(s - lo)};width:${pct(days)}" data-tv="${days} day${days === 1 ? "" : "s"}" data-tl="${esc(shortName(c))} · ${esc(start)} → ${esc(end || "today")}${end ? "" : " (in progress)"}"></span></span>
      <span class="gstate ${state}">${end ? "✓ Archived" : "◐ In progress"}</span></div>`;
  }).join("");

  // the same facts as a dated list, newest first
  const ev = [];
  for (const { c, start, end } of all) { ev.push({ d: start, k: "started", c }); if (end) ev.push({ d: end, k: "archived", c }); }
  ev.sort((p, q) => (q.d.localeCompare(p.d)) || (p.k === "archived" ? -1 : 1));
  const days = [...new Set(ev.map((x) => x.d))];
  const list = days.map((d) => `<section class="day"><h3>${esc(d)}</h3><ul>${ev.filter((x) => x.d === d).map(({ k, c }) =>
    `<li class="ev ${k}" data-go="/c/${enc(c.name)}"><span class="evk">${k === "archived" ? "✓ Archived" : "○ Started"}</span><a>${esc(shortName(c))}</a>${star(c.name)}
      <span class="evs">${c.tasks.total ? `${c.tasks.done}/${c.tasks.total} tasks` : "no tasks"}${c.specs.length ? " · " + specSummary(c) : ""}</span></li>`).join("")}</ul></section>`).join("");

  setView(`<h1>Timeline</h1>
    <p class="meta">Dates come from <code>created:</code> in each change's .openspec.yaml and from the date in the name of an archived folder. A change still in progress runs to today.</p>
    <div class="gantt" style="--n:${span / step}" role="img" aria-label="Changes by date, one bar per change">
      <div class="gaxis"><span class="gname"></span><span class="gtrack">${ticks.map((d) => `<span class="gtick" style="left:${pct(d - lo)};width:${pct(step)}">${dayStr(d).slice(5)}</span>`).join("")}</span><span class="gstate"></span></div>
      ${rows}</div>
    <h2>By date</h2>${list}`);
}

// ----- compare: two changes side by side

function viewCompare(params) {
  const all = [...idx.changes.values()].sort((p, q) => ((p.created || archivedOn(p)).localeCompare(q.created || archivedOn(q))) || p.name.localeCompare(q.name));
  if (all.length < 2) return setView(`<h1>Compare</h1><p class="hint">Needs at least two changes in the folder.</p>`);
  const pick = (n) => (n && idx.changes.get(n)) || null;
  let A = pick(params.get("a")), B = pick(params.get("b"));
  if (!A && !B) { A = all[all.length - 2]; B = all[all.length - 1]; }
  else if (!B) B = [...all].reverse().find((c) => c !== A);
  else if (!A) A = [...all].reverse().find((c) => c !== B);
  const opt = (c, sel) => `<option value="${esc(c.name)}" ${c === sel ? "selected" : ""}>${esc(starText(shortName(c), c.name))}${c.archived ? " (archived)" : ""}</option>`;
  const picker = `<div class="cmppick"><label>Change A <select id="cmpa">${all.map((c) => opt(c, A)).join("")}</select></label>
    <button id="cmpswap" title="Swap A and B">⇄</button>
    <label>Change B <select id="cmpb">${all.map((c) => opt(c, B)).join("")}</select></label></div>`;
  const nav = () => go(`/compare?a=${enc($("cmpa").value)}&b=${enc($("cmpb").value)}`);
  if (A === B) {
    setView(`<h1>Compare</h1>${picker}<p class="hint">Pick two different changes.</p>`);
    $("cmpa").onchange = nav; $("cmpb").onchange = nav;   // the pickers must stay live, or the page gets stuck here
    $("cmpswap").onclick = nav;
    return;
  }

  const rq = (c) => idx.reqs.filter((r) => r.change === c.name);
  const RA = rq(A), RB = rq(B);
  const n = (rs, k) => rs.filter((r) => r.kind === k).length;
  const dur = (c) => { const s = c.created || archivedOn(c), e = archivedOn(c) || L.localDay(); return s ? `${dayNum(e) - dayNum(s) + 1} day(s)` : "–"; };
  const facts = [
    ["Stage", (c) => STAGES.find((x) => x.id === stageOf(c)).label],
    ["Created", (c) => c.created || "–"],
    ["Archived", (c) => archivedOn(c) || "–"],
    ["Open for", dur],
    ["Tasks done", (c) => `${c.tasks.done} / ${c.tasks.total}`],
    ["Specs named", (c) => String(c.specs.length)],
    ["Requirements added", (c) => String(n(rq(c), "ADDED"))],
    ["Requirements modified", (c) => String(n(rq(c), "MODIFIED"))],
    ["Requirements removed", (c) => String(n(rq(c), "REMOVED"))],
    ["Scenarios", (c) => String(rq(c).reduce((t, r) => t + r.scenarioCount, 0))],
    ["Still to write", (c) => String(c.later.length)],
  ];
  const table = `<table class="cmptab"><thead><tr><th></th><th>${esc(shortName(A))}</th><th>${esc(shortName(B))}</th><th></th></tr></thead><tbody>${facts.map(([l, f]) => {
    const x = f(A), y = f(B); return `<tr class="${x === y ? "" : "diff"}"><th>${l}</th><td>${esc(x)}</td><td>${esc(y)}</td><td class="dm">${x === y ? "same" : "differs"}</td></tr>`; }).join("")}</tbody></table>`;

  // specs: only A, both, only B
  const sa = new Map(A.specs.map((s) => [s.name, s])), sb = new Map(B.specs.map((s) => [s.name, s]));
  const caps = [...new Set([...sa.keys(), ...sb.keys()])].sort();
  const cell = (s, c) => s ? `<span class="sstate ${specKey(c, s)}"><span class="ic">${SPEC_STATE[specKey(c, s)].icon}</span>${SPEC_STATE[specKey(c, s)].label}</span> ${esc(specCounts(s))}` : `<span class="none">not touched</span>`;
  const specTable = `<table class="cmptab"><thead><tr><th>Spec</th><th>${esc(shortName(A))}</th><th>${esc(shortName(B))}</th><th></th></tr></thead><tbody>${caps.map((k) => {
    const x = sa.get(k), y = sb.get(k);
    return `<tr class="${x && y ? "diff" : ""}"><th class="mono">${esc(k)}</th><td>${cell(x, A)}</td><td>${cell(y, B)}</td><td class="dm">${x && y ? "both touch it" : ""}</td></tr>`; }).join("")}</tbody></table>`;

  // requirements: same capability and title in both
  const key = (r) => r.cap + "|" + r.title;
  const mb = new Map(RB.map((r) => [key(r), r]));
  const both = RA.filter((r) => mb.has(key(r))).map((r) => [r, mb.get(key(r))]);
  const ka = new Set(RA.map(key)), kb = new Set(RB.map(key));
  const onlyA = RA.filter((r) => !kb.has(key(r))), onlyB = RB.filter((r) => !ka.has(key(r)));
  const li = (r) => `<li data-go="${esc(fileUrl(r.path, r.index))}">${kindChip(r.kind)} <span class="mono">${esc(r.cap)}</span> ${r.ids.map((i) => `<span class="id">${esc(i)}</span>`).join("")} ${esc(r.name)}</li>`;
  const pair = ([x, y]) => `<div class="pairc"><h4><span class="mono">${esc(x.cap)}</span> ${x.ids.map((i) => `<span class="id">${esc(i)}</span>`).join("")} ${esc(x.name)}
    <span class="dm">${SB.reqSig(x) === SB.reqSig(y) ? "identical in both" : "differs"}</span></h4>
    <div class="cmp2"><div><b>${esc(shortName(A))}</b> ${kindChip(x.kind)} <small>${x.scenarioCount} scen.</small>${mdHtml(x.body)}</div>
    <div><b>${esc(shortName(B))}</b> ${kindChip(y.kind)} <small>${y.scenarioCount} scen.</small>${mdHtml(y.body)}</div></div></div>`;
  const group = (t, rs) => `<div><h3>${t} <small>${rs.length}</small></h3>${rs.length ? `<ul class="plain clk">${rs.map(li).join("")}</ul>` : `<p class="none">None.</p>`}</div>`;

  setView(`<h1>Compare changes</h1>${picker}
    <p class="meta"><a data-go="/c/${enc(A.name)}">Open ${esc(shortName(A))}</a>${star(A.name)} · <a data-go="/c/${enc(B.name)}">Open ${esc(shortName(B))}</a>${star(B.name)}</p>
    <h2>At a glance</h2>${table}
    <h2>Specs</h2>${specTable}
    <h2>Requirements</h2>
    <div class="cmp2">${group(`Only in ${esc(shortName(A))}`, onlyA)}${group(`Only in ${esc(shortName(B))}`, onlyB)}</div>
    <h3>Touched by both <small>${both.length}</small></h3>
    ${both.length ? both.map(pair).join("") : `<p class="none">No requirement (same spec and title) appears in both changes.</p>`}`);
  $("cmpa").onchange = nav; $("cmpb").onchange = nav;
  $("cmpswap").onclick = () => go(`/compare?a=${enc(B.name)}&b=${enc(A.name)}`);
}

// ----- branches: how the sources differ, and where two of them collide

function viewBranches(params) {
  const shown = shownSources(), base = baseKey();
  const list = shown.map((x) => ({ key: x.key, label: x.label, idx: x === activeSrc() ? idx : P.buildIndex(x.files) }));
  const get = (k) => list.find((x) => x.key === k);
  const others = list.filter((x) => x.key !== base);
  let A = get(params.get("a")) || get(base), B = get(params.get("b"));
  if (!B) B = list.find((x) => x !== A);   // an explicit B equal to A is kept, so the page can ask for two different sources
  const lab = (x) => x.label + (x.key === base ? " (base)" : "");
  const open = (x, url, text) => `<a data-src="${esc(x.key)}" data-go="${esc(url)}">${esc(text)}</a>`;
  const pill = (x, url, text) => `<span class="srcpill"><span class="srctag">${esc(x.label)}</span> ${open(x, url, text)}</span>`;
  const chip = (cls, t) => `<span class="kind ${cls}">${esc(t)}</span>`;

  // 1. overlap
  const found = SB.radar(list, base);
  const specUrl = (cap) => fileUrl("specs/" + cap + "/spec.md");
  const card = (f) => {
    const w = f.where.map((y) => get(y.key));
    const sources = w.map((y) => pill(y, f.type === "change" ? "/c/" + enc(f.name) : specUrl(f.cap), f.type === "change" ? "open" : "open spec")).join("");
    const [kind, head, why] = f.type === "change"
      ? ["Change", f.name, "Each source holds a different version of this change."]
      : f.type === "requirement"
        ? ["Requirement", `${f.cap}: ${f.title}`, "Each source rewrote this requirement differently."]
        : ["Requirement", `${f.cap}: ${f.title}`, `Different changes touch it: ${f.changes.join(", ")}.`];
    return `<div class="radarcard"><div class="rchead">${chip("modified", kind)}<b>${esc(head)}${f.type === "change" ? star(f.name) : ""}</b></div><p class="rcwhy">${esc(why)}</p><div class="rcsrc">${sources}</div></div>`;
  };
  const radar = others.length < 2
    ? `<p class="brnote">The overlap check needs the base and at least two other sources.</p>`
    : found.length ? `<p class="meta">${found.length} overlap${found.length === 1 ? "" : "s"}: two sources changed the same thing, so merging them will need a decision.</p>${found.map(card).join("")}`
    : `<p class="allgood">✓ No overlap found. No change or requirement was changed differently in two sources.</p>`;

  // 2. each source against the base
  const num = (v, cls) => (v ? `<span class="cnt ${cls}">${v}</span>` : `<span class="cnt zero">–</span>`);
  const rows = others.map((x) => {
    const d = SB.diffSources(get(base).idx, x.idx), c = d.changes;
    const specs = d.specs.onlyHere.length + d.specs.onlyBase.length + d.specs.changed.length;
    return `<tr><th>${esc(x.label)}</th><td>${num(c.onlyHere.length, "new")}</td><td>${num(c.differs.length, "diff")}</td><td>${num(c.onlyBase.length + c.archivedOnBase.length, "behind")}</td><td>${num(specs, "diff")}</td>
      <td><a href="#/branches?a=${enc(base)}&b=${enc(x.key)}">Compare with ${esc(get(base).label)} →</a></td></tr>`;
  }).join("");
  const summary = others.length ? `<table class="cmptab brsum"><thead><tr><th>Source</th><th title="Changes this source has and the base does not">New changes<small>only in this source</small></th><th title="Changes both have, with different content">Changed in both<small>different content</small></th><th title="Changes the base has open that this source lacks, or that the base already archived">Behind the base<small>missing here, or archived there</small></th><th title="Specs already merged into the main spec folder that differ from the base. Specs still being drafted inside a change are counted under the change.">Main specs differ<small>merged specs only</small></th><th></th></tr></thead><tbody>${rows}</tbody></table>` : "";

  // 3. two sources side by side
  const opt = (x, sel) => `<option value="${esc(x.key)}" ${x === sel ? "selected" : ""}>${esc(lab(x))}</option>`;
  const picker = `<div class="cmppick"><label>Source A <select id="bra">${list.map((x) => opt(x, A)).join("")}</select></label>
    <button id="brswap" title="Swap A and B">⇄</button><label>Source B <select id="brb">${list.map((x) => opt(x, B)).join("")}</select></label></div>`;
  let detail = "";
  if (A === B) detail = `<p class="hint">Pick two different sources.</p>`;
  else {
    const d = SB.diffSources(A.idx, B.idx), c = d.changes;
    const drafts = (n) => {   // the specs a change drafts: that is spec work even though no main spec differs yet
      const side = [B, A].find((x) => x.idx.changes.has(n) && x.idx.changes.get(n).specs.length);
      if (!side) return `<span class="none">–</span>`;
      return side.idx.changes.get(n).specs.map((x) => `<div class="brreq"><span class="mono">${esc(x.name)}</span> <small>${esc(specCounts(x) || x.state)}</small></div>`).join("");
    };
    const row = (name, status, links) => `<tr><td class="brname">${esc(name)}${star(name)}</td><td>${status}</td><td>${drafts(name)}</td><td class="brlinks">${links}</td></tr>`;
    const cr = [
      ...c.onlyHere.map((n) => row(n, chip("added", `Only in ${B.label}`), open(B, "/c/" + enc(n), "open"))),
      ...c.onlyBase.map((n) => row(n, chip("removed", `Only in ${A.label}`), open(A, "/c/" + enc(n), "open"))),
      ...c.differs.map((n) => row(n, chip("modified", "Differs"), `${open(A, "/c/" + enc(n), "in " + A.label)} · ${open(B, "/c/" + enc(n), "in " + B.label)}`)),
      ...c.archivedOnBase.map((n) => row(n, chip("renamed", `Archived in ${A.label}, open in ${B.label}`), open(B, "/c/" + enc(n), "open"))),
      ...c.archivedHere.map((n) => row(n, chip("renamed", `Archived only in ${B.label}`), open(B, "/c/" + enc(n), "open"))),
    ];
    const changes = cr.length ? `<table class="cmptab brtab"><thead><tr><th>Change</th><th>Difference</th><th title="Specs this change drafts or edits. They are not merged into the main specs yet.">Specs it drafts</th><th></th></tr></thead><tbody>${cr.join("")}</tbody></table>` : `<p class="allgood">✓ The same changes in both.</p>`;
    const reqLine = (k, t) => `<div class="brreq">${kindChip(k)} ${esc(t)}</div>`;
    const sr = [
      ...d.specs.onlyHere.map((n) => `<tr><th class="mono">${esc(n)}</th><td>${chip("added", `Only in ${B.label}`)}</td></tr>`),
      ...d.specs.onlyBase.map((n) => `<tr><th class="mono">${esc(n)}</th><td>${chip("removed", `Only in ${A.label}`)}</td></tr>`),
      ...d.specs.changed.map((x) => `<tr><th class="mono">${esc(x.cap)}</th><td>${[...x.added.map((t) => reqLine("ADDED", t)), ...x.modified.map((t) => reqLine("MODIFIED", t)), ...x.removed.map((t) => reqLine("REMOVED", t))].join("")}</td></tr>`),
    ];
    const draftsNote = cr.length ? " Specs still being drafted inside a change are listed with the change above." : "";
    const specs = sr.length ? `<p class="meta">Requirements are shown as they are in ${esc(B.label)} compared with ${esc(A.label)}.${draftsNote}</p><table class="cmptab brtab"><thead><tr><th>Spec</th><th>Difference</th></tr></thead><tbody>${sr.join("")}</tbody></table>` : `<p class="allgood">✓ The merged specs are the same in both.${draftsNote}</p>`;
    detail = `<h3>Changes <span class="brn">${cr.length}</span></h3>${changes}<h3>Main specs <span class="brn">${sr.length}</span> <small>already merged</small></h3>${specs}`;
  }

  const un = S.unseenBranches({ ...gitRefs, held: sources.map((x) => x.branch).filter(Boolean) });
  const bl = (l) => l.map((b) => `<code>${esc(b)}</code>`).join(" ");
  const unseen = un.checkedOut.length + un.localOnly.length + un.remoteOnly.length === 0 ? "" : `<h2>Branches git knows that are not shown</h2>
    <p class="meta">The viewer reads folders, not git history, so a branch appears here only when a folder of it holds an <code>openspec</code> folder. To see one, check it out into its own folder (<code>git worktree add ../name branch</code>), then pick the parent folder again.</p>
    <table class="cmptab brtab"><tbody>
    ${un.checkedOut.length ? `<tr><th>Checked out, no openspec folder</th><td>${bl(un.checkedOut)}</td></tr>` : ""}
    ${un.localOnly.length ? `<tr><th>Local, not checked out</th><td>${bl(un.localOnly)}</td></tr>` : ""}
    ${un.remoteOnly.length ? `<tr><th>Remote only</th><td>${bl(un.remoteOnly)}</td></tr>` : ""}</tbody></table>`;

  setView(`<h1>Branches</h1>
    <p class="meta">Each source is one openspec folder, for example one branch. The base is <b>${esc(get(base).label)}</b>. Nothing here changes any file.</p>
    <section class="brsec"><h2>Each source against the base</h2><p class="brlead">One row per source, counted against <b>${esc(get(base).label)}</b>. A dash means nothing differs.</p>${summary}</section>
    <section class="brsec"><h2>Possible overlap</h2>${radar}</section>
    <section class="brsec"><h2>Compare two sources</h2>${picker}${detail}</section>${unseen ? `<section class="brsec">${unseen}</section>` : ""}`);
  const nav = () => go(`/branches?a=${enc($("bra").value)}&b=${enc($("brb").value)}`);
  $("bra").onchange = nav; $("brb").onchange = nav;
  $("brswap").onclick = () => go(`/branches?a=${enc(B.key)}&b=${enc(A.key)}`);
}

// ----- matrix: which change touched what

const KIND_GLYPH = { ADDED: "+ Added", MODIFIED: "~ Modified", REMOVED: "− Removed", RENAMED: "→ Renamed" };

function viewMatrix(params) {
  const mode = params.get("v") === "spec" ? "spec" : "req";
  const cap = params.get("cap") || "", flt = params.get("f") || "";
  const sc = focusScope();
  let changes = [...idx.changes.values()].sort((p, q) => ((p.created || archivedOn(p)).localeCompare(q.created || archivedOn(q))) || p.name.localeCompare(q.name));
  if (sc) changes = changes.filter((c) => c.specs.some((s) => sc.has(s.name)));
  if (!changes.length) return setView(`<h1>Matrix</h1><p class="hint">There are no changes in this folder, so there is nothing to cross with the specs.</p>`);
  const url = (o) => { const p = { v: mode, cap, f: flt, ...o }; return `/matrix?v=${p.v}${p.cap ? "&cap=" + enc(p.cap) : ""}${p.f ? "&f=" + p.f : ""}`; };
  const stageLabel = (c) => { const s = STAGES.find((x) => x.id === stageOf(c)); return `${s.icon} ${s.label}`; };
  const head = `<thead><tr><th class="mr corner"></th>${changes.map((c) => `<th class="mc" title="${esc(c.name)}"><a data-go="/c/${enc(c.name)}">${esc(shortName(c))}</a>${star(c.name)}<span class="ms">${stageLabel(c)}</span></th>`).join("")}<th class="mt">Changes</th></tr></thead>`;
  const total = (n) => `<td class="mt">${n ? (n > 1 ? `<b>${n}×</b>` : "1×") : "–"}</td>`;
  const tabs = `<div class="mtabs" role="tablist">
    <a role="tab" data-go="${esc(url({ v: "req" }))}" class="${mode === "req" ? "on" : ""}">Requirements × changes</a>
    <a role="tab" data-go="${esc(url({ v: "spec" }))}" class="${mode === "spec" ? "on" : ""}">Specs × changes</a></div>`;

  let body = "", summary = "", legend = "", filters = "";
  if (mode === "req") {
    const key = (r) => r.cap + "|" + r.title;
    const rows = new Map();
    for (const r of idx.reqs) if (r.scope === "current") rows.set(key(r), { r, current: true, cells: new Map() });
    for (const r of idx.reqs) if (r.scope !== "current") {
      if (!rows.has(key(r))) rows.set(key(r), { r, current: false, cells: new Map() });
      rows.get(key(r)).cells.set(r.change, { kind: r.kind || "ADDED", url: fileUrl(r.path, r.index) });
    }
    const all = [...rows.values()].filter((x) => !sc || sc.has(x.r.cap));
    const multi = all.filter((x) => x.cells.size >= 2).length, none = all.filter((x) => x.current && !x.cells.size).length;
    const caps = [...new Set(all.map((x) => x.r.cap))].sort();
    let shown = all.filter((x) => (!cap || x.r.cap === cap) && (flt === "multi" ? x.cells.size >= 2 : flt === "none" ? x.current && !x.cells.size : true));
    shown = shown.sort((p, q) => p.r.cap.localeCompare(q.r.cap));
    let last = "";
    body = shown.map((x) => {
      const r = x.r;
      const sep = r.cap !== last ? `<tr class="mcap"><th colspan="${changes.length + 2}">${esc(r.cap)}</th></tr>` : "";
      last = r.cap;
      return sep + `<tr><th class="mr" data-go="${esc(fileUrl(r.path, r.index))}">${idTags(r.ids)} ${esc(trunc(r.name, 70))}${x.current ? "" : ` <span class="mnew" title="Not in the main specs yet">not merged</span>`}</th>
        ${changes.map((c) => { const m = x.cells.get(c.name); return m ? `<td class="mx" data-go="${esc(m.url)}"><span class="kind ${m.kind.toLowerCase()}">${KIND_GLYPH[m.kind] || esc(m.kind)}</span></td>` : `<td class="mx none">·</td>`; }).join("")}${total(x.cells.size)}</tr>`;
    }).join("") || `<tr><td colspan="${changes.length + 2}" class="none">Nothing matches.</td></tr>`;
    summary = `${all.length} requirements · ${multi} touched by 2 or more changes · ${none} not explained by any change`;
    filters = `<div class="filters"><label>Spec <select id="mcap"><option value="">All</option>${caps.map((c) => `<option ${c === cap ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
      <label>Show <select id="mflt">${[["", "All requirements"], ["multi", "Touched by 2 or more changes"], ["none", "Not explained by any change"]].map(([v, l]) => `<option value="${v}" ${v === flt ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>`;
    legend = `<span class="kind added">+ Added</span> <span class="kind modified">~ Modified</span> <span class="kind removed">− Removed</span> <span class="lg">· not touched</span>`;
  } else {
    const names = [...new Set([...idx.caps.keys(), ...changes.flatMap((c) => c.specs.map((s) => s.name))])].filter((n) => !sc || sc.has(n)).sort();
    const touch = (name) => changes.filter((c) => c.specs.some((s) => s.name === name)).length;
    body = names.map((name) => `<tr><th class="mr mono" ${idx.caps.has(name) ? `data-go="${esc(fileUrl(idx.caps.get(name).path))}"` : ""}>${esc(name)}${idx.caps.has(name) ? "" : ` <span class="mnew" title="Not in the main specs yet">not merged</span>`}</th>
      ${changes.map((c) => { const s = c.specs.find((x) => x.name === name); if (!s) return `<td class="mx none">·</td>`; const key = specKey(c, s), st = SPEC_STATE[key];
        return `<td class="mx" data-go="/c/${enc(c.name)}" title="${esc(st.help)}"><span class="sstate ${key}"><span class="ic">${st.icon}</span>${st.label}</span><span class="mcount">${esc(specCounts(s))}</span></td>`; }).join("")}${total(touch(name))}</tr>`).join("");
    const busy = names.filter((n) => changes.filter((c) => !c.archived && c.specs.some((s) => s.name === n)).length >= 2);
    summary = `${names.length} specs · ${busy.length ? `${busy.length} touched by 2 or more changes in progress: ${busy.map(esc).join(", ")}` : "none touched by 2 or more changes in progress"}`;
    legend = Object.values(SPEC_STATE).map((s) => `<span class="lg"><span class="ic">${s.icon}</span> ${s.label}</span>`).join(" ") + ` <span class="lg">· not touched</span>`;
  }
  setView(`<h1>Matrix</h1>${tabs}<p class="meta">${summary}</p>${filters}<p class="mlegend">${legend}</p>
    <div class="mwrap"><table class="mxt">${head}<tbody>${body}</tbody></table></div>
    <p class="hint">Changes run oldest to newest. Click a row to open it, a cell to open what that change did.</p>`);
  const nav = () => go(url({ cap: $("mcap").value, f: $("mflt").value }));
  if ($("mcap")) { $("mcap").onchange = nav; $("mflt").onchange = nav; }
}

// PL-01 PL-02 PL-03 a button that shows or hides the part of a Pipeline card or lane it names (aria-controls); its label
// says what a press does, "Show …" or "Hide …"
const pipeToggle = (id, show, hide, cls = "") => `<button type="button" class="mini ptog ${cls}" data-ptog aria-expanded="false" aria-controls="${id}" data-show="${esc(show)}" data-hide="${esc(hide)}">${esc(show)}</button>`;
function togglePipe(b) {
  const el = $(b.getAttribute("aria-controls")); if (!el) return;
  el.hidden = !el.hidden;
  b.setAttribute("aria-expanded", String(!el.hidden));
  b.textContent = el.hidden ? b.dataset.show : b.dataset.hide;
}
function viewPipeline() {
  const all = [...idx.changes.values()];
  const byStage = (id) => all.filter((c) => stageOf(c) === id);
  let n = 0;
  const tasks = (c) => c.tasks.total ? `<div class="meta">${bar(c.tasks.done, c.tasks.total)} ${c.tasks.done}/${c.tasks.total} tasks</div>` : `<div class="meta">no tasks</div>`;
  const why = (c) => c.why ? `<p>${inline(trunc(c.why, 120), false)}</p>` : "";
  // PL-03 an active card lists the first specs it touches; the rest are one press away
  const specs = (c) => {
    const k = L.cutAt(c.specs.length, L.PIPE.specs);
    if (k === c.specs.length) return specRows(c, false);
    const id = `pt-${++n}`, rest = c.specs.length - k;
    return specRows({ ...c, specs: c.specs.slice(0, k), later: [] }, false) +
      `<div id="${id}" class="pextra" hidden>${specRows({ ...c, specs: c.specs.slice(k), later: [] }, false)}</div>` +
      specRows({ ...c, specs: [] }, false) +   // the "more to write" line stays in sight, after the specs
      pipeToggle(id, `+${rest} more specs`, "Fewer specs");
  };
  const card = (c) => {
    const head = `<h3>${esc(c.name)}${star(c.name)}</h3>`;
    if (!c.archived) return `<a class="card pc" data-go="/c/${enc(c.name)}">${head}${why(c)}${tasks(c)}${specs(c)}${artifactStrip(c)}</a>`;
    // PL-01 an archived card is done with: its name, its tasks and one line, the rest one press away
    const id = `pt-${++n}`;
    return `<a class="card pc parch" data-go="/c/${enc(c.name)}">${head}${tasks(c)}<p class="meta psum">${esc(L.changeSummary(c.specs))}</p>
      <div id="${id}" class="pextra" hidden>${why(c)}${specRows(c, false)}${artifactStrip(c)}</div>${pipeToggle(id, "Show details", "Hide details")}</a>`;
  };
  const nArch = all.filter((c) => c.archived).length, nAct = all.length - nArch;   // nAct is the menu's count
  setView(`<h1>Pipeline</h1>
    <p class="meta pipecount">${nAct} active change${nAct === 1 ? "" : "s"}, ${nArch} archived.</p>
    <p class="meta">Each OpenSpec change moves from proposal to archive. Stage is worked out from the tasks: nothing ticked is Proposed, some is Implementing, all is Ready to archive.</p>
    <div class="pipe">${STAGES.map((st) => {
      const cs = byStage(st.id).reverse();
      // PL-02 the archive shows its newest; the older ones are one press away, on this page
      const k = st.id === "archived" ? L.cutAt(cs.length, L.PIPE.archived) : cs.length, id = `pt-${++n}`;
      return `<section class="lane ${st.id}"><h2><span class="ic">${st.icon}</span>${st.label} <span class="n">${cs.length}</span></h2><p class="hint">${st.help}</p>
        ${cs.slice(0, k).map(card).join("") || `<p class="none">Nothing here.</p>`}
        ${k < cs.length ? `<div id="${id}" class="pextra" hidden>${cs.slice(k).map(card).join("")}</div>${pipeToggle(id, `Show ${cs.length - k} older`, "Show fewer", "plane")}` : ""}</section>`;
    }).join("")}</div>`);
}


function setView(html, toolbarPath) {
  $("toolbar").hidden = !toolbarPath;
  $("path").textContent = toolbarPath || "";
  $("raw").hidden = !toolbarPath;
  $("fold").hidden = true;
  $("print").hidden = true;
  $("cols").hidden = true;
  $("content").classList.remove("showcols");
  $("main").onscroll = null;
  setRaw(false);
  $("content").innerHTML = html;
  $("main").scrollTo({ top: 0, behavior: "instant" });   // at once, and it stops a smooth scroll still under way on the last page
}

// text typed into an edit form or the raw editor that has not been saved
let dirty = false;
document.addEventListener("input", (e) => { if (e.target.closest && e.target.closest(".editform, #editor")) dirty = true; });
const discardOk = () => !dirty || (!!$("editor").hidden && !document.querySelector(".editform")) || confirm("You have unsaved text in an edit form. Discard it?");
window.addEventListener("beforeunload", (e) => { if (dirty && (!$("editor").hidden || document.querySelector(".editform"))) { e.preventDefault(); e.returnValue = ""; } });

function render() {
  if (!idx) return;
  const keepY = scrollKeep.target();
  snapshot();
  dirty = false;
  navToggle(false);
  const { parts, params } = parseHash();
  renderTree();
  renderFocusChip();
  renderScanButton();
  if (parts[0] === "reqs") viewReqs();
  else if (parts[0] === "pipeline") viewPipeline();
  else if (parts[0] === "timeline") viewTimeline();
  else if (parts[0] === "compare") viewCompare(params);
  else if (parts[0] === "matrix") viewMatrix(params);
  else if (parts[0] === "branches" && shownSources().length > 1) viewBranches(params);
  else if (parts[0] === "focus") viewFocus(params);
  else if (parts[0] === "dashboard") {
    const here = location.hash, before = adrList.key;
    setView(window.Dashboard.build(idx, { esc, enc, star, top: scanBar(), cfg: { ...settings, scan: activeScan(), scanRules: scanRules(), adr: adrHealth(), adrHint: adrHint() } }));
    adrList().then(() => { if (adrList.key !== before && location.hash === here) render(); });   // the ADR folder is read once, then the page is drawn again
  }
  else if (parts[0] === "c" && idx.changes.has(parts[1])) viewChange(idx.changes.get(parts[1]), params);
  else if (parts[0] === "adr") viewAdr(params.get("n") || "");
  else if (parts[0] === "f" && files.has(parts[1])) viewFile(parts[1], params.get("r"), params.get("m") === "1");
  else viewOverview();
  scrollKeep.href = location.href;
  if (keepY != null) scrollKeep.restore(keepY);
}

// a short label for a file path in the "recently edited" strip
function fileLabel(p) {
  let m;
  if ((m = p.match(/^specs\/([^/]+)\/spec\.md$/))) return { name: m[1], kind: "spec" };
  if ((m = p.match(/^changes\/(?:archive\/)?([^/]+)\/specs\/([^/]+)\/spec\.md$/))) return { name: m[2], kind: "delta of " + shortNameOf(m[1]) };
  if ((m = p.match(/^changes\/(?:archive\/)?([^/]+)\/(.+)$/))) return { name: shortNameOf(m[1]), kind: m[2] };
  return { name: p, kind: "" };
}
// in-progress changes none of whose files was edited for a while (the file dates are the only evidence)
const datesInfo = () => L.datesReliable(idx, files);
const datesNote = () => { const d = datesInfo(); const h = d.spreadHours < 1 ? "an hour" : Math.round(d.spreadHours) + " hours";
  return `<p class="datenote" role="note">▲ File dates are not shown: most files were written within ${h} of each other, which looks like a checkout, clone or copy, so the dates say nothing about when a file was last edited. Change dates still come from <code>created:</code> and the archive folder names.</p>`; };
const quietChanges = () => (datesInfo().ok ? L.quietChanges(idx, files, settings.staleDays, Date.now()) : []);
const daysSince = (ms) => L.daysSince(ms, Date.now());

function recentStrip(limit = 6) {
  if (!datesInfo().ok) {   // file dates are not real edit times: show what is true instead (created: date and task progress)
    const act = [...idx.changes.values()].filter((c) => !c.archived).sort((a, b) => (b.created || "").localeCompare(a.created || "") || a.name.localeCompare(b.name));
    return (act.length ? `<div class="recent"><span class="rtitle">In progress</span>${act.map((c) =>
      `<a class="rchip" data-go="/c/${enc(c.name)}" title="${esc(c.name)}"><span class="rn">${esc(c.name)}${star(c.name)}</span><span class="rk">${c.created ? "created " + esc(c.created) : "no created date"}</span><span class="rw">${c.tasks.done}/${c.tasks.total} tasks</span></a>`).join("")}</div>` : "") + datesNote();
  }
  const rs = [...files].filter(([p, f]) => f.mtime && !/(^|\/)\.openspec\.yaml$/.test(p)).sort((x, y) => y[1].mtime - x[1].mtime).slice(0, limit);
  if (!rs.length) return "";
  const quiet = quietChanges();
  return `<div class="recent"><span class="rtitle">Recently edited</span>${rs.map(([p, f]) => { const l = fileLabel(p);
    return `<a class="rchip" data-go="${esc(fileUrl(p))}" title="${esc(p)}"><span class="rn">${esc(l.name)}</span><span class="rk">${esc(l.kind)}</span><span class="rw">${ago(f.mtime)}</span></a>`; }).join("")}</div>${quiet.length ? `<div class="quietbar" role="status"><span class="rtitle rquiet" title="In-progress changes with no edit for ${settings.staleDays} days or more">▲ Gone quiet</span>${quiet.map(({ c, last }) =>
    `<a class="rchip stale" data-go="/c/${enc(c.name)}" title="${esc(c.name)}: last edit ${L.localDay(new Date(last))}"><span class="rn">${esc(shortName(c))}${star(c.name)}</span><span class="rk">no edit for ${daysSince(last)} days</span><span class="rw">${c.tasks.done}/${c.tasks.total} tasks done</span></a>`).join("")}</div>` : ""}`;
}

function viewOverview() {
  const changes = [...idx.changes.values()];
  const active = changes.filter((c) => !c.archived), archived = changes.filter((c) => c.archived).reverse();
  const cur = idx.reqs.filter((r) => r.scope === "current");
  const sc = cur.reduce((n, r) => n + r.scenarioCount, 0);
  const tasks = active.reduce((n, c) => [n[0] + c.tasks.done, n[1] + c.tasks.total], [0, 0]);
  const capCard = (c) => {
    const rs = cur.filter((r) => r.cap === c.name);
    return `<a class="card" data-go="${esc(fileUrl(c.path))}"><h3>${esc(c.name)}</h3><p>${inline(trunc(c.purpose.replace(/\n/g, " "), 230), false)}</p>
      <div class="meta">${rs.length} requirements · ${rs.reduce((n, r) => n + r.scenarioCount, 0)} scenarios</div></a>`;
  };
  const changeCard = (c) => `<a class="card" data-go="/c/${enc(c.name)}"><h3>${esc(c.name)}${star(c.name)}</h3>
    <p>${inline(trunc(c.why || "", 260), false)}</p>
    <div class="meta">${bar(c.tasks.done, c.tasks.total)} ${c.tasks.done}/${c.tasks.total} tasks · touches ${c.deltas.map((d) => esc(d.cap)).join(", ") || "no specs"}</div></a>`;
  setView(`
    <h1>${esc(rootDir.name)}</h1>
    <div class="stats">
      <span class="chip">${idx.caps.size} capabilities</span><span class="chip">${cur.length} requirements</span>
      <span class="chip">${sc} scenarios</span><span class="chip">${active.length} active changes</span>
      <span class="chip">${archived.length} archived</span>
    </div>
    ${recentStrip()}
    <p class="lead">What the system is specified to do, grouped by capability. Click a capability to read it, or open
    <a data-go="/reqs">all requirements</a> to search across them, or the <a data-go="/dashboard">dashboard</a> for numbers and spec health. Requirement IDs and other references are links (see Settings).</p>
    <h2>Capabilities</h2><div class="cards">${[...idx.caps.values()].map(capCard).join("")}</div>
    <h2>Active changes ${active.length ? `<small>${tasks[0]}/${tasks[1]} tasks done</small>` : ""}</h2>
    <div class="cards">${active.map(changeCard).join("") || `<p class="hint">No change is in progress.</p>`}</div>
    <h2>Archived changes</h2>
    <ul class="plain">${archived.map((c) => `<li><a data-go="/c/${enc(c.name)}">${esc(c.name)}</a> <span class="meta">${c.deltas.map((d) => esc(d.cap)).join(", ")}</span></li>`).join("")}</ul>`);
}

// ----- requirements browser

function scopeLabel(r) {
  if (r.scope === "current") return `<span class="where cur">current</span>`;
  return `<span class="where ${r.scope}">${r.scope === "flight" ? "in progress" : "archived"}: ${esc(r.change)}</span> ${kindChip(r.kind)}`;
}

function rqMatches() {
  const sc = focusScope();
  const notest = rq.notest && activeScan();   // "No test": only requirements with an ID that no test file mentions
  const q = rq.q.trim();
  const re = q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + (rq.exact ? "(?!\\d)" : ""), "i") : null;
  const rows = idx.reqs.filter((r) =>
    rq.scope[r.scope] && (!rq.cap || r.cap === rq.cap) && (!sc || sc.has(r.cap)) && (!notest || (r.ids.length && !SC.isTested(notest.byId, r.ids))) &&
    (!re || re.test(r.title + "\n" + r.body + "\n" + r.scenarios.map((s) => s.title + " " + s.steps.join(" ")).join("\n"))));
  const docs = !re ? [] : [...files].filter(([p, f]) => !/spec\.md$/.test(p) && re.test(f.text)).map(([p]) => p);
  return { rows, docs };
}

function renderReqTable() {
  kb.row = -1;
  const { rows, docs } = rqMatches();
  const sc = activeScan();
  $("rqcount").textContent = `${rows.length} requirement${rows.length === 1 ? "" : "s"}`;
  $("rqbody").innerHTML = rows.map((r) => `<tr data-go="${esc(fileUrl(r.path, r.index))}">
    <td class="ids">${idTags(r.ids)}</td>
    <td>${esc(r.name)}</td><td>${esc(r.cap)}</td><td class="num">${r.scenarioCount}</td><td>${scopeLabel(r)}</td>${sc ? testCell(r, sc) : ""}</tr>`).join("")
    || `<tr><td colspan="${sc ? 6 : 5}" class="hint">Nothing matches.</td></tr>`;
  $("rqdocs").innerHTML = docs.length
    ? `<h3>Also mentioned in</h3><ul class="plain">${docs.map((p) => `<li><a data-go="${esc(fileUrl(p))}">${esc(p)}</a></li>`).join("")}</ul>` : "";
}

// the Test files cell: the count, amber at 0, and a link that opens the card with its file list
function testCell(r, sc) {
  if (!r.ids.length) return `<td class="num tests"></td>`;
  const n = SC.mentionsOf(sc.byId, r.ids).test;
  return `<td class="num tests"><a class="tcount ${n ? "" : "none"}" data-go="${esc(fileUrl(r.path, r.index) + "&m=1")}" title="Show the files that mention ${esc(r.ids.join(" or "))}">${n}</a></td>`;
}

function viewReqs() {
  const caps = [...new Set(idx.reqs.map((r) => r.cap))].sort();
  setView(`<h1>Requirements</h1>${scanBar()}
    <div class="filters">
      <input id="rqq" type="search" placeholder="Search titles, statements, scenarios, IDs (REQ-12 ...)" value="${esc(rq.q)}">
      <select id="rqcap"><option value="">All capabilities</option>${caps.map((c) => `<option ${c === rq.cap ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
      ${[["current", "Current"], ["flight", "In progress"], ["archive", "Archived"]].map(([k, l]) =>
        `<label><input type="checkbox" data-scope="${k}" ${rq.scope[k] ? "checked" : ""}> ${l}</label>`).join("")}
      ${activeScan() ? `<label title="Only requirements with an ID that no test file mentions, from the last code scan"><input type="checkbox" id="rqnotest" ${rq.notest ? "checked" : ""}> No test</label>` : ""}
      <span id="rqcount" class="meta"></span>
    </div>
    <table class="rtable reqtab"><thead><tr><th>ID</th><th>Requirement</th><th>Capability</th><th>Scen.</th><th>Where</th>${activeScan() ? `<th title="Test files that mention the ID, from the last code scan">Test files</th>` : ""}</tr></thead><tbody id="rqbody"></tbody></table>
    <div id="rqdocs"></div>`);
  renderReqTable();
  $("rqq").focus();
}

// ----- spec file (requirement cards, structured editing)

function viewFile(path, focus, mentions) {
  const f = files.get(path);
  if (!/(^|\/)spec\.md$/.test(path)) {
    const chips = /tasks\.md$/.test(path) ? (() => { const t = P.parseTasks(f.text); return `<div class="stats"><span class="chip ${t.total && t.done === t.total ? "done" : ""}">${t.done} / ${t.total} tasks done</span></div>`; })() : "";
    return setView(chips + (/\.md$/.test(path) ? `<article>${mdHtml(f.text)}</article>` : `<pre>${esc(f.text)}</pre>`), path);
  }
  const p = P.parseSpec(f.text);
  const reqs = idx.reqs.filter((r) => r.path === path);
  const main = path.startsWith("specs/");
  const inChange = path.startsWith("changes/");
  const where = inChange ? path.split("/").slice(1, path.split("/")[1] === "archive" ? 3 : 2).slice(-1)[0] : null;
  setView(`
    <div class="specpage">
      <div class="specmain">
        <h1>${esc(p.title.replace(/ Specification$/, ""))}</h1>
        ${where ? `<p class="meta">Delta spec of change <a data-go="/c/${enc(where)}">${esc(where)}</a>${star(where)}</p>` : ""}
        <div class="purpose">${mdHtml(p.purpose)}</div>
        <div id="reqlist">${reqs.map(reqCard).join("")}</div>
        <p><button id="addreq">+ Add requirement</button></p>
      </div>
      <aside class="toc"><div class="tochead"><b>${reqs.length} requirements</b></div>
        ${reqs.map((r) => { const t = tocRow(r); return `<a data-jump="r${r.index}" class="${t.cls}" title="${esc(t.title)}">${t.dot}${r.ids.length ? `<span class="id">${esc(r.ids.join(" "))}</span> ` : ""}${esc(trunc(r.name, 60))}</a>`; }).join("")}
      </aside>
    </div>`, path);
  kb.cur = focus != null ? +focus : -1;
  $("content").dataset.path = path;
  $("content").dataset.main = main ? "1" : "";
  $("fold").hidden = false;
  $("print").hidden = false;
  $("cols").hidden = false;
  setCols(colsOn());
  $("fold").textContent = "Collapse scenarios";
  spyInit();
  if (focus != null) {
    const el = $("r" + focus);
    if (el) { el.scrollIntoView({ block: "start" }); el.classList.add("flash"); }
    if (mentions) showMentions(focus);
  }
}

// in the list beside a spec: the bar says what the changes do to the requirement (L.reqState: green added, amber modified,
// red removed, blue renamed, grey untouched), the dot whether a test mentions it after a code scan (green yes, amber no);
// the row's tooltip spells both out (L.tocTip)
// SC-17 why a row has no dot: no ID to look for, no repository folder to scan, or no scan yet
function tocRow(r) {
  const sc = activeScan(), m = sc && r.ids.length ? SC.mentionsOf(sc.byId, r.ids) : null, tested = m ? m.test > 0 : null;
  const why = !r.ids.length ? "noid" : !(activeSrc() && activeSrc().parent) ? "nofolder" : "noscan";
  const st = L.reqState(idx.reqs, r), cls = { added: 1, modified: 1, removed: 1, renamed: 1 }[st.state] ? `st-${st.state}` : "";
  const dot = tested == null ? "" : `<i class="tdot ${tested ? "ok" : "none"}" role="img" aria-label="${tested ? "A test mentions it" : "No test mentions it"}"></i>`;
  return { cls, title: L.tocTip(st, !!r.kind, m, why), dot };
}

// scenarios as a list or as GIVEN/WHEN/THEN columns (remembered)
function setCols(on) {
  $("content").classList.toggle("showcols", on);
  $("cols").textContent = on ? "Scenarios: columns" : "Scenarios: list";
  localStorage.setItem("sv-cols", on ? "1" : "0");
}
const colsOn = () => localStorage.getItem("sv-cols") !== "0";

// ----- print: a clean sheet built from the parsed data, shown only when printing

function printSheet(path, only) {
  const f = files.get(path), p = P.parseSpec(f.text);
  const all = idx.reqs.filter((r) => r.path === path);
  const list = only == null ? all : all.filter((r) => r.index === +only);
  if (!list.length) return;
  const title = p.title.replace(/ Specification$/, "");
  const one = list.length === 1 && only != null;
  const card = (r) => `<section class="preq">
    <h3>${r.ids.map((i) => `<span class="id">${esc(i)}</span>`).join(" ")} ${inline(r.name, false)}</h3>
    ${r.body ? `<div class="stmt">${mdHtml(r.body)}</div>` : ""}
    ${r.scenarios.map((sc) => `<div class="psc"><b>Scenario: ${inline(sc.title, false)}</b><ul>${sc.steps.map(stepHtml).join("")}</ul></div>`).join("")}
  </section>`;
  $("printarea").innerHTML = `
    <h1>${esc(title)}${one ? ` <small>· ${esc(list[0].ids.join(" ") || "requirement")}</small>` : ""}</h1>
    ${one ? "" : `<div class="purpose">${mdHtml(p.purpose)}</div>`}
    ${list.map(card).join("")}
    <footer class="pfooter">${esc(path)} · ${list.length} requirement${list.length === 1 ? "" : "s"} · printed ${L.localDay()}</footer>`;
  document.title = `${title}${one ? " - " + (list[0].ids.join(" ") || list[0].name) : ""}`;
  window.print();
}
const PAGE_TITLE = document.title;   // what the tab says again after printing
window.addEventListener("afterprint", () => { $("printarea").innerHTML = ""; document.title = PAGE_TITLE; });

// ----- code scan (requirement-scan)
const SC = window.SpecScan;
const activeScan = () => (activeSrc() ? scans.get(activeSrc().key) : null);
// SC-23 the reader's additions to the scan's rules, from Settings
const scanRules = () => SC.scanRules(settings.scanTests, settings.scanSkip);
// a scan made by other rules than the ones saved now: its counts may be off until the next scan
const scanOld = (sc) => !!sc && (sc.rulesKey || "") !== scanRules().key;
// SC-12 the IDs a source holds: its main specs and its open changes (archived deltas are history)
const scanIds = () => [...new Set(idx.reqs.filter((r) => r.scope !== "archive").flatMap((r) => r.ids))];
// SC-09 the last scan of each source is kept in IndexedDB, under the picked folder's name and the source,
// and read back when the folder is opened or reloaded, marked as saved until the next scan
const scanKey = (dir, x) => `scan:${dir.name}:${x.key}`;
async function savedScans(dir, list) {
  const out = new Map();
  for (const x of list) { const sc = SC.unpackScan(await idb.get(scanKey(dir, x))); if (sc) out.set(x.key, sc); }
  return out;
}
// SC-24 one Scan code, in the top bar, for every page. It says what the last scan was, and when there is nothing to scan
// it stays in its place, switched off, and says why: a button that comes and goes is hard to find again.
let scanning = false;
function scanState() {
  const x = activeSrc();
  if (!x) return { shown: false };
  if (!x.parent) return { shown: true, off: true, label: "Scan code", tip: "To scan the code, open the repository folder, or the folder above it, instead of the openspec folder." };
  if (!scanIds().length) return { shown: true, off: true, label: "Scan code", tip: "No requirement here has an ID, so there is nothing to look for in the code." };
  if (scanning) return { shown: true, busy: true, label: "Scanning…", tip: "Scanning the code…" };
  const sc = scans.get(x.key);
  if (!sc) return { shown: true, label: "Scan code", tip: `Find which tests, code and docs in ${scanPath(x)} mention each requirement ID. Reads only; nothing is written or sent.` };
  const old = scanOld(sc);
  const tip = `Scanned ${L.ago(sc.at, Date.now())}${sc.saved ? ", before the folder was last opened" : ""} · ${sc.files.toLocaleString("en")} files in ${scanPath(x)}${sc.stopped ? " · stopped at a limit" : ""}` +
    (old ? "\nThe scan settings changed after this scan: scan again to count by them." : "\nScan again to see what changed since.");
  return { shown: true, label: "Scan again", tip, old };
}
function renderScanButton() {
  const b = $("scan"), s = scanState();
  b.hidden = !s.shown;
  if (!s.shown) return;
  b.querySelector(".lbl").textContent = s.label;
  b.title = s.tip;
  b.setAttribute("aria-label", s.label + (s.old ? " (the scan settings changed)" : ""));
  b.setAttribute("aria-disabled", s.off || s.busy ? "true" : "false");
  b.classList.toggle("off", !!s.off);
  b.querySelector(".scandot").hidden = !s.old;
}
async function runScan() {
  const x = activeSrc();
  if (!x || !x.parent || scanning) return;   // SC-13 the folder that holds this source's openspec folder; none when the openspec folder itself was picked
  const limits = window.__scanLimits || SC.LIMITS;   // tests shrink the limits; the app always uses SC.LIMITS
  await busy(true, "Scanning code ...");
  scanning = true; renderScanButton();
  try {
    const res = await SC.scanTree(x.parent, { ids: scanIds(), limits, rules: scanRules(), onProgress: (n) => busy(true, `Scanning code: ${n} files`) });
    const sc = { ...res, at: Date.now(), limits };
    scans.set(x.key, sc);
    if (!demo) idb.set(SC.packScan(sc), scanKey(rootDir, x));
  } catch (e) {
    $("status").textContent = `Code scan failed: ${e.name}: ${e.message}`;
    console.error(e);
  } finally {
    scanning = false;
    busy(false);
  }
  render();
  renderScanButton();   // also before a folder's first page is drawn
}
// SC-08 SC-09 SC-13 the bar above All requirements and the Dashboard: what can be scanned, when it last ran, and any limit it hit
function scanBar() {
  const x = activeSrc();
  if (!x) return "";
  if (!x.parent) return `<p class="scanbar none">To scan the code for these IDs, pick the repository folder, or the folder above it, instead of the <code>openspec</code> folder.</p>`;
  if (!scanIds().length) return `<p class="scanbar none">No requirement here has an ID, so there is nothing to look for in the code.</p>`;
  const sc = scans.get(x.key);
  const mb = (b) => Math.round(b / 1048576) + " MB";
  const stop = sc && sc.stopped ? `<span class="scanstop" role="status">Stopped at ${sc.stopped === "files" ? sc.limits.files.toLocaleString("en") + " files" : mb(sc.limits.bytes) + " read"}: the rest of the folder was not read.</span>` : "";
  const info = sc
    ? `<span class="meta">Scanned ${esc(L.ago(sc.at, Date.now()))}${sc.saved ? ", kept from before the folder was last opened: files changed since then are not shown until you scan again" : ""} · ${sc.files.toLocaleString("en")} files in <code>${esc(scanPath(x))}</code>${sc.skippedLarge ? ` · ${sc.skippedLarge} file${sc.skippedLarge === 1 ? "" : "s"} over 1 MB skipped` : ""}${sc.unreadable ? ` · ${sc.unreadable} file${sc.unreadable === 1 ? "" : "s"} could not be read` : ""}. A mention is not proof that a scenario is covered.</span>`
    : `<span class="meta">Press <b>Scan code</b> at the top to find which tests, code and docs in <code>${esc(scanPath(x))}</code> mention each requirement ID. Reads only; nothing is written or sent.</span>`;
  const old = scanOld(sc) ? `<span class="scanstop scanold" role="status">The scan settings changed after this scan: scan again to count by them.</span>` : "";
  return `<div class="scanbar">${info}${stop}${old}</div>`;
}
// SC-10 on a requirement card: the files that mention its IDs, after a scan
// on a requirement card's header: what the last scan found, in a few words; a click opens the list below
function testChip(r) {
  const sc = activeScan();
  if (!sc || !r.ids.length) return "";
  const c = SC.mentionChip(SC.mentionsOf(sc.byId, r.ids));
  const why = c.tested ? `From the last code scan: the files that mention ${r.ids.join(" or ")}.` : SC.noTestHint(r.ids, scanRules());
  return `<button type="button" class="tchip ${c.tested ? "ok" : "none"}" data-mentions="${r.index}" title="${esc(why)} Click to list them.">${esc(c.label)}</button>`;
}
// opens the file list of one card and brings it into view
function showMentions(i) {
  const card = $("r" + i); if (!card) return;
  const d = card.querySelector("details.mentions"), el = d || card.querySelector(".mentions");
  if (d) d.open = true;
  if (el) el.scrollIntoView({ block: "nearest" });
}
function codeMentions(r) {
  const sc = activeScan();
  if (!sc || !r.ids.length) return "";
  const m = SC.mentionsOf(sc.byId, r.ids);
  // why a test the reader knows of is not counted: one line, the steps on a click
  const hint = m.test ? "" : `<details class="tnote"><summary>Why no test?</summary><ul>${SC.testSteps(r.ids, scanRules()).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>`;
  if (!m.list.length) return `<div class="mentions none"><p>No test, code file or doc mentions ${esc(r.ids.join(" or "))}.</p>${hint}</div>`;
  // SC-22 one row per file, its lines below: the words without comment or string marks, each ID marked, the line itself on hover
  // the IDs marked; in Markdown also **bold** and `code`, all from text pieces, each escaped
  const piece = (p) => { let h = esc(p.t); if (p.id) h = `<mark>${h}</mark>`; if (p.code) h = `<code>${h}</code>`; if (p.b) h = `<b>${h}</b>`; return h; };
  const marked = (t, path) => SC.lineParts(t, r.ids, SC.isMarkdown(path)).map(piece).join("");
  const line = (x) => `<li${x.clean !== undefined ? ` title="${esc(x.text)}"` : ""}><span class="mln">${x.line}</span><span class="ml">${marked(x.clean !== undefined ? x.clean : x.text, x.path)}</span></li>`;
  // SC-22 a section per kind, so a missing test shows as "Tests (0)"; each file one row (folder dimmed, name bold), a click lists its lines
  const files = SC.mentionFiles(m.list), heads = { test: "Tests", code: "Code", docs: "Docs" };
  const svg = (d) => `<svg class="micon" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const icons = { test: svg("M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M7.5 14h9"), code: svg("M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"), docs: svg("M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6") };
  const row = ({ path, kind, lines: ls }) => {
    const cut = path.lastIndexOf("/") + 1, n = ls.length;
    const ext = (/\.([A-Za-z0-9]{1,6})$/.exec(path) || [])[1] || "";
    return `<li class="mfile" data-kind="${kind}" data-path="${esc(path)}"><details><summary><span class="mext">${esc(ext.toLowerCase() || "file")}</span>`
      + `<span class="mpath"><span class="mname">${esc(path.slice(cut))}</span> <span class="mdir">${esc(path.slice(0, cut))}</span></span>`
      + `<span class="mcount">${n} line${n === 1 ? "" : "s"}</span></summary>`
      + `<ol class="mlines">${ls.map(line).join("")}</ol></details></li>`;
  };
  const sections = ["test", "code", "docs"].map((k) => {
    const mine = files.filter((f) => f.kind === k);
    return `<section class="mkind ${k}${mine.length ? "" : " empty"}"><h5>${icons[k]}<span class="mhead">${heads[k]}</span><span class="mnum">${mine.length}</span></h5>`
      + (mine.length ? `<ul class="mfiles">${mine.map(row).join("")}</ul>` : `<p class="mnone">None</p>`) + `</section>`;
  }).join("");
  return `<details class="mentions"><summary>Mentioned in ${esc(SC.mentionText(m))}</summary><div class="mgrid">${sections}</div></details>${hint}`;
}

function reqCard(r) {
  const touched = r.touchedBy.map((t) => `<a class="badge" data-go="/c/${enc(t.change)}">${t.kind || "changed"} by ${esc(t.change)}${star(t.change)}</a>`).join("");
  return `<section class="req" id="r${r.index}" data-i="${r.index}">
    <header><span class="ids">${idTags(r.ids)}</span>
      <h3>${inline(r.name)}</h3>${kindChip(r.kind)}${testChip(r)}<span class="tools"><button class="mini" data-copy="${r.index}" title="Copy a link to this requirement">Copy link</button><button class="mini" data-print="${r.index}" title="Print this requirement (p)">Print</button><button class="mini" data-edit="${r.index}">Edit</button></span></header>
    ${r.body ? `<div class="stmt">${mdHtml(r.body)}</div>` : ""}
    ${touched ? `<div class="touched">${touched}</div>` : ""}
    ${mentionedIn(r)}
    ${codeMentions(r)}
    ${r.scenarios.map((s) => `<details class="sc" open><summary>${inline(s.title)}</summary><ul class="lst">${s.steps.map(stepHtml).join("")}</ul>${stepCols(s.steps)}</details>`).join("")}
  </section>`;
}

function editForm(i, r) {
  const sc = (s) => `<div class="scform"><div class="row"><input class="sct" value="${esc(s.title)}" placeholder="Scenario title"><button type="button" class="mini rm">Remove scenario</button></div>
    <textarea class="scs" rows="4" spellcheck="false">${esc(s.steps.map(P.showStep).join("\n"))}</textarea></div>`;
  const main = $("content").dataset.main === "1";
  return `<div class="editform" data-i="${i}">
    ${shownSources().length > 1 ? `<p class="warn">You are editing the working copy of <b>${esc(activeSrc().label)}</b>.</p>` : ""}
    ${main && settings.warnMain ? `<p class="warn">You are editing a main spec. In OpenSpec, behaviour changes normally go through a change first.</p>` : ""}
    <label>Title (an ID first, if you use them, e.g. “REQ-12 A request refuses a value”)<input class="rt" value="${esc(r.title)}"></label>
    <label>Statement (use SHALL)<textarea class="rb" rows="4" spellcheck="false">${esc(r.body)}</textarea></label>
    <div class="scenarios">${r.scenarios.map(sc).join("")}</div>
    <p class="hint">One step per line, starting with GIVEN, WHEN, THEN or AND.</p>
    <div class="row"><button type="button" class="addsc">+ Scenario</button><span class="grow"></span>
      <button type="button" class="primary savereq">Save</button><button type="button" class="cancelreq">Cancel</button></div>
    <p class="err"></p></div>`;
}

function readForm(form) {
  return {
    title: form.querySelector(".rt").value.trim(),
    body: form.querySelector(".rb").value.trim(),
    scenarios: [...form.querySelectorAll(".scform")].map((d) => ({
      title: d.querySelector(".sct").value.trim(),
      steps: d.querySelector(".scs").value.split("\n").map((l) => l.replace(/\s+$/, "")).filter((l) => l.trim()).map(P.storeStep),
    })),
  };
}

async function saveReq(form) {
  const path = $("content").dataset.path, i = +form.dataset.i;
  const req = readForm(form);
  const err = form.querySelector(".err");
  if (!req.title) { err.textContent = "The title is required."; return; }
  if (req.scenarios.some((s) => !s.title)) { err.textContent = "Every scenario needs a title."; return; }
  const before = P.parseSpec(files.get(path).text).reqs.length, landsAt = P.newReqIndex(files.get(path).text);
  try {
    await writeFile(path, P.spliceReq(files.get(path).text, i, req));
  } catch (e) { err.textContent = e.message + (e.stale ? " Your text is still in this form: copy it, press Cancel, and edit again." : ""); return; }
  $("status").textContent = "Saved " + path + srcTag();
  // a new requirement may not land at index i (in a delta it goes under ADDED)
  viewFile(path, i >= before ? landsAt : i);
}

// ----- change page

// ----- archive readiness: what the viewer can check before the change is archived (it never archives)
const readiness = (c) => L.readiness(idx, c);
function readinessBox(c) {
  if (c.archived) return "";
  const { checks, notes, passed } = readiness(c), all = passed === checks.length;
  return `<div class="rdy ${all ? "ok" : "open"}"><h2>Archive readiness <small>${passed} of ${checks.length} checks pass</small></h2>
    <ul>${checks.map((k) => `<li class="${k.ok ? "ok" : "bad"}"><span class="ri">${k.ok ? "✓ Done" : "▲ Open"}</span><span><b>${esc(k.label)}</b>${k.detail ? `<br><span class="meta">${esc(k.detail)}</span>` : ""}</span></li>`).join("")}
      ${notes.map((n) => `<li class="note"><span class="ri">◇ Note</span><span>${esc(n)}</span></li>`).join("")}</ul>
    <p class="hint">${all ? "Nothing the viewer can check is in the way." : "This is a guide, not a rule: whether to archive is your call."} The viewer never archives; run the OpenSpec archive step yourself.</p></div>`;
}

const CTAB_KEY = "sv-changetab";
function viewChange(c, params) {
  const deltaReqs = idx.reqs.filter((r) => r.change === c.name);
  // the spec a delta changes: a link to it, or a note when archiving this change will create it
  const capHead = (cap) => { const s = idx.caps.get(cap);
    return s ? `<a class="caplink" data-go="${esc(fileUrl(s.path))}" title="Open this spec as it is now">${esc(cap)}</a>`
      : `${esc(cap)} <small class="meta">new spec, created when this change is archived</small>`; };
  const sec = (name) => P.section(c.proposal, name);
  const pct = c.tasks.total ? c.tasks.done === c.tasks.total : false;
  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "tasks", label: "Tasks", n: `${c.tasks.done}/${c.tasks.total}` },
    { id: "specs", label: "Spec changes", n: deltaReqs.length },
    ...(c.design ? [{ id: "design", label: "Design" }] : []),
    { id: "files", label: "Files", n: c.files.length },
  ];
  const asked = (params && params.get("tab")) || localStorage.getItem(CTAB_KEY) || "overview";
  const tab = (tabs.find((t) => t.id === asked) || tabs[0]).id;
  if (params && params.get("tab")) localStorage.setItem(CTAB_KEY, tab);
  const body = {
    overview: () => `${readinessBox(c)}${c.specs.length || c.later.length ? `<h2>Specs in this change</h2>${specRows(c, true)}` : ""}
      ${sec("Why") ? `<h2>Why</h2>${mdHtml(sec("Why"))}` : ""}
      ${sec("What Changes") ? `<h2>What changes</h2>${mdHtml(sec("What Changes"))}` : ""}
      ${!c.specs.length && !c.later.length && !sec("Why") && !sec("What Changes") ? `<p class="hint">The proposal has no Why or What Changes section.</p>` : ""}`,
    tasks: () => (() => { let n = 0; const tp = c.files.find((p) => /tasks\.md$/.test(p)) || "";
      return c.tasks.groups.map((g) => { const d = g.items.filter((x) => x.done).length;
        return `<h3>${esc(g.title)} <small>${d}/${g.items.length}</small> ${bar(d, g.items.length)}</h3><ul class="tasks marked" data-path="${esc(tp)}">${g.items.map((x) =>
          `<li class="task"><label><input type="checkbox" data-task="${n++}" ${x.done ? "checked" : ""} ${c.archived ? "disabled" : ""}> ${inline(x.text)}</label></li>`).join("")}</ul>`; }).join(""); })() || `<p class="hint">No tasks.</p>`
      + (c.tasks.total && !c.archived ? `<p class="hint">Tick a box to write it to tasks.md.</p>` : ""),
    specs: () => c.deltas.map((d) => `<h3>${capHead(d.cap)}</h3><table class="rtable"><tbody>${deltaReqs.filter((r) => r.cap === d.cap).map((r) =>
      `<tr data-go="${esc(fileUrl(r.path, r.index))}"><td>${kindChip(r.kind)}</td><td class="ids">${r.ids.map((i) => `<span class="id">${esc(i)}</span>`).join("")}</td><td>${esc(r.name)}</td><td class="num">${r.scenarioCount} scen.</td></tr>`).join("")}</tbody></table>`).join("") || `<p class="hint">This change has no spec deltas.</p>`,
    design: () => mdHtml(c.design),
    files: () => `<ul class="plain">${c.files.map((p) => { const m = datesInfo().ok && files.get(p) && files.get(p).mtime; return `<li><a data-go="${esc(fileUrl(p))}">${esc(p)}</a>${m ? ` <span class="meta">${ago(m)}</span>` : ""}</li>`; }).join("")}</ul>`,
  }[tab]();
  setView(`
    <h1>${esc(c.name)}</h1>
    <div class="stats"><span class="chip">${c.archived ? "Archived" : "In progress"}</span>
      ${c.created ? `<span class="chip">created ${esc(c.created)}</span>` : ""}
      <a class="chip ${pct ? "done" : ""}" data-go="/c/${enc(c.name)}?tab=tasks" title="Open the tasks">${c.tasks.done} / ${c.tasks.total} tasks ${bar(c.tasks.done, c.tasks.total)}</a>${artifactStrip(c)}<a class="chip" data-go="/compare?a=${enc(c.name)}">Compare with…</a>${c.archived ? "" : `<button class="chip fpin" data-fpin="${esc(c.name)}">${focusChange() === c ? "★ Focused" : "☆ Focus on this"}</button>`}</div>
    ${stageStrip(c)}
    <div class="mtabs ctabs" role="tablist">${tabs.map((t) => `<a role="tab" aria-selected="${t.id === tab}" class="${t.id === tab ? "on" : ""}" data-go="/c/${enc(c.name)}?tab=${t.id}">${t.label}${t.n != null ? ` <span class="n">${t.n}</span>` : ""}</a>`).join("")}</div>
    <div class="ctab">${body}</div>`);
}

// ----- raw editor (any file)

function setRaw(on) {
  $("content").hidden = on;
  $("editor").hidden = !on;
  $("raw").hidden = on || $("toolbar").hidden;
  $("save").hidden = !on;
  $("cancel").hidden = !on;
  if (on) { const path = currentPath(); $("editor").value = files.get(path).text; }
}
function currentPath() { const { parts } = parseHash(); return parts[0] === "f" ? parts[1] : parts[0] === "c" ? null : null; }

async function saveRaw() {
  const path = currentPath();
  try { await writeFile(path, $("editor").value); }
  catch (e) { $("status").textContent = "Save failed: " + e.message + (e.stale ? " Your text is still in the editor: copy it, press Cancel, and edit again." : ""); return; }
  $("status").textContent = "Saved " + path + srcTag();
  render();
}

// ---------- events ----------

document.addEventListener("click", (e) => {
  const t = e.target;
  if (t.closest("a.codelink")) return;   // RL-05 the search icon opens its own tab; it must not also open the row it sits in
  if (t.closest("[data-adron]")) { addAdrPattern(); return; }
  if (t.closest("[data-scan]")) {   // switched off: say why where it can be read on a touch screen too
    const s = scanState();
    if (s.off) $("status").textContent = s.tip; else runScan();
    return;
  }
  const pt = t.closest("[data-ptog]"); if (pt) { togglePipe(pt); return; }   // PL-01 PL-02 PL-03 opens a part of a card, never the change
  if (t.closest("[data-mentions]")) { showMentions(t.closest("[data-mentions]").dataset.mentions); return; }
  if (t.closest("[data-openchk]")) { const d = $("chk-" + t.closest("[data-openchk]").dataset.openchk); if (d) { d.open = true; d.scrollIntoView({ block: "start" }); } return; }
  const fm = t.closest("[data-fmode]"); if (fm) { setFocusMode(fm.dataset.fmode === "1"); return; }
  const fp = t.closest("[data-fpin]"); if (fp) { setFocus(focusChange() && focusChange().name === fp.dataset.fpin ? "none" : fp.dataset.fpin); return; }
  const fk = t.closest("[data-fpick]"); if (fk) { setFocus(fk.dataset.fpick); return; }
  const ref = t.closest("[data-ref]"); if (ref) { e.preventDefault(); return openRef(ref.dataset.ref); }
  const rs = t.closest("[data-refsearch]"); if (rs) { e.preventDefault(); return searchRef(rs.dataset.refsearch); }
  const jump = t.closest("[data-jump]"); if (jump) { const el = $(jump.dataset.jump); if (el) { el.scrollIntoView({ block: "start" }); const i = [...document.querySelectorAll(".toc a")].indexOf(jump); kb.cur = i; spyPin(i); } return; }   // j and k go on from the picked one
  const us = t.closest("[data-src]"); if (us && us.dataset.go) { useSource(us.dataset.src); return go(us.dataset.go); }
  const g = t.closest("[data-go]"); if (g && !t.closest("button, input, select")) return go(g.dataset.go);
  const pr = t.closest("[data-print]"); if (pr) return printSheet($("content").dataset.path, pr.dataset.print);
  const cp = t.closest("[data-copy]");
  if (cp) {
    const url = location.href.split("#")[0] + "#" + fileUrl($("content").dataset.path, cp.dataset.copy);
    navigator.clipboard.writeText(url).then(() => { $("status").textContent = "Link copied"; }, () => { $("status").textContent = url; });
    return;
  }
  const pli = t.closest("#pl li[data-n]"); if (pli) { palGo(+pli.dataset.n); return; }
  if (t.id === "palette") { palClose(); return; }
  const ed = t.closest("[data-edit]");
  if (ed) {
    const sec = ed.closest(".req"), i = +ed.dataset.edit;
    const r = idx.reqs.filter((x) => x.path === $("content").dataset.path)[i];
    sec.outerHTML = editForm(i, r);
    return;
  }
  if (t.id === "addreq") {
    const i = idx.reqs.filter((x) => x.path === $("content").dataset.path).length;
    t.parentElement.insertAdjacentHTML("beforebegin", editForm(i, { title: "", body: "", scenarios: [{ title: "", steps: [] }] }));
    t.hidden = true;
    return;
  }
  const form = t.closest(".editform");
  if (form) {
    if (t.classList.contains("addsc")) form.querySelector(".scenarios").insertAdjacentHTML("beforeend", `<div class="scform"><div class="row"><input class="sct" placeholder="Scenario title"><button type="button" class="mini rm">Remove scenario</button></div><textarea class="scs" rows="4" spellcheck="false" placeholder="GIVEN ...&#10;WHEN ...&#10;THEN ..."></textarea></div>`);
    else if (t.classList.contains("rm")) t.closest(".scform").remove();
    else if (t.classList.contains("savereq")) saveReq(form);
    else if (t.classList.contains("cancelreq")) cancelEdit();
  }
});

document.addEventListener("input", (e) => {
  if (e.target.id === "rqq") { rq.q = e.target.value; rq.exact = false; renderReqTable(); }
});
document.addEventListener("change", (e) => {
  if (e.target.dataset && e.target.dataset.task !== undefined) { toggleTask(e.target); return; }
  if (e.target.id === "fsel") { setFocus(e.target.value); return; }
  if (e.target.id === "rqcap") { rq.cap = e.target.value; renderReqTable(); }
  if (e.target.id === "rqnotest") { rq.notest = e.target.checked; renderReqTable(); }
  if (e.target.dataset && e.target.dataset.scope) { rq.scope[e.target.dataset.scope] = e.target.checked; renderReqTable(); renderTree(); }
});

// ---------- handy extras ----------

// text of a requirement, cached, for "mentioned in" and the palette
function reqText(r) { return r._t || (r._t = r.title + "\n" + r.body + "\n" + r.scenarios.map((s) => s.title + " " + s.steps.join(" ")).join("\n")); }

function mentionedIn(r) {
  if (!r.ids.length) return "";
  const res = r.ids.map((id) => new RegExp("(?<![\\w-])" + id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?!\\d)", "i"));
  const hits = idx.reqs.filter((o) => o.scope !== "archive" && !(o.path === r.path && o.index === r.index) && res.some((re) => re.test(reqText(o))));
  if (!hits.length) return "";
  const shown = hits.slice(0, 8);
  return `<div class="refby">Mentioned in ${shown.map((o) => `<a data-go="${esc(fileUrl(o.path, o.index))}" title="${esc(o.ids.join(" ") + " " + o.name)}">${esc((o.ids.length ? o.ids.join(" ") + " · " : "") + trunc(o.name, 30))}</a>`).join("")}${hits.length > 8 ? ` +${hits.length - 8} more` : ""}</div>`;
}

// The requirement list beside a spec marks the requirement being read: the last one whose top has passed a line near
// the top of the page. The last ones on a page can never reach that line, so at the very bottom the last one counts,
// and a requirement picked in the list stays marked until the user scrolls by hand.
const spy = { pinned: -1 };
function spyInit() {
  const main = $("main");
  spy.pinned = -1;
  const update = () => {
    const els = [...document.querySelectorAll("#reqlist .req")];
    const atBottom = main.scrollHeight - main.scrollTop - main.clientHeight < 2 && main.scrollTop > 0;
    const cur = spy.pinned >= 0 ? spy.pinned : L.spyCurrent(els.map((el) => el.getBoundingClientRect().top), main.getBoundingClientRect().top + 90, atBottom);
    document.querySelectorAll(".toc a").forEach((a, i) => a.classList.toggle("cur", i === cur));
  };
  const unpin = () => { if (spy.pinned >= 0) { spy.pinned = -1; requestAnimationFrame(update); } };
  main.onscroll = () => requestAnimationFrame(update);
  main.onwheel = main.ontouchmove = main.onpointerdown = unpin;
  spy.unpin = unpin;
  spy.update = update;
  update();
}
function spyPin(i) { spy.pinned = i; if (spy.update) spy.update(); }
window.addEventListener("keydown", () => { if (spy.unpin) spy.unpin(); }, true);   // keys scroll too (j, k, Page Down)

async function toggleTask(box) {
  const path = box.closest("ul").dataset.path, n = +box.dataset.task;
  const text = L.toggleTaskText(files.get(path).text, n, box.checked);
  const keep = $("main").scrollTop;
  try { await writeFile(path, text); }
  catch (e) { box.checked = !box.checked; $("status").textContent = "Save failed: " + e.message; if (e.stale) render(); return; }
  $("status").textContent = "Saved " + path + srcTag();
  render();
  $("main").scrollTop = keep;
}

// theme
function applyTheme(t) { document.documentElement.dataset.theme = t; localStorage.setItem("sv-theme", t); $("theme").innerHTML = icon(t === "dark" ? "sun" : "moon"); }
applyTheme(document.documentElement.dataset.theme || "light");
$("theme").onclick = () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");

// collapse / expand scenarios
$("fold").onclick = () => {
  const all = [...document.querySelectorAll(".sc")];
  const open = !all.some((d) => d.open);
  all.forEach((d) => { d.open = open; });
  $("fold").textContent = open ? "Collapse scenarios" : "Expand scenarios";
};

// jump palette (Ctrl+K or /)
const pal = { sel: 0, list: [] };
function palItems() {
  const out = [{ l: "Overview", h: "page", u: "/" }, ...(shownSources().length > 1 ? [{ l: "Branches", h: "page", u: "/branches" }] : []), { l: "Dashboard", h: "page", u: "/dashboard" }, { l: "Pipeline", h: "page", u: "/pipeline" }, { l: "Timeline", h: "page", u: "/timeline" }, { l: "Compare changes", h: "page", u: "/compare" }, { l: "Matrix: requirements and specs by change", h: "page", u: "/matrix" }, { l: "Focus: the change I am working on", h: "page", u: "/focus" }, { l: "All requirements", h: "page", u: "/reqs" }];
  for (const c of idx.caps.values()) out.push({ l: c.name, h: "spec", u: fileUrl(c.path) });
  for (const c of idx.changes.values()) out.push({ l: c.name, h: c.archived ? "archived change" : "active change", u: "/c/" + enc(c.name) });
  for (const r of idx.reqs) if (r.scope !== "archive") out.push({ l: `${r.ids.join(" ")} ${r.name}`.trim(), h: r.cap + (r.scope === "flight" ? " · in progress" : ""), u: fileUrl(r.path, r.index), t: reqText(r) });
  for (const p of idx.other) out.push({ l: p, h: "file", u: fileUrl(p) });
  return out;
}
function palRender() {
  const q = $("pq").value.toLowerCase().split(/\s+/).filter(Boolean);
  const items = palItems();
  let res = items.filter((i) => q.every((w) => (i.l + " " + i.h).toLowerCase().includes(w)));
  if (q.length) res = res.concat(items.filter((i) => i.t && !res.includes(i) && q.every((w) => (i.l + " " + i.h + " " + i.t).toLowerCase().includes(w))));
  pal.list = res.slice(0, 30);
  pal.sel = 0;
  $("pl").innerHTML = pal.list.map((i, n) => `<li data-n="${n}" class="${n ? "" : "sel"}">${esc(i.l)}<span>${esc(i.h)}</span></li>`).join("") || `<li class="hint">Nothing matches.</li>`;
}
function palOpen() { if (!idx) return; $("palette").hidden = false; $("pq").value = ""; palRender(); $("pq").focus(); }
function palClose() { $("palette").hidden = true; }
function palGo(n) { const i = pal.list[n]; if (i) { palClose(); go(i.u); } }
function palMove(d) {
  const lis = [...$("pl").querySelectorAll("li[data-n]")];
  if (!lis.length) return;
  pal.sel = (pal.sel + d + lis.length) % lis.length;
  lis.forEach((li, i) => li.classList.toggle("sel", i === pal.sel));
  lis[pal.sel].scrollIntoView({ block: "nearest" });
}
$("pq").addEventListener("input", palRender);
$("searchbtn").onclick = palOpen;
document.addEventListener("keydown", (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); $("palette").hidden ? palOpen() : palClose(); return; }
  if (e.key === "/" && !typing && $("palette").hidden && $("help").hidden) {
    e.preventDefault();
    const f = $("rqq");
    if (f) { f.focus(); f.select(); } else palOpen();
    return;
  }
  if ($("palette").hidden) return;
  if (e.key === "Escape") palClose();
  else if (e.key === "ArrowDown") { e.preventDefault(); palMove(1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); palMove(-1); }
  else if (e.key === "Enter") { e.preventDefault(); palGo(pal.sel); }
});

// ---------- keyboard shortcuts (the full list is behind "?") ----------

const kb = { cur: -1, row: -1, g: 0 };

// leave an edit form without losing the selected requirement or the scroll position
function cancelEdit() {
  const keep = kb.cur, main = $("main"), top = main.scrollTop;
  render();
  kb.cur = keep;
  const el = reqEls()[keep];
  if (el) el.classList.add("kbsel");
  main.style.scrollBehavior = "auto";
  main.scrollTop = top;
  main.style.scrollBehavior = "";
}
const reqEls = () => [...document.querySelectorAll("#reqlist > .req, #reqlist > .editform")];

function moveReq(d) {
  const els = reqEls();
  if (!els.length) return;
  if (kb.cur < 0) {
    const spyAt = Math.max(0, [...document.querySelectorAll(".toc a")].findIndex((a) => a.classList.contains("cur")));
    const belowTop = els[spyAt].getBoundingClientRect().top > $("main").getBoundingClientRect().top + 120;
    kb.cur = d > 0 && belowTop ? spyAt : spyAt + d;
  } else kb.cur += d;
  kb.cur = Math.min(Math.max(kb.cur, 0), els.length - 1);
  els.forEach((el) => el.classList.remove("kbsel"));
  els[kb.cur].classList.add("kbsel");
  els[kb.cur].scrollIntoView({ block: "start" });
  spyPin(kb.cur);   // the last ones cannot scroll to the top, so the mark follows the choice, not the page
}

function moveRow(d) {
  const rows = [...document.querySelectorAll("#rqbody tr[data-go]")];
  if (!rows.length) return;
  kb.row = Math.min(Math.max(kb.row + (kb.row < 0 && d > 0 ? 1 : d), 0), rows.length - 1);
  rows.forEach((r) => r.classList.remove("sel"));
  rows[kb.row].classList.add("sel");
  rows[kb.row].scrollIntoView({ block: "nearest" });
}

// the sidebar is a slide-in menu on narrow screens
function navToggle(on) {
  const open = on === undefined ? !document.body.classList.contains("navopen") : on;
  document.body.classList.toggle("navopen", open);
  menuState();
}
// on wide screens the same button narrows the sidebar to a rail of icons and counts, and back, remembered between visits;
// [ does it from the keyboard. In the rail a section's icon opens the full menu at that section
const NAV_RAIL_KEY = "sv-navrail";
function navRail(on) {
  const r = on === undefined ? !document.body.classList.contains("navrail") : on;
  document.body.classList.toggle("navrail", r);
  try { r ? localStorage.setItem(NAV_RAIL_KEY, "1") : localStorage.removeItem(NAV_RAIL_KEY); } catch {}
  menuState();
}
function menuState() {
  const b = $("menu"), cl = document.body.classList;
  const m = L.menuButton({ narrow: narrow.matches, rail: cl.contains("navrail"), open: cl.contains("navopen") });
  b.title = m.title; b.setAttribute("aria-label", m.label); b.setAttribute("aria-expanded", String(m.expanded));
}
function menuPress() { L.menuButton({ narrow: narrow.matches }).action === "slide" ? navToggle() : navRail(); }
try { if (L.railSaved(localStorage.getItem(NAV_RAIL_KEY))) document.body.classList.add("navrail"); } catch {}
narrow.addEventListener("change", menuState);
menuState();
$("tree").addEventListener("click", (e) => {
  const sm = e.target.closest && e.target.closest("details.nsec > summary");
  if (!sm || narrow.matches || !document.body.classList.contains("navrail")) return;
  e.preventDefault(); sm.parentElement.open = true; navRail(false);
});
$("menu").onclick = menuPress;
$("scrim").onclick = () => navToggle(false);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("navopen")) navToggle(false); });

// settings dialog
const setToggle = (on) => {
  const box = $("settings"); box.hidden = on === undefined ? !box.hidden : !on;
  if (!box.hidden) {
    $("set-ids").value = settings.ids.join("\n"); $("set-later").value = settings.later;
    $("set-warn").checked = settings.warnMain; $("set-untraced").checked = settings.untraced; $("set-stale").value = settings.staleDays; $("set-code").value = settings.codeSearch || ""; $("set-adr").value = settings.adrDir || ""; $("set-err").textContent = "";
    $("set-scantests").value = (settings.scanTests || []).join("\n"); $("set-scanskip").value = (settings.scanSkip || []).join("\n"); showTestRule();
    renderIdSuggestions();
    renderSettingsSources();
    checkRule();
    setTab("ids");
    $("set-ids").focus();
  }
};
function renderSettingsSources() {
  $("settab-sources").hidden = sources.length < 2;   // hidden sources are listed here so they can be shown again
  if (sources.length < 2) return;
  const base = baseKey(), ov = srcOverrides();
  $("set-srclist").innerHTML = sources.map((x) => `<div class="srcrow"><input class="srclabel" data-key="${esc(x.key)}" value="${esc(x.label)}" aria-label="Label of ${esc(x.folder)}" spellcheck="false">
    <label class="chk"><input type="radio" name="srcbase" value="${esc(x.key)}" ${x.key === base ? "checked" : ""}> base</label>
    <label class="chk"><input type="checkbox" class="srchide" data-key="${esc(x.key)}" ${S.isHidden(x.key, ov) ? "checked" : ""}> hide</label>
    <span class="meta">${esc(x.key === "." ? x.folder : x.key)}${x.branch ? " · branch " + esc(x.branch) : x.detached ? " · detached at " + esc(x.detached) : " · no git info"}</span></div>`).join("");
}
function sourcesError() {
  if (sources.length < 2) return "";
  const shown = [...document.querySelectorAll("#set-srclist .srchide")].filter((c) => !c.checked).length;
  return shown ? "" : "Keep at least one source visible.";
}
function saveSettingsSources() {
  if (sources.length < 2) return;
  const ov = {};
  document.querySelectorAll("#set-srclist .srcrow").forEach((row) => {
    const i = row.querySelector(".srclabel"), h = row.querySelector(".srchide");
    const x = sources.find((y) => y.key === i.dataset.key), v = i.value.trim();
    if (!x) return;
    const o = {};
    if (v && v !== S.labelOf({ ...x }, {})) o.label = v;
    if (h.checked) o.hidden = true;
    if (o.label || o.hidden) ov[x.key] = o;
  });
  localStorage.setItem(SRC_LABELS_KEY, JSON.stringify(ov));
  const picked = document.querySelector('#set-srclist input[name="srcbase"]:checked');
  if (picked) localStorage.setItem(SRC_BASE_KEY, picked.value);
  relabel();
  if (!shownSources().some((x) => x.key === activeKey)) activeKey = baseKey();   // the source on screen was just hidden
  files = activeSrc().files;
  renderSourceSwitch();
}
// ID styles some teams use besides REQ-12 (not part of OpenSpec): an Add button each, which puts the pattern in the list above
function renderIdSuggestions() {
  const have = () => $("set-ids").value.split(/\r?\n/).map((s) => s.trim());
  $("set-idsugg").innerHTML = P.SUGGESTED_IDS.map((x, i) => have().includes(x.src) ? "" :
    `<button type="button" class="mini" data-idsugg="${i}" title="Add the pattern for ${esc(x.what)}">+ <code>${esc(x.example)}</code> ${esc(x.what)}</button>`).join("");
  renderAdrNote();
}
// AD-HINT under the ADR folder, as the form stands: a folder set with no ID pattern that reads ADR numbers does nothing,
// so say so, and what the openspec folder cites
function renderAdrNote() {
  const ids = $("set-ids").value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const dir = L.adrDirCheck($("set-adr").value).dir;
  const note = $("set-adrnote");
  note.hidden = !dir || L.adrOn(ids, dir);
  if (note.hidden) return;
  const h = L.adrHint(ids, dir, adrCitedHere());
  note.textContent = (h ? h.text : "ADR records are off: no ID pattern reads ADR numbers.") + " Press + ADR 0021 above to turn them on.";
}
$("set-adr").addEventListener("input", renderAdrNote);
$("set-idsugg").onclick = (e) => {
  const b = e.target.closest("[data-idsugg]"); if (!b) return;
  const t = $("set-ids"), v = t.value.replace(/\s+$/, "");
  t.value = (v ? v + "\n" : "") + P.SUGGESTED_IDS[Number(b.dataset.idsugg)].src;
  renderIdSuggestions();
};
$("set-ids").addEventListener("input", renderIdSuggestions);
// SC-23 the rule as it stands with the lines in the form, so the reader sees what an addition does before saving
function showTestRule() {
  const r = SC.scanRules($("set-scantests").value, $("set-scanskip").value);
  $("set-testrule").textContent = SC.testRule(r);
}
$("set-scantests").addEventListener("input", showTestRule);
// one tab of the dialog at a time
function setTab(name) {
  document.querySelectorAll("#settabs [data-settab]").forEach((b) => { const on = b.dataset.settab === name; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
  document.querySelectorAll("#settings [data-settab-panel]").forEach((p) => { p.hidden = p.dataset.settabPanel !== name; });
}
$("settabs").onclick = (e) => { const b = e.target.closest("[data-settab]"); if (b) setTab(b.dataset.settab); };
$("setbtn").onclick = () => setToggle();
$("set-cancel").onclick = () => setToggle(false);
$("settings").addEventListener("click", (e) => { if (e.target.id === "settings") setToggle(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("settings").hidden) setToggle(false); });
// RL-07 the two agent instructions, each with a Copy button
$("set-idrule").textContent = L.ID_RULE;
$("set-rule").textContent = L.AGENT_RULE;
function copyButton(id, text) {
  $(id).onclick = () => {
    const done = (ok) => { $(id).textContent = ok ? "Copied" : "Select and copy"; setTimeout(() => { $(id).textContent = "Copy"; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
    else done(false);
  };
}
copyButton("set-copyidrule", L.ID_RULE);
copyButton("set-copyrule", L.AGENT_RULE);
// RL-08 read-only: where each instruction already is, for the source on screen. Nothing is written.
let ruleCheckRun = 0;
async function checkRule() {
  const x = activeSrc(), run = ++ruleCheckRun, boxes = [$("set-idcheck"), $("set-rulecheck")];
  if (!x) { boxes.forEach((b) => { b.hidden = true; }); return; }
  const read = async (dir, name) => { try { return await readAt(dir, name); } catch { return ""; } };   // a missing file holds nothing
  const cfg = await read(x.dir, "config.yaml");
  const repo = x.parent ? { "AGENTS.md": await read(x.parent, "AGENTS.md"), "CLAUDE.md": await read(x.parent, "CLAUDE.md") } : null;
  if (run !== ruleCheckRun) return;   // the dialog was opened again meanwhile
  const group = (names, texts, rule) => texts ? { names, found: names.filter((n) => L.ruleFoundIn(texts[n], rule)) } : { names, outside: true };
  const show = (box, groups) => {
    box.innerHTML = L.ruleChecks(groups).map((c) => {
      const n = c.state === "found" ? "done" : c.state === "missing" ? "warn" : "help";
      return `<span class="rulecheck ${c.state}">${icon(n, "ic-" + n)}<span>${esc(c.text)}</span></span>`;
    }).join("");
    box.hidden = false;
  };
  show(boxes[0], [group(["config.yaml"], { "config.yaml": cfg }, L.ID_RULE)]);
  show(boxes[1], [group(["config.yaml"], { "config.yaml": cfg }, L.AGENT_RULE), group(["AGENTS.md", "CLAUDE.md"], repo, L.AGENT_RULE)]);
}
$("set-reset").onclick = () => { const d = settingsDefaults(); $("set-ids").value = d.ids.join("\n"); $("set-later").value = d.later; $("set-warn").checked = d.warnMain; $("set-untraced").checked = d.untraced; $("set-stale").value = d.staleDays; $("set-adr").value = d.adrDir; renderIdSuggestions(); $("set-code").value = d.codeSearch; $("set-scantests").value = ""; $("set-scanskip").value = ""; showTestRule(); };
$("set-save").onclick = () => {
  const ids = $("set-ids").value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const later = $("set-later").value.trim();
  const fail = (tab, msg) => { setTab(tab); $("set-err").textContent = msg; };   // the error, on the tab where it can be fixed
  try { ids.forEach((s) => new RegExp(s)); } catch (e) { return fail("ids", "Not a valid pattern: " + e.message); }
  try { if (later) new RegExp(later); } catch (e) { return fail("changes", "Not a valid pattern: " + e.message); }
  const stale = Math.round(Number($("set-stale").value));
  if (!(stale >= 1 && stale <= 365)) return fail("changes", "Quiet days must be a whole number from 1 to 365.");
  const adrChk = L.adrDirCheck($("set-adr").value);
  if (!adrChk.ok) return fail("ids", adrChk.error);
  const codeSearch = $("set-code").value.trim();
  const codeChk = L.codeLinkCheck(codeSearch);   // RL-02
  if (!codeChk.ok) return fail("code", codeChk.error);
  const rules = SC.scanRules($("set-scantests").value, $("set-scanskip").value);   // SC-23
  if (rules.errors.length) return fail("code", rules.errors[0]);
  const srcErr = sourcesError();
  if (srcErr) return fail("sources", srcErr);
  if (!discardOk()) return;   // saving Settings redraws the page, which would drop an unsaved edit
  settings = { ids, later, warnMain: $("set-warn").checked, untraced: $("set-untraced").checked, staleDays: stale, codeSearch, adrDir: adrChk.dir,
    scanTests: rules.tests.map((t) => t.src), scanSkip: rules.skip.map((x) => x.src) };
  if (!demo) localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));   // DM-03 the demo's settings last until it is left
  saveSettingsSources();
  applySettings();
  setToggle(false);
  if (idx) { rebuild(); render(); }
  if (sources.length) sourceStatus();
  $("status").textContent = "Settings saved";
};

const helpToggle = (on) => { $("help").hidden = on === undefined ? !$("help").hidden : !on; };
$("helpbtn").onclick = () => helpToggle();
document.addEventListener("click", (e) => { if (e.target.id === "help") helpToggle(false); });

document.addEventListener("keydown", (e) => {
  const t = e.target, tag = t.tagName || "";
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(tag) || t.isContentEditable;
  if (typing) {
    const form = t.closest && t.closest(".editform");
    if (form && e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); saveReq(form); }
    else if (form && e.key === "Escape") { e.preventDefault(); cancelEdit(); }
    else if (e.key === "Escape" && t.id === "rqq") t.blur();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (L.isMenuKey(e, { dialog: !$("settings").hidden || !$("help").hidden || !$("palette").hidden })) { e.preventDefault(); menuPress(); return; }
  // the help opens before a folder is, too: on a narrow screen its button is hidden, and it holds the version and any update
  if (!$("help").hidden) { if (e.key === "Escape" || e.key === "?") helpToggle(false); return; }
  if (e.key === "?" && $("settings").hidden && $("palette").hidden) { helpToggle(true); return; }
  if (!idx) return;
  if (!$("settings").hidden) return;
  if (!$("palette").hidden) return;

  if (kb.g && Date.now() - kb.g < 1200) {           // second key of "g <key>"
    kb.g = 0;
    const to = { o: "/", d: "/dashboard", p: "/pipeline", t: "/timeline", c: "/compare", m: "/matrix", b: "/branches", f: "/focus", r: "/reqs" }[e.key];
    if (to) { e.preventDefault(); go(to); }
    return;
  }
  if (e.key === "g") { kb.g = Date.now(); return; }

  const onSpec = !!$("reqlist"), onReqs = !!$("rqbody");
  const k = e.key;
  if (onSpec) {
    const cur = reqEls()[kb.cur];
    if (k === "j") { e.preventDefault(); moveReq(1); }
    else if (k === "k") { e.preventDefault(); moveReq(-1); }
    else if (k === "z") $("fold").click();
    else if (k === "v") $("cols").click();
    else if (cur && k === "e") {
      e.preventDefault();
      const b = cur.querySelector("[data-edit]"); if (b) { b.click(); const f = reqEls()[kb.cur]; f && f.querySelector(".rb").focus(); }
    }
    else if (cur && k === "o") cur.querySelectorAll(".sc").forEach((d) => { d.open = !d.open; });
    else if (k === "p") { const p = $("content").dataset.path; if (p) printSheet(p, cur ? cur.dataset.i : null); }
    else if (cur && k === "y") { const b = cur.querySelector("[data-copy]"); if (b) b.click(); }
  } else if (onReqs) {
    if (k === "j") { e.preventDefault(); moveRow(1); }
    else if (k === "k") { e.preventDefault(); moveRow(-1); }
    else if (k === "Enter") { const r = document.querySelector("#rqbody tr.sel"); if (r) go(r.dataset.go); }
    else if (k === "f") { e.preventDefault(); $("rqq").focus(); $("rqq").select(); }
    else if (k === "c") { const s = $("rqcap"); s.selectedIndex = (s.selectedIndex + 1) % s.options.length; rq.cap = s.value; renderReqTable(); }
    else if (k === "x") { rq.q = ""; rq.exact = false; rq.cap = ""; rq.scope = { current: true, flight: true, archive: false }; viewReqs(); $("rqq").blur(); }
    else if (k === "1" || k === "2" || k === "3") { const b = document.querySelector(`[data-scope="${["current", "flight", "archive"][+k - 1]}"]`); if (b) b.click(); }
  }
});

// chart tooltips: one floating readout for every [data-tv] mark, on hover and on keyboard focus
const tip = document.createElement("div");
tip.id = "tip"; tip.hidden = true;
document.body.appendChild(tip);
function showTip(el, x, y) {
  tip.replaceChildren();
  const v = document.createElement("strong"); v.textContent = el.dataset.tv;
  const l = document.createElement("span"); l.textContent = el.dataset.tl;
  tip.append(v, l);
  tip.hidden = false;
  tip.style.left = Math.min(x + 12, innerWidth - tip.offsetWidth - 8) + "px";
  tip.style.top = Math.max(8, y - tip.offsetHeight - 10) + "px";
}
document.addEventListener("pointermove", (e) => { const m = e.target.closest && e.target.closest("[data-tv]"); if (m) showTip(m, e.clientX, e.clientY); else tip.hidden = true; });
document.addEventListener("focusin", (e) => { const m = e.target.closest("[data-tv]"); if (m) { const b = m.getBoundingClientRect(); showTip(m, b.left + b.width / 2, b.top); } });
document.addEventListener("focusout", () => { tip.hidden = true; });

$("cols").onclick = () => setCols(!$("content").classList.contains("showcols"));
$("print").onclick = () => { const p = $("content").dataset.path; if (p && $("reqlist")) printSheet(p); };
$("open").onclick = pickFolder;
$("reload").onclick = () => { if (rootDir && discardOk()) loadDir(rootDir); };
$("raw").onclick = () => { if (currentPath()) setRaw(true); };
$("cancel").onclick = () => setRaw(false);
$("save").onclick = saveRaw;
window.addEventListener("hashchange", render);
window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "s" && !$("editor").hidden) { e.preventDefault(); saveRaw(); }
});

// The version, and whether this copy is a release: a hosted copy built between releases must not pass for one
const ver = L.versionInfo(typeof APP_VERSION === "string" ? APP_VERSION : "", typeof APP_BUILD === "object" ? APP_BUILD : null);
$("appver").textContent = ver.label;
$("appkind").hidden = ver.kind !== "preview";   // the label of a local copy already says "local files"
$("appkind").textContent = "not a release";
$("appdetail").textContent = ver.detail;
$("startver").textContent = `OpenSpec Explorer ${ver.label}` + (ver.kind === "preview" ? ", not a release" : "");
$("startver").title = ver.detail;
const linksHtml = (list) => list.map((l) => `<a data-link="${l.id}" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`).join(" · ");
$("applinks").innerHTML = linksHtml(L.projectLinks(typeof APP_VERSION === "string" ? APP_VERSION : "", typeof APP_BUILD === "object" ? APP_BUILD : null));
$("copyright").innerHTML = `© ${esc(L.COPYRIGHT.year)}<span class="holder"> ${esc(L.COPYRIGHT.holder)}</span>`;   // SF-02
$("copyright").title = `© ${L.COPYRIGHT.year} ${L.COPYRIGHT.holder}`;   // in full, when the line has cut it short
$("startlinks").innerHTML = linksHtml(L.startLinks(typeof APP_VERSION === "string" ? APP_VERSION : "", typeof APP_BUILD === "object" ? APP_BUILD : null));   // SF-01
if ($("visits")) $("visits").title = $("visits").textContent;   // the hosted copy's notice, cut short in the footer
// A new version on the server: say so, and let the user reload when it suits them, so an open folder and unsaved edits
// are never lost to an update. Checked every half hour while the tab is shown, and when it is shown again after ten
// minutes or more. A copy run from local files is never checked. Offline, the check fails quietly.
const BUILD = typeof APP_BUILD === "object" ? APP_BUILD : null;
const UPDATE_EVERY = 30 * 60 * 1000, UPDATE_AFTER_AWAY = 10 * 60 * 1000;
let updateCheckedAt = Date.now(), updateDismissed = "", updateFound = null, updateCheck = "";
// the bar, the New version button at the top and the help dialog's lines, from one view (L.updateView)
function showUpdate() {
  const v = L.updateView({ found: updateFound, dismissed: updateDismissed, check: updateCheck });
  if (updateFound) { $("updatever").textContent = L.buildLabel(updateFound); $("updatebar").dataset.commit = updateFound.commit; }
  $("updatebar").hidden = !v.bar;
  $("updatechip").hidden = !v.chip;
  $("appupdate").hidden = !v.line;
  $("appupdatever").textContent = v.line;
  $("appcheckrow").hidden = !(BUILD && BUILD.commit) || !!v.line;   // a copy from local files has nothing to compare
  $("appcheckmsg").textContent = v.msg;
}
// "found", "same" or "failed"; offline, the timed checks fail quietly
async function checkForUpdate() {
  updateCheckedAt = Date.now();
  let text;
  try {
    const res = await fetch("js/build.js?fresh=1", { cache: "no-store" });   // ?fresh: never answered from the offline copy (sw.js)
    if (!res.ok) return "failed";
    text = await res.text();
  } catch { return "failed"; }
  const next = L.newerBuild(BUILD, text);
  if (next) updateFound = next;   // a later one replaces one put off with Later, and offers the bar again
  showUpdate();
  return next ? "found" : "same";
}
if (BUILD && BUILD.commit) {
  setInterval(() => { if (document.visibilityState === "visible") checkForUpdate(); }, UPDATE_EVERY);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - updateCheckedAt >= UPDATE_AFTER_AWAY) checkForUpdate();
  });
}
$("updatereload").onclick = $("appupdatereload").onclick = () => location.reload();   // unsaved edits still ask first (beforeunload)
$("updatelater").onclick = () => { updateDismissed = $("updatebar").dataset.commit; showUpdate(); };
$("updatechip").onclick = () => { updateDismissed = ""; showUpdate(); };   // the bar again, with Reload and Later
$("appcheck").onclick = async () => {
  updateCheck = "checking"; showUpdate();
  const r = await checkForUpdate();
  updateCheck = r === "found" ? "" : r; showUpdate();
};
showUpdate();

// ---------- the demo (hosted copy only) ----------
// DM-01 tools/add-demo.mjs adds the meta tag and demo.json to the hosted copy; the npm package and local runs have neither.
// DM-02 the demo is a made-up project opened from memory: nothing on the computer is read or written.
// DM-03 its edits and settings last until the page is reloaded or the demo is left; a reload starts it again.
const DEMO_URL = (document.querySelector('meta[name="openspec-demo"]') || { content: "" }).content || "";
const DEMO_KEY = "sv-demo";
let demo = false;
async function openDemo() {
  if (!discardOk()) return;
  let data;
  await busy(true, "Opening the demo ...");
  try {
    const res = await fetch(DEMO_URL, { cache: "no-cache" });
    if (!res.ok) throw new Error(`the server answered ${res.status}`);
    data = await res.json();
  } catch (e) {
    busy(false);
    sessionStorage.removeItem(DEMO_KEY);
    $("status").textContent = `The demo could not be opened: ${e.message}`;
    return;
  }
  demo = true;
  sessionStorage.setItem(DEMO_KEY, "1");
  settings = { ...settingsDefaults(), ...(data.settings || {}) };
  applySettings();
  scans = new Map();
  document.body.classList.add("demo");
  $("demobar").hidden = false;
  $("apptourrow").hidden = false;
  await loadDir(MemFolder.memFolder(data.files, data.root || "demo"));
  if (!sessionStorage.getItem(TOUR_KEY)) { sessionStorage.setItem(TOUR_KEY, "1"); tourStart(); }   // DM-04 the tour starts once a session
}
function leaveDemo() {
  demo = false;
  sessionStorage.removeItem(DEMO_KEY);
  settings = savedSettings();
  applySettings();
  scans = new Map();
  document.body.classList.remove("demo");
  $("demobar").hidden = true;
  $("apptourrow").hidden = true;
  tourEnd();
}
$("demo").onclick = openDemo;
$("demoleave").onclick = () => { if (!discardOk()) return; leaveDemo(); location.hash = ""; location.reload(); };
$("demotour").onclick = () => tourStart();
$("apptour").onclick = () => { helpToggle(false); tourStart(); };

// ---------- the tour of the demo ----------
// DM-04 one step for each view: it opens the page and points at the page's entry in the menu
const TOUR_KEY = "sv-demo-tour";
const tour = { n: -1, back: null };
function tourStart() { tour.back = document.activeElement; tourShow(0); }
function tourEnd() {
  if (tour.n < 0) return;
  tour.n = -1;
  $("tour").hidden = true;
  document.querySelectorAll(".tourmark").forEach((el) => el.classList.remove("tourmark"));
  if (tour.back && tour.back.isConnected) tour.back.focus();
}
function tourShow(n) {
  const steps = SpecTour.STEPS;
  if (n < 0 || n >= steps.length) return tourEnd();
  const st = steps[n];
  tour.n = n;
  if (location.hash.slice(1) !== st.go) go(st.go);
  $("tour-n").textContent = `${n + 1} of ${steps.length}`;
  $("tour-title").textContent = st.title;
  $("tour-text").textContent = st.text;
  $("tour-back").hidden = n === 0;
  $("tour-next").textContent = n === steps.length - 1 ? "Done" : "Next";
  $("tour-end").hidden = n === steps.length - 1;   // Done ends it
  $("tour").hidden = false;
  requestAnimationFrame(tourPlace);
  $("tour-next").focus();
}
function tourPlace() {
  if (tour.n < 0) return;
  const st = SpecTour.STEPS[tour.n], box = $("tour");
  document.querySelectorAll(".tourmark").forEach((el) => el.classList.remove("tourmark"));
  const mark = st.mark ? document.querySelector(st.mark) : null;
  const shown = mark && mark.offsetParent && !(narrow.matches && mark.closest("#tree")) ? mark : null;   // the slide-in menu is closed on a narrow screen
  if (shown) { shown.classList.add("tourmark"); if (shown.closest("#tree")) shown.scrollIntoView({ block: "nearest" }); }
  const r = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, top: b.top, width: b.width, height: b.height }; };
  box.classList.remove("sheet", "arrow", "arrowup");   // measured as a box: still a sheet from a narrow window, it would be the whole width
  const at = SpecTour.place(shown ? r(shown) : null, r(box), { width: innerWidth, height: innerHeight, top: document.querySelector("header").getBoundingClientRect().bottom }, narrow.matches);
  box.classList.toggle("sheet", !!at.sheet);
  box.classList.toggle("arrow", at.arrow === "left");
  box.classList.toggle("arrowup", at.arrow === "up");
  box.style.left = at.sheet ? "" : at.left + "px";
  box.style.top = at.sheet ? "" : at.top + "px";
}
$("tour-next").onclick = () => tourShow(tour.n + 1);
$("tour-back").onclick = () => tourShow(tour.n - 1);
$("tour-end").onclick = () => tourEnd();
window.addEventListener("resize", () => requestAnimationFrame(tourPlace));
window.addEventListener("hashchange", () => requestAnimationFrame(tourPlace));
// while the tour is open its keys come first: Esc ends it, the arrows move, and the viewer's own shortcuts wait
document.addEventListener("keydown", (e) => {
  if (tour.n < 0) return;
  const inBox = $("tour").contains(e.target);
  if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); tourEnd(); }
  else if (e.key === "ArrowRight" && (inBox || e.target === document.body)) { e.preventDefault(); e.stopImmediatePropagation(); tourShow(tour.n + 1); }
  else if (e.key === "ArrowLeft" && (inBox || e.target === document.body)) { e.preventDefault(); e.stopImmediatePropagation(); if (tour.n > 0) tourShow(tour.n - 1); }
  else if ((inBox || e.target === document.body) && e.key.length === 1 && e.key !== "?" && !e.ctrlKey && !e.metaKey && !e.altKey) e.stopImmediatePropagation();   // g d would open another page under the tour
}, true);

// Offline copy and "Install app" (sw.js). Network first, so a reload always shows the newest files when online.
if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("sw.js").catch(() => { /* the viewer works without it */ });
}

(async function init() {
  if (DEMO_URL) $("demostart").hidden = false;
  if (DEMO_URL && sessionStorage.getItem(DEMO_KEY)) { openDemo(); return; }
  if (!window.showDirectoryPicker) { $("status").textContent = "This browser has no folder access. Use Chrome or Edge." + (DEMO_URL ? " You can still try the demo." : ""); return; }
  const last = await idb.get();
  if (!last) return;
  // Same folder as last time: load it at once if the browser still allows it (the page stays on its current route).
  let perm = "prompt";
  try { perm = await last.queryPermission({ mode: "readwrite" }); } catch { /* ask below */ }
  if (perm === "granted") { await loadDir(last); return; }
  const reopen = async () => {
    try {
      if ((await last.requestPermission({ mode: "readwrite" })) === "granted") return loadDir(last);
      $("status").textContent = "Permission not granted.";
    } catch (e) { $("status").textContent = `Could not reopen: ${e.name}: ${e.message}`; }
  };
  $("reopen").innerHTML = icon("folder") + `<span class="lbl">Reopen ${esc(last.name)}</span>`;
  $("reopen").hidden = false;
  $("reopen").onclick = reopen;
  $("tree").innerHTML = `<p class="hint">Last folder: <b>${esc(last.name)}</b>. The browser asks again after a reload.</p><p class="hint"><button class="primary" id="reopen2">Reopen ${esc(last.name)}</button></p>
    <p class="hint">To skip this prompt, choose <b>Allow on every visit</b> when the browser asks.</p>`;
  $("reopen2").onclick = reopen;
})();
