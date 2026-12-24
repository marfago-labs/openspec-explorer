// Steps for test-visibility.feature: what the code scan found, shown on the card, the side list,
// the requirements table, the Dashboard and the Focus page (SC-15 to SC-20).
const { When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

const exact = (s) => new RegExp("^" + s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$");
const card = (w, id) => w.page.locator("#content section.req", { has: w.page.locator(".ids .id", { hasText: exact(id) }) }).first();
// a table row found by one of its IDs, or by its requirement name when it has none
const row = (w, sel, key) => w.page.locator(sel, { has: w.page.locator(".id, td", { hasText: exact(key) }) }).first();
const COLOR = { green: "ok", amber: "none" };

// ----- SC-15
Then("the scan bar does not say {string}", async function (text) {
  await this.eventually(async () => assert.ok(!(await this.page.locator(".scanbar").first().innerText()).includes(text)));
});
When("the saved scan is damaged", async function () {
  await this.page.evaluate(() => new Promise((res, rej) => {
    const r = indexedDB.open("openspec-explorer", 1);
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const st = r.result.transaction("h", "readwrite").objectStore("h");
      const q = st.getAllKeys();
      q.onsuccess = () => {
        const keys = q.result.filter((k) => String(k).startsWith("scan:"));
        if (!keys.length) return rej(new Error("no saved scan to damage"));
        keys.forEach((k) => st.put({ v: 1, at: "not a time", files: 1, byId: [] }, k));
        st.transaction.oncomplete = () => res();
      };
    };
  }));
});

// ----- SC-16
Then("the test chip of {string} says {string} and is {word}", async function (id, text, color) {
  await this.eventually(async () => {
    const chip = card(this, id).locator("header .tchip");
    assert.equal((await chip.innerText()).trim(), text);
    assert.ok((await chip.getAttribute("class")).split(" ").includes(COLOR[color]), await chip.getAttribute("class"));
  });
});
When("I click the test chip of {string}", async function (id) { await card(this, id).locator("header .tchip").click(); });
Then("the mentions of {string} are {word}", async function (id, state) {
  await this.eventually(async () => assert.equal(await card(this, id).locator("details.mentions").evaluate((d) => d.open), state === "open"));
});
Then("no card has a test chip", async function () {
  await this.page.waitForSelector("#content section.req");
  assert.equal(await this.page.locator("#content .tchip").count(), 0);
});

// ----- SC-17
Then("the side list has no test dots", async function () {
  await this.page.waitForSelector(".toc a");
  assert.equal(await this.page.locator(".toc .tdot").count(), 0);
});
const tocItem = (w, key) => w.page.locator(".toc a", { hasText: key }).first();
Then("the side list item {string} has a green dot", async function (key) {
  await this.eventually(async () => assert.equal(await tocItem(this, key).locator(".tdot.ok").count(), 1));
});
Then("the side list item {string} has an amber dot", async function (key) {
  await this.eventually(async () => assert.equal(await tocItem(this, key).locator(".tdot.none").count(), 1));
});
Then("the side list item {string} has no dot", async function (key) {
  await this.eventually(async () => assert.equal(await tocItem(this, key).locator(".tdot").count(), 0));
});

// ----- SC-18
const countLink = (w, id) => row(w, "#rqbody tr", id).locator("td.tests a.tcount");
Then("the Test files cell of {string} is amber", async function (id) {
  await this.eventually(async () => assert.match(await countLink(this, id).getAttribute("class"), /\bnone\b/));
});
Then("the Test files cell of {string} is not amber", async function (id) {
  await this.eventually(async () => assert.doesNotMatch(await countLink(this, id).getAttribute("class"), /\bnone\b/));
});
When("I click the Test files count of {string}", async function (id) { await countLink(this, id).click(); });
Then("the page shows the file {string}", async function (path) {
  await this.eventually(async () => assert.ok((await this.page.evaluate(() => decodeURIComponent(location.hash))).startsWith("#/f/" + path), await this.page.evaluate(() => location.hash)));
  await this.page.waitForSelector("#content section.req");
});
Then("there is no No test box", async function () {
  await this.page.waitForSelector("#rqbody tr");
  assert.equal(await this.page.locator("#rqnotest").count(), 0);
});
When("I tick the No test box", async function () { await this.page.locator("#rqnotest").check(); });
When("I untick the No test box", async function () { await this.page.locator("#rqnotest").uncheck(); });
Then("the table lists {string}", async function (key) {
  await this.eventually(async () => assert.equal(await row(this, "#rqbody tr", key).count(), 1));
});
Then("the table does not list {string}", async function (key) {
  await this.eventually(async () => assert.equal(await row(this, "#rqbody tr", key).count(), 0));
});

// ----- SC-19
const tile = (w, label) => w.page.locator(".tile", { has: w.page.locator(".tl", { hasText: exact(label) }) });
Then("the tile {string} says {string} and {string}", async function (label, value, sub) {
  await this.eventually(async () => {
    assert.equal((await tile(this, label).locator(".tv").innerText()).trim(), value);
    assert.equal((await tile(this, label).locator(".ts").innerText()).trim(), sub);
  });
});
When("I click {string} in the tile {string}", async function (text, label) {
  await tile(this, label).locator(".ts a", { hasText: text }).click();
});
Then("the Dashboard check {string} is open", async function (title) {
  const d = this.page.locator("details.check", { has: this.page.locator("summary b", { hasText: title }) });
  await this.eventually(async () => assert.equal(await d.evaluate((e) => e.open), true));
});

// ----- SC-20
Then("the focus tests list {string}", async function (list) {
  await this.eventually(async () => assert.deepEqual(await this.page.locator(".ftests tbody tr .ids").allInnerTexts().then((xs) => xs.map((x) => x.trim())), list.split(", ")));
});
Then("the focus tests have no Test files column", async function () {
  await this.page.waitForSelector(".ftests");
  assert.equal(await this.page.locator(".ftests thead th", { hasText: "Test files" }).count(), 0);
});
Then("the focus test files of {string} are {string}", async function (id, paths) {
  await this.eventually(async () => assert.deepEqual(await row(this, ".ftests tbody tr", id).locator("code.mp").allInnerTexts(), paths.split(", ")));
});
Then("the focus test files of {string} say {string}", async function (id, text) {
  await this.eventually(async () => assert.equal((await row(this, ".ftests tbody tr", id).locator("td").last().innerText()).trim(), text));
});
When("I click the focus test row {string}", async function (id) { await row(this, ".ftests tbody tr", id).locator("td").nth(1).click(); });

// ----- SC-21 why a requirement shows no test
Then("the card of {string} explains {string}", async function (id, text) {
  await this.eventually(async () => {
    const note = card(this, id).locator("details.tnote");
    assert.equal(await note.count(), 1, "one hint on the card");
    const sum = note.locator("summary");
    assert.ok(await sum.isVisible(), "the hint's line shows without opening the file list");
    assert.equal((await sum.innerText()).trim(), "Why no test?");
    if (!(await note.evaluate((d) => d.open))) await sum.click();
    assert.ok((await note.locator("li").allInnerTexts()).some((t) => t.includes(text)), (await note.locator("li").allInnerTexts()).join(" | "));
  });
});
Then("the card of {string} gives no test hint", async function (id) {
  await this.page.waitForSelector("#content section.req header .tchip");
  assert.equal(await card(this, id).locator(".tnote").count(), 0);
});
Then("the test chip of {string} explains {string}", async function (id, text) {
  const t = await card(this, id).locator("header .tchip").getAttribute("title");
  assert.ok(t.includes(text), t);
});

// ----- SC-22 the file list: one row per file, its lines below
const fileRow = (w, id, path) => card(w, id).locator(`.mentions li.mfile[data-path=${JSON.stringify(path)}]`);
Then("the mentions of {string} have the file rows {string}", async function (id, paths) {
  // what the reader sees: the folder and the name, together
  assert.deepEqual(await card(this, id).locator(".mentions li.mfile").evaluateAll((els) => els.map((e) => e.querySelector(".mdir").textContent + e.querySelector(".mname").textContent)), paths.split(", "));
});
Then("the mentions of {string} have the sections {string}", async function (id, heads) {
  // the heading's words and its count, as written (the page shows the words in capitals)
  assert.deepEqual(await card(this, id).locator(".mentions .mkind h5").evaluateAll((els) => els.map((h) => `${h.querySelector(".mhead").textContent} (${h.querySelector(".mnum").textContent})`)), heads.split(", "));
});
Then("the section {string} of {string} says {string}", async function (head, id, text) {
  const sec = card(this, id).locator(".mentions .mkind", { has: this.page.locator(".mhead", { hasText: exact(head) }) });
  assert.equal((await sec.locator(".mnone").innerText()).trim(), text);
});
Then("the file row {string} of {string} says {string}", async function (path, id, count) {
  assert.equal((await fileRow(this, id, path).locator(".mcount").innerText()).trim(), count);
});
const shownLines = (f) => f.locator(".mlines .mln").evaluateAll((els) => els.filter((e) => e.checkVisibility()).map((e) => e.textContent));
Then("the file row {string} of {string} shows no lines", async function (path, id) {
  const f = fileRow(this, id, path);
  assert.deepEqual(await shownLines(f), []);
  assert.equal(await f.locator("mark").evaluateAll((els) => els.filter((e) => e.checkVisibility()).length), 0, "no words of a line either");
});
When("I open the file row {string} of {string}", async function (path, id) { await fileRow(this, id, path).locator("details > summary").click(); });
Then("the file row {string} of {string} lists the lines {string}", async function (path, id, lines) {
  const f = fileRow(this, id, path);
  await this.eventually(async () => assert.deepEqual(await shownLines(f), lines.split(", ")));
});
const lineOf = (w, id, path, n) => fileRow(w, id, path).locator(".mlines li", { has: w.page.locator(".mln", { hasText: exact(String(n)) }) });
Then("line {int} of {string} in the mentions of {string} reads {string}", async function (n, path, id, text) {
  assert.equal((await lineOf(this, id, path, n).locator(".ml").innerText()).trim(), text);
});
Then("line {int} of {string} in the mentions of {string} marks {string}", async function (n, path, id, marks) {
  assert.deepEqual(await lineOf(this, id, path, n).locator(".ml mark").allInnerTexts(), marks.split(", "));
});
Then("line {int} of {string} in the mentions of {string} shows {string} on hover", async function (n, path, id, raw) {
  assert.equal(await lineOf(this, id, path, n).getAttribute("title"), raw);
});
Then("line {int} of {string} in the mentions of {string} has no hover text", async function (n, path, id) {
  assert.equal(await lineOf(this, id, path, n).getAttribute("title"), null);
});
Then("line {int} of {string} in the mentions of {string} shows {string} as {word}", async function (n, path, id, text, how) {
  const tag = { code: "code", bold: "b" }[how];
  assert.ok(tag, how);
  assert.deepEqual(await lineOf(this, id, path, n).locator(`.ml ${tag}`).allInnerTexts(), [text]);
});
Then("line {int} of {string} in the mentions of {string} ends with {string}", async function (n, path, id, end) {
  const t = (await lineOf(this, id, path, n).locator(".ml").innerText()).trim();
  assert.ok(t.endsWith(end), t);
});
