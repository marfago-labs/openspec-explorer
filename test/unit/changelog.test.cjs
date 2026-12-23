// CHANGELOG.md: the release notes for each version, and the step `npm version` takes on it.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");
const tool = () => import("../../tools/changelog.mjs");
const pkg = require("../../package.json");
const sample = "# Changelog\n\nIntro.\n\n## Unreleased\n\n### Fixed\n\n- A thing.\n\n## 0.2.0 - 2026-12-23\n\nFirst.\n\n## 0.1.0 - 2026-12-01\n\nOld.\n";

test("notesFor: a version's section without its heading, and nothing for a missing or empty one", async () => {
  const { notesFor } = await tool();
  assert.equal(notesFor(sample, "0.2.0"), "First.");
  assert.equal(notesFor(sample, "0.1.0"), "Old.", "the last section runs to the end");
  assert.equal(notesFor(sample, "Unreleased"), "### Fixed\n\n- A thing.");
  assert.equal(notesFor(sample, "0.3.0"), null);
  assert.equal(notesFor("## 0.3.0 - 2026-12-30\n\n## 0.2.0 - 2026-12-23\nx\n", "0.3.0"), null, "an empty section has no notes");
  assert.equal(notesFor(sample.replace(/\n/g, "\r\n"), "0.2.0"), "First.", "CRLF files read the same");
  assert.equal(notesFor(sample, "0.2"), null, "a version is matched whole");
});

test("release: Unreleased becomes the version with today's date, under a new empty Unreleased", async () => {
  const { release, notesFor } = await tool();
  const out = release(sample, "0.3.0", "2026-12-30");
  assert.match(out, /## Unreleased\n\n## 0\.3\.0 - 2026-12-30\n\n### Fixed\n\n- A thing\./);
  assert.equal(notesFor(out, "0.3.0"), "### Fixed\n\n- A thing.");
  assert.equal(notesFor(out, "Unreleased"), null);
  assert.equal(notesFor(out, "0.2.0"), "First.", "older sections are untouched");
  assert.ok(!release(sample.replace(/\n/g, "\r\n"), "0.3.0", "2026-12-30").replace(/\r\n/g, "").includes("\n"), "CRLF stays CRLF");
});

test("unreleasedProblem: none with notes, a reason without them", async () => {
  const { unreleasedProblem } = await tool();
  assert.equal(unreleasedProblem(sample), null);
  assert.match(unreleasedProblem("## Unreleased\n\n## 0.2.0 - 2026-12-23\nx\n"), /empty/);
  assert.match(unreleasedProblem("## 0.2.0 - 2026-12-23\nx\n"), /no "## Unreleased"/);
});

test("release refuses an empty Unreleased, a missing one, and a version that already has notes", async () => {
  const { release } = await tool();
  assert.throws(() => release("## Unreleased\n\n## 0.2.0 - 2026-12-23\nx\n", "0.3.0", "2026-12-30"), /empty/);
  assert.throws(() => release("## 0.2.0 - 2026-12-23\nx\n", "0.3.0", "2026-12-30"), /no "## Unreleased"/);
  assert.throws(() => release(sample, "0.2.0", "2026-12-30"), /already has a section for 0\.2\.0/);
});

test("CHANGELOG.md has notes for the package version, and its versions are newest first", async () => {
  const { notesFor, sections } = await tool();
  const text = fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8");
  assert.ok(notesFor(text, pkg.version), `no notes for ${pkg.version}`);
  const { list } = sections(text);
  assert.equal(list[0].name, "Unreleased", "Unreleased comes first");
  const dated = list.slice(1);
  for (const s of dated) assert.match(s.date || "", /^\d{4}-\d{2}-\d{2}$/, `${s.name} has a date`);
  const key = (v) => v.split(/[.-]/).slice(0, 3).map(Number);
  for (let i = 1; i < dated.length; i++) {
    const [a, b] = [key(dated[i - 1].name), key(dated[i].name)];
    assert.ok(a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2]))), `${dated[i - 1].name} before ${dated[i].name}`);
  }
});

test("the release workflow takes its notes from CHANGELOG.md, before the tests, and npm version updates it", () => {
  const yml = fs.readFileSync(path.join(root, ".github", "workflows", "release.yml"), "utf8").replace(/\r\n?/g, "\n");
  const notes = yml.indexOf("node tools/changelog.mjs notes");
  assert.ok(notes > 0, "release.yml reads the notes");
  assert.ok(notes < yml.indexOf("run: npm test"), "a tag without notes fails before the tests");
  assert.match(yml, /gh release create "\$GITHUB_REF_NAME" --notes-file "\$RUNNER_TEMP\/release-notes\.md"/);
  assert.doesNotMatch(yml, /--generate-notes/);
  assert.match(pkg.scripts.preversion, /tools\/changelog\.mjs check/, "an empty Unreleased stops npm version before it changes a file");
  assert.match(pkg.scripts.version, /tools\/changelog\.mjs release/);
  assert.match(pkg.scripts.version, /git add .*CHANGELOG\.md/);
  assert.ok(pkg.files.includes("CHANGELOG.md"), "the changelog ships in the package");
});
