// Reads an OpenSpec folder, parses every spec and rewrites every requirement and step unchanged.
// Any difference means the editor could damage a file. Usage: node test/roundtrip.cjs [folder]
const fs = require("fs"), path = require("path");
const P = require("../app/js/parse.js");
const root = path.resolve(process.argv[2] || path.join(__dirname, "..", "examples", "openspec"));
const files = new Map();
(function walk(d, pre) {
  for (const n of fs.readdirSync(d, { withFileTypes: true })) {
    const p = pre + n.name;
    if (n.isDirectory()) { if (n.name !== "node_modules" && n.name !== ".git") walk(path.join(d, n.name), p + "/"); }
    else if (/\.(md|ya?ml)$/.test(n.name)) files.set(p, { text: fs.readFileSync(path.join(d, n.name), "utf8") });
  }
})(root, "");
let bad = 0, specs = 0, reqs = 0, steps = 0;
for (const [p, f] of files) {
  if (!/spec\.md$/.test(p)) continue;
  specs++;
  P.parseSpec(f.text).reqs.forEach((r, i) => {
    reqs++;
    if (P.spliceReq(f.text, i, r) !== f.text) { bad++; console.log("REQUIREMENT CHANGED:", p, r.title); }
    for (const s of r.scenarios) for (const st of s.steps) { steps++; if (P.storeStep(P.showStep(st)) !== st) { bad++; console.log("STEP CHANGED:", p, st); } }
  });
}
const idx = P.buildIndex(files);   // must not throw
console.log({ folder: root, files: files.size, specs, requirements: reqs, steps, changes: idx.changes.size, bad });
process.exit(bad ? 1 : 0);
