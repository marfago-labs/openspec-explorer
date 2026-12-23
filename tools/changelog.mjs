// CHANGELOG.md helpers for releases. No dependencies.
//   node tools/changelog.mjs notes <version>   prints that version's section (the GitHub release text);
//                                               fails when there is none or it is empty.
//   node tools/changelog.mjs check             fails unless Unreleased has notes. `npm version` runs it first
//                                               (preversion), so an empty section stops the bump before anything changes.
//   node tools/changelog.mjs release           turns "## Unreleased" into "## <package.json version> - <today>"
//                                               and starts a new, empty Unreleased section. `npm version` runs it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HEAD = /^## (Unreleased|\d+\.\d+\.\d+\S*)(?: - (\d{4}-\d{2}-\d{2}))?[ \t]*$/;

// [{ name, date, start, end }]: each "## " section, by line index; a section runs to the next one.
export function sections(text) {
  const lines = String(text).split(/\r?\n/), out = [];
  lines.forEach((l, i) => {
    const m = l.match(HEAD);
    if (m) { if (out.length) out[out.length - 1].end = i; out.push({ name: m[1], date: m[2] || null, start: i, end: lines.length }); }
  });
  return { lines, list: out };
}

const body = (lines, s) => lines.slice(s.start + 1, s.end).join("\n").trim();

// The body of a version's section, without its heading; null if the version has no section or it is empty.
export function notesFor(text, version) {
  const { lines, list } = sections(text);
  const s = list.find((x) => x.name === version);
  if (!s) return null;
  return body(lines, s) || null;
}

// Why a release cannot be made from this changelog, or null when it can.
export function unreleasedProblem(text) {
  const { lines, list } = sections(text);
  const u = list.find((x) => x.name === "Unreleased");
  if (!u) return "CHANGELOG.md has no \"## Unreleased\" section";
  if (!body(lines, u)) return "the Unreleased section of CHANGELOG.md is empty: write what this release changes first";
  return null;
}

// The changelog with Unreleased renamed to the version, under a fresh empty Unreleased. Throws when it cannot.
export function release(text, version, date) {
  const { lines, list } = sections(text);
  if (list.some((x) => x.name === version)) throw new Error(`CHANGELOG.md already has a section for ${version}`);
  const problem = unreleasedProblem(text);
  if (problem) throw new Error(problem);
  const u = list.find((x) => x.name === "Unreleased");
  const eol = String(text).includes("\r\n") ? "\r\n" : "\n";
  const out = [...lines.slice(0, u.start), "## Unreleased", "", `## ${version} - ${date}`, ...lines.slice(u.start + 1)];
  return out.join(eol);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const file = path.join(root, "CHANGELOG.md");
  const text = fs.readFileSync(file, "utf8");
  const [cmd, arg] = process.argv.slice(2);
  try {
    if (cmd === "notes" && arg) {
      const notes = notesFor(text, arg.replace(/^v/, ""));
      if (!notes) throw new Error(`CHANGELOG.md has no notes for ${arg}: add a "## ${arg.replace(/^v/, "")} - YYYY-MM-DD" section`);
      process.stdout.write(notes + "\n");
    } else if (cmd === "check") {
      const problem = unreleasedProblem(text);
      if (problem) throw new Error(problem);
    } else if (cmd === "release") {
      const { version } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
      const d = new Date(), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      fs.writeFileSync(file, release(text, version, date));
      console.log(`CHANGELOG.md: Unreleased is now ${version} - ${date}`);
    } else {
      throw new Error("usage: node tools/changelog.mjs notes <version> | check | release");
    }
  } catch (e) { console.error(`changelog: ${e.message}`); process.exit(1); }
}
