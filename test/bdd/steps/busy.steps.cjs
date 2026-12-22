const { When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert");

When("I reload the folder while the disk is slow", async function () {
  await this.page.evaluate(() => { window.__readDelay = 150; });
  await this.page.click("#reload");
});
Then("a busy message {string} is visible", async function (text) {
  const el = this.page.locator("#busy");
  await el.waitFor({ state: "visible", timeout: 3000 });
  assert.ok((await el.innerText()).includes(text));
});
Then("the busy message goes away once the folder is read", async function () {
  await this.page.evaluate(() => { window.__readDelay = 0; });
  await this.page.locator("#busy").waitFor({ state: "hidden", timeout: 15000 });
  assert.ok(await this.page.locator("#tree .nviews").count());
});

When("I reload the folder and record the busy messages", async function () {
  await this.page.evaluate(() => {
    window.__readDelay = 60;
    window.__busySeen = [];
    const note = () => { const el = document.getElementById("busy"); if (el && !el.hidden) window.__busySeen.push(el.innerText); };
    new MutationObserver(note).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  await this.page.click("#reload");
});
Then("the busy messages included {string}", async function (text) {
  await this.page.waitForFunction((t) => window.__busySeen.some((m) => m.includes(t)), text, { timeout: 15000 });
});
When("the disk fails to read and I reload the folder", async function () {
  await this.page.evaluate(() => { window.__readFail = "disk gone"; });
  await this.page.click("#reload");
});
Then("the busy message is hidden", async function () {
  await this.page.locator("#busy").waitFor({ state: "hidden", timeout: 10000 });
});
Then("the status says {string}", async function (text) {
  assert.ok((await this.page.locator("#status").innerText()).includes(text));
});
