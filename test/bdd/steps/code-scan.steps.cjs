const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// ----- set-up
Given("the folder {string} has the file {string} saying {string}", function (folder, file, text) {
  this.addFile(`${folder}/${file}`, text.replace(/\\n/g, "\n"));
});
Given("the folder {string} has a file {string} of {int} KB", function (folder, file, kb) {
  this.addFile(`${folder}/${file}`, "x".repeat(kb * 1024));
});
Given("the viewer is given the openspec folder itself", function () {
  // the World holds the example folder at its top level: the picked folder is the openspec folder
  this.files = Object.fromEntries(Object.entries(this.files).filter(([p]) => p.startsWith("app/openspec/")).map(([p, f]) => [p.slice("app/openspec/".length), f]));
  this.rootName = "openspec";
});
Given("the scan may read only {int} files", async function (n) {
  await this.page.addInitScript((v) => { window.__scanLimits = { files: v, bytes: 1e12 }; }, n);
});
Given("the scan may read only {int} MB", async function (n) {
  await this.page.addInitScript((v) => { window.__scanLimits = { files: 1e9, bytes: v * 1048576 }; }, n);
});

// ----- actions
When("I scan the code", async function () {
  await this.page.locator("#scan").click();
  await this.page.locator("#busy").waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
  await this.eventually(async () => assert.equal((await this.page.locator("#scan .lbl").innerText()).trim(), "Scan again"));
});
When("I reload the folder", async function () {
  await this.page.click("#reload");
  await this.page.waitForSelector("#tree .nviews");
  await this.page.locator("#busy").waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
});
const card = (world, id) => world.page.locator("#content section.req", { has: world.page.locator(".ids .id", { hasText: new RegExp("^" + id + "$") }) }).first();
When("I open the mentions of {string}", async function (id) {
  await this.page.evaluate(() => { window.__pwned = 0; });
  await card(this, id).locator("details.mentions > summary").click();
});

// ----- scan bar
Then("the Scan code button says {string}", async function (label) {
  await this.eventually(async () => { assert.equal((await this.page.locator("#scan .lbl").textContent()).trim(), label); assert.equal(await this.page.locator("#scan").getAttribute("aria-disabled"), "false"); });
});
Then("the scan bar says {string}", async function (text) {
  await this.eventually(async () => assert.ok((await this.page.locator(".scanbar").first().innerText()).includes(text), await this.page.locator(".scanbar").first().innerText()));
});
Then("the Scan code button is off", async function () {
  await this.eventually(async () => { assert.ok(await this.page.locator("#scan").isVisible()); assert.equal(await this.page.locator("#scan").getAttribute("aria-disabled"), "true"); });
  assert.equal(await this.page.locator("#content [data-scan]").count(), 0, "no other Scan code on the page");
});

// ----- cards
Then("no requirement card shows code mentions", async function () {
  await this.page.waitForSelector("#content section.req");
  assert.equal(await this.page.locator("#content .mentions").count(), 0);
});
Then("the card of {string} says {string}", async function (id, text) {
  await this.eventually(async () => {
    const m = card(this, id).locator(".mentions").first();
    const t = (await m.evaluate((e) => (e.tagName === "DETAILS" ? e.querySelector("summary").textContent : (e.querySelector("p") || e).textContent))).trim();
    assert.equal(t, text);
  });
});
Then("the mentions of {string} list {string} and {string}", async function (id, a, b) {
  // one entry per line found: "kind path:line", as the file rows and their lines show them
  const rows = await card(this, id).locator(".mentions li.mfile").evaluateAll((els) => els.flatMap((f) =>
    [...f.querySelectorAll(".mlines .mln")].map((n) => `${f.dataset.kind === "docs" ? "doc" : f.dataset.kind} ${f.dataset.path}:${n.textContent}`)));
  assert.deepEqual(rows, [a, b]);
});
Then("the mentions of {string} show the text {string}", async function (id, text) {
  assert.ok((await card(this, id).locator(".mentions li .ml").allTextContents()).some((t) => t.includes(text)), "the line is shown as text");
  assert.equal(await card(this, id).locator(".mentions img").count(), 0);
});

// ----- table
Then("the All requirements table has no Test files column", async function () {
  await this.page.waitForSelector("#rqbody tr");
  assert.equal(await this.page.locator(".reqtab thead th", { hasText: "Test files" }).count(), 0);
});
Then("the All requirements table has a Test files column", async function () {
  await this.eventually(async () => assert.equal(await this.page.locator(".reqtab thead th", { hasText: "Test files" }).count(), 1));
});
Then("the Test files column says {string} for {string} and {string} for {string}", async function (n1, id1, n2, id2) {
  const cell = (id) => this.page.locator("#rqbody tr", { has: this.page.locator(".id", { hasText: new RegExp("^" + id + "$") }) }).first().locator("td.tests");
  assert.equal((await cell(id1).innerText()).trim(), n1);
  assert.equal((await cell(id2).innerText()).trim(), n2);
});

// ----- dashboard
const check = (world, title) => world.page.locator("details.check", { has: world.page.locator("summary b", { hasText: title }) });
Then("the Dashboard has no check {string}", async function (title) {
  await this.page.waitForSelector("details.check");
  assert.equal(await check(this, title).count(), 0);
});
Then("the Dashboard check {string} lists {string}", async function (title, id) {
  await this.eventually(async () => assert.ok((await check(this, title).locator("li").allTextContents()).some((t) => t.startsWith(id + " "))));
});
Then("the Dashboard check {string} does not list {string}", async function (title, id) {
  assert.ok(await check(this, title).count());
  assert.ok(!(await check(this, title).locator("li").allTextContents()).some((t) => t.startsWith(id + " ")));
});

// ----- reads
Then("the scan opened no file named {string} or ending in {string}", async function (name, ext) {
  const reads = await this.page.evaluate(() => window.__reads);
  assert.ok(reads.some((p) => p.endsWith("tests/test_links.py")), "the scan did run");
  assert.deepEqual(reads.filter((p) => p.split("/").pop() === name || p.endsWith(ext)), []);
});
Then("the scan bar names the folder {string}", async function (path) {
  await this.eventually(async () => assert.equal(await this.page.locator(".scanbar code").first().innerText(), path));
});

// ----- details
Given("a repository {string} with tests, code and docs that mention IDs", function (folder) {
  this.addExampleIn(folder);
  this.addFile(`${folder}/.git/HEAD`, "ref: refs/heads/main\n");
  this.addFile(`${folder}/tests/test_links.py`, 'def test_create():\n    """LNK-01: a short link is created"""\n');
  this.addFile(`${folder}/src/links.py`, "# LNK-01 builds the code\n# LNK-02 refuses a bad address\n");
  this.addFile(`${folder}/docs/plan.md`, "LNK-03 is planned for later\n");
});
Given("the picked folder is the repository {string} itself, with tests that mention IDs", function (folder) {
  this.files = {};
  this.addExampleIn("x");
  this.files = Object.fromEntries(Object.entries(this.files).map(([p, f]) => [p.slice(2), f]));   // "x/openspec/..." -> "openspec/..."
  this.addFile(".git/HEAD", "ref: refs/heads/main\n");
  this.addFile("tests/test_links.py", "# LNK-01 a short link is created\n");
  this.rootName = folder;
});
Given("the folder {string} has {int} small code files", function (folder, n) {
  for (let i = 0; i < n; i++) this.addFile(`${folder}/src/gen/f${String(i).padStart(3, "0")}.js`, `// file ${i}\n`);
});
Given("the folder {string} has a binary file {string} that mentions {string}", function (folder, file, id) {
  this.addFile(`${folder}/${file}`, "\u0089PNG\u0000\u0000 " + id + "\n");
});
Given("the folder {string} has a file {string} of {int} KB that mentions {string}", function (folder, file, kb, id) {
  this.addFile(`${folder}/${file}`, id + "\n" + "x".repeat(kb * 1024));
});
When("I scan the code slowly and record the busy messages", async function () {
  await this.page.evaluate(() => {
    window.__readDelay = 2;
    window.__busySeen = [];
    const note = () => { const el = document.getElementById("busy"); if (el && !el.hidden) window.__busySeen.push(el.innerText); };
    new MutationObserver(note).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  await this.page.locator("#scan").click();
  await this.eventually(async () => assert.equal((await this.page.locator("#scan .lbl").innerText()).trim(), "Scan again"), 20000);
  await this.page.evaluate(() => { window.__readDelay = 0; });
});
When("the disk refuses to list folders", async function () { await this.page.evaluate(() => { window.__listFail = "listing refused"; }); });
When("the disk refuses to list the folder {string}", async function (p) {
  await this.page.evaluate((path) => {
    if (!Object.keys(window.__folder).some((k) => k.startsWith(path + "/"))) throw new Error("no folder " + path);
    window.__listFailPaths = [...(window.__listFailPaths || []), path + "/"];
  }, p);
});
When("the disk refuses to read {string}", async function (p) {
  await this.page.evaluate((path) => {
    const f = window.__folder[path]; if (!f) throw new Error("no " + path);
    window.__failPaths = [...(window.__failPaths || []), path];
  }, p);
});
When("I press Scan code", async function () {
  await this.page.locator("#scan").click();
  await this.page.waitForTimeout(300);
});
When("I scan the code again", async function () {
  await this.page.locator("#scan").click();
  await this.page.locator("#busy").waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
  await this.page.waitForTimeout(200);
});
When("the file {string} now says {string}", async function (p, text) {
  await this.page.evaluate(([path, t]) => { window.__folder[path].text = t; }, [p, text]);
});
When("a new file {string} says {string}", async function (p, text) {
  await this.page.evaluate(([path, t]) => { window.__folder[path] = { text: t, age: 0 }; }, [p, text]);
});
Then("no request was made during the scan", async function () {
  assert.deepEqual(this.requests, []);
});
Then("the scan opened neither {string} nor {string}", async function (a, b) {
  const reads = await this.page.evaluate(() => window.__reads);
  assert.ok(reads.includes("app/src/links.py"), "the scan did run");
  assert.ok(!reads.includes(a) && !reads.includes(b), "ignored files must not be opened");
});
Then("the Test files cell of {string} is empty", async function (name) {
  const row = this.page.locator("#rqbody tr", { has: this.page.locator("td", { hasText: new RegExp("^" + name + "$") }) }).first();
  assert.equal((await row.locator("td.tests").innerText()).trim(), "");
});
Then("the status line is {string} followed by the file count", async function (start) {
  await this.eventually(async () => assert.match(await this.page.locator("#status").innerText(), new RegExp("^" + start + "\\d+ files$")));
});
