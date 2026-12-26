// Adds the demo to the hosted copy: packs the made-up project in demo/ into app/demo.json and tells
// app/index.html where it is, so the start screen offers "Try the demo".
// Run by the hosted-copy workflow just before it publishes app/; never commit the result.
// The npm package and local runs never get it. Usage: node tools/add-demo.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const META = '<meta name="openspec-demo" content="demo.json">';
const AFTER = /<meta name="theme-color"[^>]*>/;
const CONFIG = "demo-config.json";

// git cannot keep a folder or file named .git, so the demo keeps it as dot-git
const realPath = (p) => p.split("/").map((s) => (s === "dot-git" ? ".git" : s)).join("/");

// every text file under dir: { "a/b.md": "text" }, with / separators and LF line ends
function readTree(dir) {
  const out = {};
  (function walk(d, pre) {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (e.isDirectory()) walk(path.join(d, e.name), pre + e.name + "/");
      else if (pre || e.name !== CONFIG) out[pre + e.name] = fs.readFileSync(path.join(d, e.name), "utf8").replace(/\r\n/g, "\n");
    }
  })(dir, "");
  return out;
}

// the age of a path: the value of the longest prefix of it in the config's "age"
export function ageOf(ages, p) {
  let best = "", hit = false;
  for (const k of Object.keys(ages || {})) if (p.startsWith(k) && (!hit || k.length > best.length)) { best = k; hit = true; }
  return hit ? Number(ages[best]) : 1;
}

// { root, files: { path: { text, age } }, settings }: what the page opens as the demo folder
export function packDemo(dir) {
  const cfg = JSON.parse(fs.readFileSync(path.join(dir, CONFIG), "utf8"));
  const tree = readTree(dir);
  for (const c of cfg.copy || []) {        // a worktree shares most files with the main checkout: copied, its own files win
    for (const [p, text] of Object.entries(tree)) {
      if (!p.startsWith(c.from)) continue;
      const rest = p.slice(c.from.length);
      if ((c.except || []).some((x) => rest.startsWith(x))) continue;
      if (!(c.to + rest in tree)) tree[c.to + rest] = text;
    }
  }
  const files = {};
  for (const p of Object.keys(tree).sort()) files[realPath(p)] = { text: tree[p], age: ageOf(cfg.age, p) };
  return { root: cfg.root, files, settings: cfg.settings || {} };
}

export function addDemo(html) {
  if (html.includes('name="openspec-demo"')) throw new Error("index.html already offers the demo");
  if (!AFTER.test(html)) throw new Error("index.html has no theme-color meta tag");
  return html.replace(AFTER, (m) => `${m}\n${META}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
  const page = path.join(root, "app", "index.html");
  try {
    const demo = packDemo(path.join(root, "demo"));
    fs.writeFileSync(path.join(root, "app", "demo.json"), JSON.stringify(demo));
    fs.writeFileSync(page, addDemo(fs.readFileSync(page, "utf8")));
    console.log(`app/demo.json: ${Object.keys(demo.files).length} files; app/index.html offers the demo`);
  } catch (e) { console.error(`add-demo: ${e.message}`); process.exit(1); }
}
