const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");
const P = require("../../../app/js/parse.js");

// ----- setting up a file, before and after the page is open
Given("the file {string} reads:", function (path, text) { this.files[path] = { text: text.replace(/\n?$/, "\n"), age: 3 }; });
When("the file {string} is changed on disk: {string} becomes {string}", async function (path, from, to) {
  const ok = await this.page.evaluate(([p, a, b]) => { const f = window.__folder[p]; if (!f || !f.text.includes(a)) return false; f.text = f.text.replace(a, b); return true; }, [path, from, to.replace(/\\n/g, "\n")]);
  assert.ok(ok, `could not change ${path}`);
});

// ----- the raw editor
When("I open the raw editor", async function () { await this.page.click("#raw"); await this.page.waitForSelector("#editor:not([hidden])"); });
When("I append {string} to the raw editor", async function (t) { await this.page.fill("#editor", (await this.page.inputValue("#editor")) + t); });
When("I save the raw editor", async function () { await this.page.click("#save"); });
Then("the raw editor still holds {string}", async function (t) { assert.ok((await this.page.inputValue("#editor")).includes(t)); });
Then("the raw editor is closed", async function () { await this.eventually(async () => assert.ok(await this.page.locator("#editor").isHidden())); });

// ----- the requirement form
Then("the requirement form is still open", async function () { assert.ok(await this.page.locator(".editform").count()); });
Then("no requirement form is open", async function () { await this.eventually(async () => assert.equal(await this.page.locator(".editform").count(), 0)); });
When("I add a requirement titled {string} saying {string}", async function (title, body) {
  await this.page.click("#addreq");
  await this.page.fill(".editform .rt", title);
  await this.page.fill(".editform .rb", body);
  await this.page.fill(".editform .sct", "A scenario");
  await this.page.fill(".editform .scs", "- **WHEN** it runs\n- **THEN** it works");
});
When("I type {string} as the steps of the first scenario", async function (t) { await this.page.fill(".editform .scs", t.replace(/\\n/g, "\n")); });
Then("in the file {string} the requirement {string} is under {string}", async function (path, title, kind) {
  await this.eventually(async () => {
    const r = P.parseSpec(await this.fileText(path)).reqs.find((x) => x.title === title);
    assert.ok(r, `no requirement ${title}`);
    assert.equal(r.kind, kind);
  });
});

// ----- dialogs
When("I press Reload and answer the question with {string}", async function (answer) {
  this.dialog = null;
  this.page.once("dialog", async (d) => { this.dialog = d.message(); await (answer === "yes" ? d.accept() : d.dismiss()); });
  await this.page.click("#reload");
  await this.page.waitForTimeout(300);
});
Then("the viewer asked whether to discard unsaved text", function () { assert.ok(this.dialog && /unsaved/i.test(this.dialog), String(this.dialog)); });
Then("the viewer asked nothing", function () { assert.equal(this.dialog, null); });

// ----- scripts must not run
Then("no script from the folder ran", async function () {
  assert.equal(await this.page.evaluate(() => window.__pwned), undefined);
  assert.equal(await this.page.locator("img[src='x']").count(), 0);
});
Then("the file {string} still reads {string} on disk", async function (path, text) { assert.ok((await this.fileText(path)).includes(text)); });
Then("the file {string} has the line {string} exactly", async function (path, line) {
  await this.eventually(async () => assert.ok((await this.fileText(path)).split(/\r?\n/).includes(line), (await this.fileText(path))));
});
Then("the spec {string} of the change is not labelled {string}", async function (spec, label) {
  const t = await this.page.locator("#content").innerText();
  assert.ok(!new RegExp(spec + "[\\s\\S]{0,80}" + label, "i").test(t), t.slice(0, 400));
});
Then("the comparison says {string} for the requirement {string}", async function (verdict, title) {
  await this.eventually(async () => {
    const h = await this.page.locator(".pairc h4").allInnerTexts();
    assert.ok(h.some((x) => x.includes(title) && x.toLowerCase().includes(verdict.toLowerCase())), JSON.stringify(h));
  });
});
Then("the requirement {string} is the one highlighted", async function (title) {
  await this.eventually(async () => assert.ok((await this.page.locator(".req.flash").first().innerText()).includes(title), await this.page.locator(".req.flash").allInnerTexts().then(JSON.stringify)));
});
Then("the highlighted requirement is marked {string}", async function (kind) {
  await this.eventually(async () => { const t = await this.page.locator(".req.flash").allInnerTexts(); assert.equal(t.length, 1, JSON.stringify(t)); assert.ok(t[0].includes(kind), t[0].slice(0, 120)); });
});
Then("the highlighted requirement says {string}", async function (text) {
  await this.eventually(async () => { const t = await this.page.locator(".req.flash").allInnerTexts(); assert.equal(t.length, 1, JSON.stringify(t)); assert.ok(t[0].includes(text), t[0].slice(0, 160)); });
});
