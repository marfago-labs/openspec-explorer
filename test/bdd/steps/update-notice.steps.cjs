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
  await this.context.unroute("**/js/build.js*");
  await this.context.route("**/js/build.js*", (r) => { this.buildServed++; r.fulfill({ status: 200, contentType: "text/javascript", body }); });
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

// ----- after Later: the New version button at the top, and the help dialog
const chip = (w) => w.page.locator("#updatechip");
Then("there is no New version button", async function () {
  await this.page.waitForTimeout(150);
  assert.equal(await chip(this).isVisible(), false);
});
Then("there is a New version button", async function () {
  await this.eventually(async () => assert.equal(await chip(this).isVisible(), true));
  assert.equal(await chip(this).getAttribute("aria-label"), "A new version is available");
});
When("I click the New version button", async function () { await chip(this).click(); });
Then("there is a New version button inside the top bar, with its icon only", async function () {
  await this.eventually(async () => assert.equal(await chip(this).isVisible(), true));
  assert.equal(await chip(this).locator(".lbl").isVisible(), false);
  await inBar(this);
});
Then("there is a New version button inside the top bar, with its label", async function () {
  await this.eventually(async () => assert.equal(await chip(this).isVisible(), true));
  assert.equal((await chip(this).locator(".lbl").innerText()).trim(), "New version");
  await inBar(this);
});
async function inBar(w) {
  const r = await w.page.evaluate(() => {
    const h = document.querySelector("header").getBoundingClientRect(), c = document.querySelector("#updatechip").getBoundingClientRect();
    return { hl: h.left, hr: h.right, ht: h.top, hb: h.bottom, l: c.left, r: c.right, t: c.top, b: c.bottom, w: window.innerWidth };
  });
  assert.ok(r.l >= r.hl && r.r <= Math.min(r.hr, r.w) + 0.5 && r.t >= r.ht && r.b <= r.hb + 0.5, `the button stays in the top bar: ${JSON.stringify(r)}`);
}
When("I open the help with the ? key", async function () {
  await this.page.keyboard.press("?");
  await this.page.waitForSelector("#help:not([hidden])");
});
Then("the help offers {string}", async function (t) {
  await this.eventually(async () => assert.equal((await this.page.locator("#appupdatever").textContent()).trim(), V(t)));
  if (await this.page.locator("#help:not([hidden])").count()) assert.equal(await this.page.locator("#appupdatereload").isVisible(), true);
});
Then("the help offers no new version", async function () {
  await this.page.waitForTimeout(150);
  assert.equal(await this.page.locator("#appupdate").evaluate((e) => e.hidden), true);
});
Then("the help has no Check for a new version button", async function () {
  assert.equal(await this.page.locator("#appcheck").isVisible(), false);
});
When("I press Reload page in the help", async function () { await this.page.click("#appupdatereload"); });
When("I press Check for a new version", async function () { await this.page.click("#appcheck"); });
Then("the help check says {string}", async function (t) {
  await this.eventually(async () => assert.equal((await this.page.locator("#appcheckmsg").textContent()).trim(), t));
});
When("the server stops answering for its build", async function () {
  await this.page.evaluate(() => navigator.serviceWorker.ready);
  await this.page.unroute("**/js/build.js");
  await this.context.unroute("**/js/build.js*");
  await this.context.route("**/js/build.js*", (r) => r.abort());
});
Then("the help's Reload page button is inside the dialog", async function () {
  const b = this.page.locator("#appupdatereload");
  await b.scrollIntoViewIfNeeded();
  const r = await this.page.evaluate(() => {
    const d = document.querySelector("#help .helpbox").getBoundingClientRect(), c = document.querySelector("#appupdatereload").getBoundingClientRect();
    return { dl: d.left, dr: d.right, l: c.left, r: c.right, w: window.innerWidth };
  });
  assert.ok(r.l >= r.dl && r.r <= r.dr + 0.5 && r.r <= r.w, JSON.stringify(r));
});
