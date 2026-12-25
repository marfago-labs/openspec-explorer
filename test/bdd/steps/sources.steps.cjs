const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// ----- building a workspace of several openspec folders (nothing here is project specific)
Given("a workspace folder named {string}", function (name) { this.rootName = name; this.files = {}; });
Given("a repository folder {string} on branch {string} with the example specs", function (folder, branch) {
  this.addExampleIn(folder);
  this.addFile(`${folder}/.git/HEAD`, `ref: refs/heads/${branch}\n`);
});
Given("the remote's default branch is {string} in {string}", function (branch, folder) {
  this.addFile(`${folder}/.git/refs/remotes/origin/HEAD`, `ref: refs/remotes/origin/${branch}\n`);
});
Given("a worktree folder {string} of {string} on branch {string} with the example specs", function (folder, repo, branch) {
  this.addExampleIn(folder);
  this.addFile(`${folder}/.git`, `gitdir: F:/projects/${this.rootName}/${repo}/.git/worktrees/${folder}\n`);
  this.addFile(`${repo}/.git/worktrees/${folder}/HEAD`, `ref: refs/heads/${branch}\n`);
});
Given("a worktree folder {string} of {string} on a detached commit with the example specs", function (folder, repo) {
  this.addExampleIn(folder);
  this.addFile(`${folder}/.git`, `gitdir: F:/projects/${this.rootName}/${repo}/.git/worktrees/${folder}\n`);
  this.addFile(`${repo}/.git/worktrees/${folder}/HEAD`, "0123456789abcdef0123456789abcdef01234567\n");
});
Given("a worktree folder {string} pointing outside the workspace on branch {string} with the example specs", function (folder, branch) {
  this.addExampleIn(folder);
  this.addFile(`${folder}/.git`, `gitdir: Z:/somewhere/else/.git/worktrees/${folder}\n`);
});
Given("a plain folder {string} with the example specs and no git", function (folder) { this.addExampleIn(folder); });
Given("the folder {string} also has the change {string}", function (folder, change) {
  this.addFile(`${folder}/openspec/changes/${change}/proposal.md`, "## Why\nOnly on this source.\n");
  this.addFile(`${folder}/openspec/changes/${change}/tasks.md`, "## 1. Work\n- [ ] 1.1 one thing\n");
});

// ----- the switcher
const options = (w) => w.page.locator("#srcsel option").evaluateAll((os) => os.map((o) => o.textContent));
Then("the source switcher lists {string}", async function (list) {
  await this.eventually(async () => assert.deepEqual(await options(this), list.split(",").map((s) => s.trim())));
});
Then("the source switcher is not shown", async function () {
  await this.page.waitForTimeout(200);
  assert.ok(await this.page.locator("#srcsel").isHidden());
});
Then("the active source is {string}", async function (label) {
  await this.eventually(async () => assert.equal(await this.page.locator("#srcsel option:checked").evaluate((o) => o.textContent.replace(/ \(base\)$/, "")), label));
});
When("I switch to the source {string}", async function (label) {
  const value = await this.page.locator("#srcsel option").evaluateAll((os, l) => (os.find((o) => o.textContent.replace(/ \(base\)$/, "") === l) || {}).value, label);
  await this.page.selectOption("#srcsel", value);
});

// ----- naming sources and choosing the base in Settings
When("I rename the source {string} to {string}", async function (from, to) {
  await this.page.locator("#set-srclist .srclabel").evaluateAll((els, args) => { const el = els.find((e) => e.value === args[0]); el.value = args[1]; }, [from, to]);
});
When("I make the source {string} the base", async function (label) {
  await this.page.locator("#set-srclist .srcrow").evaluateAll((rows, l) => { const r = rows.find((x) => x.querySelector(".srclabel").value === l); r.querySelector("input[type=radio]").click(); }, label);
});
Then("the settings list the source {string} as {string}", async function (label, meta) {
  await this.eventually(async () => {
    const rows = await this.page.locator("#set-srclist .srcrow").evaluateAll((rs) => rs.map((r) => r.querySelector(".srclabel").value + " | " + r.querySelector(".meta").textContent));
    assert.ok(rows.some((r) => r.startsWith(label + " |") && r.includes(meta)), JSON.stringify(rows));
  });
});
Then("the editing form says it edits the working copy of {string}", async function (label) {
  await this.eventually(async () => assert.ok((await this.page.locator(".editform .warn").first().innerText()).includes(label)));
});
Then("a file in {string} was written", async function (folder) {
  await this.eventually(async () => { const w = await this.writes(); assert.ok(w.length && w.every((x) => x.path.startsWith(folder + "/")), JSON.stringify(w.map((x) => x.path))); });
});

// ----- hiding sources
When("I hide the source {string}", async function (label) {
  await this.page.locator("#set-srclist .srcrow").evaluateAll((rows, l) => { const r = rows.find((x) => x.querySelector(".srclabel").value === l); const c = r.querySelector(".srchide"); if (!c.checked) c.click(); }, label);
});
When("I show the source {string} again", async function (label) {
  await this.page.locator("#set-srclist .srcrow").evaluateAll((rows, l) => { const r = rows.find((x) => x.querySelector(".srclabel").value === l); const c = r.querySelector(".srchide"); if (c.checked) c.click(); }, label);
});
Then("the settings still list the source {string}", async function (label) {
  const rows = await this.page.locator("#set-srclist .srclabel").evaluateAll((els) => els.map((e) => e.value));
  assert.ok(rows.includes(label), JSON.stringify(rows));
});
When("I reload the page and pick the folder again", async function () {
  await this.page.reload();
  await this.page.click("#open");
  await this.page.waitForSelector("#tree .nviews");
});
Then("the status line says {string}", async function (t) {
  await this.eventually(async () => assert.ok((await this.page.locator("#status").innerText()).includes(t), await this.page.locator("#status").innerText()));
});

// ----- hiding: edge cases
Given("the viewer remembers a hidden source {string} that is not in this workspace", async function (key) {
  await this.context.addInitScript((k) => { localStorage.setItem("sv-sources", JSON.stringify({ [k]: { hidden: true } })); }, key);
});
Then("the source {string} is the base", async function (label) {
  await this.eventually(async () => {
    const t = await options(this);
    assert.ok(t.includes(label + " (base)"), JSON.stringify(t));
  });
});

// ----- the Branches page
Given("the folder {string} also has the change {string} because {string}", function (folder, change, why) {
  this.addFile(`${folder}/openspec/changes/${change}/proposal.md`, `## Why\n${why}\n`);
  this.addFile(`${folder}/openspec/changes/${change}/tasks.md`, "## 1. Work\n- [ ] 1.1 one thing\n");
});
Given("the folder {string} rewrites the redirect requirement to say {string}", function (folder, text) {
  const p = `${folder}/openspec/specs/links/spec.md`;
  const f = this.files[p];
  const t = typeof f === "string" ? f : f.text;
  const next = t.replace("Opening a short code SHALL answer with a redirect to the stored address.", text);
  assert.notEqual(next, t, "the example text changed; update this step");
  this.files[p] = { text: next, age: 3 };
});
Then("the branches page lists a possible overlap on {string}", async function (what) {
  await this.eventually(async () => assert.ok((await this.page.locator(".radarcard").allInnerTexts()).some((t) => t.includes(what)), JSON.stringify(await this.page.locator(".radarcard").allInnerTexts())));
});
Then("the branches page lists no overlap", async function () {
  await this.eventually(async () => { assert.equal(await this.page.locator(".radarcard").count(), 0, JSON.stringify(await this.page.locator(".radarcard").allInnerTexts())); assert.ok((await this.page.locator("main, #main").first().innerText()).includes("No overlap found")); });
});
Then("the branches page shows the source {string} with {string} changes only there", async function (label, n) {
  await this.eventually(async () => {
    const rows = await this.page.locator("table.cmptab").first().locator("tbody tr").evaluateAll((rs) => rs.map((r) => [...r.children].map((c) => c.textContent.trim())));
    assert.ok(rows.some((r) => r[0] === label && r[1] === n), JSON.stringify(rows));
  });
});
When("I open the change {string} from the source {string} on the branches page", async function (change, label) {
  await this.page.locator(".radarcard").filter({ hasText: change }).locator(`.srctag:text-is("${label}") + a`).click();
});
Then("the page shows the change title {string}", async function (t) {
  await this.eventually(async () => assert.ok((await this.page.locator("h1").first().innerText()).toLowerCase().includes(t.toLowerCase())));
});
Given("every file in the folder {string} has Windows line endings", function (folder) {
  for (const [p, f] of Object.entries(this.files)) if (p.startsWith(folder + "/") && !p.includes("/.git")) {
    const t = typeof f === "string" ? f : f.text;
    this.files[p] = { text: t.replace(/\r?\n/g, "\r\n"), age: (f && f.age) || 3 };
  }
});

// ----- the Branches page: more
Given("the folder {string} also has the spec {string}", function (folder, name) {
  this.addFile(`${folder}/openspec/specs/${name}/spec.md`, `# ${name} Specification\n\n## Purpose\nAbout ${name}.\n\n## Requirements\n### Requirement: X-1 A thing\nIt SHALL exist.\n\n#### Scenario: Exists\n- **WHEN** looked for\n- **THEN** it is there\n`);
});
Then("the branches summary row for {string} reads {string}", async function (label, counts) {
  await this.eventually(async () => {
    const rows = await this.page.locator("table.brsum tbody tr").evaluateAll((rs) => rs.map((r) => [...r.children].slice(0, 5).map((c) => c.textContent.trim()).join("|")));
    assert.ok(rows.includes(label + "|" + counts), JSON.stringify(rows));
  });
});
When("I follow {string} on the branches page for the source {string}", async function (text, label) {
  await this.page.locator("table.brsum tbody tr").filter({ has: this.page.locator("th", { hasText: new RegExp("^" + label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$") }) }).locator("a", { hasText: text }).click();
});
const picked = (w, id) => w.page.locator(`#${id} option:checked`).evaluate((o) => o.textContent.replace(/ \(base\)$/, ""));
Then("the source pickers show {string} and {string}", async function (a, b) {
  await this.eventually(async () => { assert.equal(await picked(this, "bra"), a); assert.equal(await picked(this, "brb"), b); });
});
When("I swap the sources on the branches page", async function () { await this.page.click("#brswap"); });
When("I choose {string} as source {string}", async function (label, which) {
  const id = which === "A" ? "bra" : "brb";
  const value = await this.page.locator(`#${id} option`).evaluateAll((os, l) => (os.find((o) => o.textContent.replace(/ \(base\)$/, "") === l) || {}).value, label);
  await this.page.selectOption(`#${id}`, value);
});
Then("the source picker {string} does not offer {string}", async function (which, label) {
  const id = which === "A" ? "bra" : "brb";
  const t = await this.page.locator(`#${id} option`).evaluateAll((os) => os.map((o) => o.textContent.replace(/ \(base\)$/, "")));
  assert.ok(!t.includes(label), JSON.stringify(t));
});
When("I press {string} then {string}", async function (a, b) { await this.page.keyboard.press(a); await this.page.keyboard.press(b); });
When("I search the palette for {string}", async function (q) {
  await this.page.keyboard.press("Control+k");
  await this.page.fill("#pq", q);
});
Then("the palette offers {string}", async function (t) {
  await this.eventually(async () => assert.ok((await this.page.locator("#pl li").allInnerTexts()).some((x) => x.includes(t)), JSON.stringify(await this.page.locator("#pl li").allInnerTexts())));
});
Then("the palette offers nothing", async function () {
  await this.eventually(async () => assert.ok((await this.page.locator("#pl li:not(.hint)").count()) === 0));
});

// ----- specs drafted inside a change
Given("the folder {string} also has the change {string} that drafts the spec {string}", function (folder, change, cap) {
  this.addFile(`${folder}/openspec/changes/${change}/proposal.md`, `## Why\nDrafting ${cap}.\n`);
  this.addFile(`${folder}/openspec/changes/${change}/tasks.md`, "## 1. Work\n- [ ] 1.1 one thing\n");
  this.addFile(`${folder}/openspec/changes/${change}/specs/${cap}/spec.md`, `## ADDED Requirements\n### Requirement: D-1 Drafted thing\nIt SHALL be drafted.\n\n#### Scenario: Drafted\n- **WHEN** read\n- **THEN** it is there\n`);
});
Then("the changes table row for {string} lists the drafted spec {string} with {string}", async function (change, cap, counts) {
  await this.eventually(async () => {
    const rows = await this.page.locator("table.brtab tbody tr").evaluateAll((rs) => rs.map((r) => [...r.children].map((c) => c.innerText.replace(/\s+/g, " ").trim())));
    const row = rows.find((r) => r[0] === change);
    assert.ok(row, JSON.stringify(rows));
    assert.ok(row[2].includes(cap) && row[2].includes(counts), JSON.stringify(row));
  });
});
Then("the changes table row for {string} lists no drafted spec", async function (change) {
  await this.eventually(async () => {
    const rows = await this.page.locator("table.brtab tbody tr").evaluateAll((rs) => rs.map((r) => [...r.children].map((c) => c.innerText.replace(/\s+/g, " ").trim())));
    const row = rows.find((r) => r[0] === change);
    assert.ok(row && row[2] === "–", JSON.stringify(rows));
  });
});

// ----- branches git knows that no folder shows
Given("the repository {string} also has the local branch {string}", function (repo, branch) { this.addFile(`${repo}/.git/refs/heads/${branch}`, "0123456789abcdef0123456789abcdef01234567\n"); });
Given("the repository {string} also has the remote branch {string}", function (repo, branch) { this.addFile(`${repo}/.git/refs/remotes/origin/${branch}`, "0123456789abcdef0123456789abcdef01234567\n"); });
Given("the repository {string} lists the branches {string} in its packed refs", function (repo, list) {
  this.addFile(`${repo}/.git/packed-refs`, "# pack-refs with: peeled\n" + list.split(",").map((b) => `0123456789abcdef0123456789abcdef01234567 refs/heads/${b.trim()}`).join("\n") + "\n");
});
Given("the repository {string} has a worktree on the branch {string} that holds no specs", function (repo, branch) { this.addFile(`${repo}/.git/worktrees/${branch.replace(/\W/g, "-")}/HEAD`, `ref: refs/heads/${branch}\n`); });
const groups = (w) => w.page.locator("table.brtab tbody tr").evaluateAll((rs) => rs.filter((r) => /^(Checked out, no openspec folder|Local, not checked out|Remote only)$/.test(r.children[0].textContent.trim()))
  .map((r) => [r.children[0].textContent.trim(), [...r.querySelectorAll("code")].map((c) => c.textContent)]));
Then("the branches page lists the branch {string} under {string}", async function (branch, group) {
  await this.eventually(async () => { const g = await groups(this); assert.ok(g.some(([n, l]) => n === group && l.includes(branch)), JSON.stringify(g)); });
});
Then("the branches page does not list the branch {string}", async function (branch) {
  await this.page.waitForTimeout(200);
  const g = await groups(this);
  assert.ok(!g.some(([, l]) => l.includes(branch)), JSON.stringify(g));
});
Then("the branches page has no list of unshown branches", async function () {
  await this.page.waitForTimeout(200);
  assert.equal((await groups(this)).length, 0);
  assert.equal(await this.page.locator("h2", { hasText: "not shown" }).count(), 0);
});

// ----- how the branches page reads
Then("the branches page panels are {string}", async function (list) {
  await this.eventually(async () => {
    const got = await this.page.locator("#content section.brsec > h2").allInnerTexts();
    assert.deepEqual(got.map((t) => t.trim()), list.split(",").map((s) => s.trim()));
  });
});
Then("the branches summary columns are {string}", async function (list) {
  const got = await this.page.locator("table.brsum thead th").evaluateAll((ths) => ths.map((th) => {
    const small = th.querySelector("small"), name = [...th.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
    return small ? `${name}: ${small.textContent.trim()}` : name;
  }).filter(Boolean));
  assert.deepEqual(got, list.split("|").map((s) => s.trim()));
});
Then("the branches comparison headings are {string}", async function (list) {
  const got = await this.page.locator("#content section.brsec h3").allInnerTexts();
  assert.deepEqual(got.map((t) => t.replace(/\s+/g, " ").trim()), list.split(",").map((s) => s.trim()));
});
