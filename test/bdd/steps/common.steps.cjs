const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// ----- the folder the viewer will be given
Given("the example folder", function () { /* loaded by the World: a small made-up OpenSpec folder */ });
Given("every task of {string} is done", function (change) {
  const f = this.files[`changes/${change}/tasks.md`];
  assert.ok(f, `no tasks.md for ${change}`);
  f.text = f.text.replace(/- \[ \]/g, "- [x]");
});
Given("every file of {string} was last edited {int} days ago", function (change, days) {
  const hits = Object.keys(this.files).filter((p) => p.startsWith(`changes/${change}/`));
  assert.ok(hits.length, `no files for ${change}`);
  for (const p of hits) this.files[p].age = days;
});
Given("every file in the folder has the same last-edited time of {int} days ago", function (days) {
  for (const f of Object.values(this.files)) f.age = days;   // what a git checkout or a copy does
});
Given("a browser window {int} pixels wide", function (w) { this.width = w; });
Given("a browser window {int} by {int} pixels", function (w, h) { this.width = w; this.height = h; });

// ----- opening and moving around
When("I open the viewer and pick the folder", async function () { await this.openViewer(); });
When("I open the viewer without picking a folder", async function () { await this.openViewer({ pick: false }); });
Given("I have opened the viewer", async function () { await this.openViewer(); });
When("I go to {string}", async function (route) { await this.go(route); });
Given("I am on {string}", async function (route) { if (!this.opened) { await this.openViewer(); this.opened = true; } await this.go(route); });
When("I click the link or button {string}", async function (text) {
  await this.page.locator("a:visible, button:visible").filter({ hasText: new RegExp("^\\s*" + text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*$") }).first().click();
});
When("I click the tab {string}", async function (label) {
  await this.page.locator(".ctabs a").filter({ hasText: label }).first().click();
});
When("I press the browser's reload button", async function () { await this.page.reload(); });

// ----- what the page shows
Then("the page heading is {string}", async function (h) {
  await this.eventually(async () => assert.equal((await this.page.locator("#content h1").first().innerText()).replace(/\s+/g, " ").trim(), h));
});
Then("I see {string}", async function (t) { await this.expectContent(t); });
Then("I do not see {string}", async function (t) { await this.expectNoContent(t); });
Then("I see the hint {string}", async function (t) {
  await this.eventually(async () => { const got = await this.page.locator("#tree").innerText(); assert.ok(got.includes(t), got.slice(0, 900)); });
});
Then("the menu lists {string}", async function (name) {
  await this.eventually(async () => assert.ok(await this.page.locator(`#tree a[data-q="${name.toLowerCase()}"]:visible`).count(), `${name} is not in the menu`));
});
Then("the menu lists an item containing {string}", async function (part) {
  await this.eventually(async () => assert.ok(await this.page.locator(`#tree a[data-q*="${part.toLowerCase()}"]:visible`).count(), `nothing like ${part} in the menu`));
});
Then("the menu does not list {string}", async function (name) {
  await this.eventually(async () => assert.equal(await this.page.locator(`#tree a[data-q="${name.toLowerCase()}"]:visible`).count(), 0));
});
Then("the page does not scroll sideways", async function () {
  await this.page.waitForTimeout(200);
  const over = await this.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(over <= 0, `the page is ${over}px wider than the window`);
});
