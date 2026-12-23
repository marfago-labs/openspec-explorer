// Writes app/js/build.js with where this copy is built from, so the page can say whether it is a release.
// Run by the hosted-copy and release workflows just before they publish app/; never commit the result.
// Needs the tags: check out with fetch-depth 0.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// `git describe --tags --long --match v*` gives "v0.2.0-3-gabc1234": the last tag, the commits since, the commit.
export function parseDescribe(out) {
  const m = String(out).trim().match(/^(v\d[^\s]*)-(\d+)-g([0-9a-f]{4,40})$/);
  return m ? { tag: m[1], ahead: Number(m[2]), commit: m[3].slice(0, 7) } : null;
}
export function buildLine(build) {
  return `const APP_BUILD = ${JSON.stringify(build)};\n`;
}

function git(args, cwd) { return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  let build;
  try { build = parseDescribe(git(["describe", "--tags", "--long", "--match", "v*"], root)); } catch { build = null; }
  if (!build) build = { tag: null, ahead: null, commit: git(["rev-parse", "--short=7", "HEAD"], root) };   // no tag yet
  build.date = git(["log", "-1", "--format=%cs"], root);
  if (git(["status", "--porcelain", "--untracked-files=no"], root)) build.dirty = true;   // changed files that are not committed
  const file = path.join(root, "app", "js", "build.js");
  const before = fs.readFileSync(file, "utf8");
  const after = before.replace(/^const APP_BUILD = .*;\n?/m, buildLine(build));
  if (after === before && !before.includes(buildLine(build))) { console.error("stamp-build: APP_BUILD line not found in app/js/build.js"); process.exit(1); }
  fs.writeFileSync(file, after);
  console.log(`app/js/build.js: ${JSON.stringify(build)}`);
}
