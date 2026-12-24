const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");
const V = (t) => t.split("VERSION").join(require("../../../package.json").version);

// Fake timers in the page, so half an hour passes at once. Time still flows on its own in between.
Given("the clock in the page can be moved on", async function () {
  await this.page.clock.install();
});

// A deploy after the page was loaded. By then the service worker fetches the page's files, and only a route on the
// whole context sees its requests; the page's own route for build.js (the build it was loaded with) goes.
When("the server now has the build {string}, {int} commits after the tag {string}", async function (commit, ahead, tag) {
  const body = `const APP_BUILD = ${JSON.stringify({ tag: V(tag), ahead, commit, date: "2026-12-30" })};\n`;
  await this.page.evaluate(() => navigator.serviceWorker.ready);   // it has cached its files, build.js among them
  this.buildServed = 0;
  await this.page.unroute("**/js/build.js");
  await this.context.unroute("**/js/build.js");
  await this.context.route("**/js/build.js", (r) => { this.buildServed++; r.fulfill({ status: 200, contentType: "text/javascript", body }); });
});

async function pass(page, minutes) {
  await page.clock.fastForward(minutes * 60 * 1000);
  await page.waitForTimeout(150);   // the check's request
}
When("{int} minute(s) pass(es)", async function (minutes) { await pass(this.page, minutes); });

// The browser decides when a tab is shown; the page only reads document.visibilityState and its event
When("I leave the tab and come back {int} minutes later", async function (minutes) {
  const show = (state) => this.page.evaluate((s) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => s });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
  await show("hidden");
  await this.page.clock.fastForward(minutes * 60 * 1000 - 1000);   // just short of the next half-hour check
  await show("visible");
  await this.page.waitForTimeout(150);
});

Then("the page offers the new version {string}", async function (label) {
  await this.eventually(async () => assert.equal(await this.page.locator("#updatebar").isVisible(), true, "no notice"));
  assert.equal(await this.page.locator("#updatever").innerText(), V(label));
  assert.equal(await this.page.locator("#updatebar").getAttribute("role"), "status");
});
Then("the page offers no new version", async function () {
  await this.page.waitForTimeout(150);
  assert.equal(await this.page.locator("#updatebar").isVisible(), false);
});
Then("the page has not asked the server for its build again", async function () {
  assert.equal(this.buildServed, 0);
});
