// What `npm publish` would ship: the app, the command, and nothing else (no tests, examples, specs or backups).
const test = require("node:test");
const assert = require("node:assert/strict");
const { execSync } = require("node:child_process");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");

test("the package holds only app/, bin/ and the standard top-level files", () => {
  const [info] = JSON.parse(execSync("npm pack --dry-run --json --ignore-scripts", { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  const files = info.files.map((f) => f.path.replace(/\\/g, "/"));
  for (const f of files) {
    assert.ok(/^(app|bin)\//.test(f) || /^(package\.json|README\.md|LICEN[CS]E(\.\w+)?|CHANGELOG\.md)$/i.test(f), `unexpected file in package: ${f}`);
    assert.ok(!f.endsWith(".bak"), `backup file in package: ${f}`);
  }
  for (const must of ["bin/openspec-explorer.mjs", "bin/server.mjs", "app/index.html", "app/sw.js", "app/manifest.webmanifest", "app/js/version.js"]) {
    assert.ok(files.includes(must), `missing from package: ${must}`);
  }
});

test("the bin entry points at a file with a node shebang", () => {
  const pkg = require("../../package.json");
  const fs = require("node:fs");
  for (const file of Object.values(pkg.bin)) {
    assert.match(fs.readFileSync(path.join(root, file), "utf8"), /^#!\/usr\/bin\/env node\r?\n/);
  }
});

test("repository, homepage and bugs point at the GitHub repository", () => {
  const pkg = require("../../package.json");
  const repo = "github.com/marfago-labs/openspec-explorer";
  assert.equal(pkg.repository.type, "git");
  assert.equal(pkg.repository.url, `git+https://${repo}.git`);
  assert.equal(pkg.homepage, `https://${repo}#readme`);
  assert.equal(pkg.bugs, `https://${repo}/issues`);
});

test("the hosted copy is published only after the tests pass", () => {
  const fs = require("node:fs");
  const yml = fs.readFileSync(path.join(root, ".github", "workflows", "pages.yml"), "utf8").replace(/\r\n?/g, "\n");
  const job = (name) => (yml.match(new RegExp(`\\n  ${name}:\\n([\\s\\S]*?)(?=\\n  [\\w-]+:\\n|$)`)) || [])[1] || "";
  assert.match(job("test"), /run: npm test/, "pages.yml has a test job that runs npm test");
  assert.match(job("deploy"), /^    needs: test$/m, "deploy waits for the test job");
  assert.match(job("deploy"), /pages: write/, "only the deploy job may write to Pages");
  assert.doesNotMatch(job("test"), /pages: write|id-token: write/, "the test job gets no write permission");
});

test("the release workflow only stages on npm; a maintainer approves the version", () => {
  const fs = require("node:fs");
  const yml = fs.readFileSync(path.join(root, ".github", "workflows", "release.yml"), "utf8").replace(/\r\n?/g, "\n");
  const runs = [...yml.matchAll(/^\s*(?:- )?run: (.+)$/gm)].map((m) => m[1]);
  assert.ok(runs.includes("npm stage publish"), "release.yml stages with `npm stage publish`");
  assert.ok(!/\bnpm publish\b/.test(yml.replace(/^\s*#.*$/gm, "")), "release.yml must not run `npm publish`");
  assert.ok(yml.indexOf("npm stage publish") > yml.indexOf("run: npm test"), "tests run before staging");
  assert.match(yml, /id-token: write/, "trusted publishing needs the OIDC token");
});
