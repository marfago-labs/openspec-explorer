const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");
const V = (t) => t.split("VERSION").join(require("../../../package.json").version);   // the scenarios hold for every version

// Serve app/js/build.js as a workflow would have stamped it
Given("this copy was built from {string}, {int} commits after the tag {string}, on {string}", async function (commit, ahead, tag, date) {
  const body = `const APP_BUILD = ${JSON.stringify({ tag: V(tag), ahead, commit, date })};\n`;
  await this.page.route("**/js/build.js", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body }));
});
When("I open the help", async function () {
  await this.page.click("#helpbtn");
  await this.page.waitForSelector("#help:not([hidden])");
});
Then("the help names the version {string}", async function (t) {
  await this.eventually(async () => assert.equal(await this.page.locator("#appver").innerText(), V(t)));
});
Then("the help says {string}", async function (t) {
  await this.eventually(async () => assert.equal(await this.page.locator("#appdetail").innerText(), V(t)));
});
Then("the help marks it {string}", async function (t) {
  assert.equal(await this.page.locator("#appkind").isVisible(), true);
  assert.equal(await this.page.locator("#appkind").innerText(), t);
});
Then("the help does not mark it as anything", async function () {
  assert.equal(await this.page.locator("#appkind").isVisible(), false);
});
Then("the start screen says {string}", async function (t) {
  await this.eventually(async () => assert.equal(await this.page.locator("#startver").innerText(), V(t)));
});
Then("the help links to {string} at {string}", async function (label, url) {
  const a = this.page.locator("#applinks a", { hasText: label });
  assert.equal(await a.count(), 1, "no link " + label);
  assert.equal(await a.getAttribute("href"), V(url));
  assert.equal(await a.getAttribute("target"), "_blank");
  assert.equal(await a.getAttribute("rel"), "noopener noreferrer");
});
When("I click the help link {string}", async function (label) {
  await this.page.context().route("https://github.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "ok" }));   // never the real site
  this.popup = this.page.waitForEvent("popup");
  await this.page.locator("#applinks a", { hasText: label }).click();
});
