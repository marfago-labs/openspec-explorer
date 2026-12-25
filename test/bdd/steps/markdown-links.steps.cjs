const { Given, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

Given("the file {string} says {string}", function (path, text) { this.addFile(path, text.replace(/\\n/g, "\n")); });
Then("the link {string} goes to {string} in a new tab", async function (text, href) {
  const a = this.page.locator("#content a", { hasText: text });
  assert.equal(await a.getAttribute("href"), href);
  assert.equal(await a.getAttribute("target"), "_blank");
  assert.match(await a.getAttribute("rel"), /noopener/);
});
Then("hovering {string} shows {string}", async function (text, title) {
  assert.equal(await this.page.locator("#content .mdlink", { hasText: text }).getAttribute("title"), title);
});
