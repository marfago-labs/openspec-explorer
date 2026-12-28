// The demo of the hosted copy (DM-01 .. DM-04). The hosted copy is made by tools/add-demo.mjs at deploy;
// here the same tool adds the meta tag to the served page and packs demo/ for each scenario.
const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");
const path = require("node:path");
const { installFolder } = require("../support/fakefolder.cjs");

const DEMO_DIR = path.resolve(__dirname, "..", "..", "..", "demo");
let packed = null;
async function tool() { return import("../../../tools/add-demo.mjs"); }

Given("the hosted copy offers the demo", async function () {
  const t = await tool();
  if (!packed) packed = JSON.stringify(t.packDemo(DEMO_DIR));
  this.demoOffered = true;
  this.demoBody = packed;
  this.demoStatus = 200;
  await this.context.route(/\/index\.html(\?.*)?$/, async (r) => {
    try {   // the scenario may end while a page is still loading: its context is closed then
      const res = await r.fetch(), html = await res.text();
      await r.fulfill({ response: res, body: this.demoOffered ? t.addDemo(html) : html });
    } catch { /* the page is gone */ }
  });
  await this.context.route("**/demo.json", (r) => (this.demoStatus === 200
    ? r.fulfill({ contentType: "application/json", body: this.demoBody })
    : r.fulfill({ status: this.demoStatus, body: "" })));
});
Given("the copy is not the hosted one", function () { this.demoOffered = false; });
Given("the demo file cannot be fetched", function () { this.demoStatus = 404; });
Given("this browser has no folder access", function () { this.noFolderAccess = true; });
Given("this browser has saved the setting {string} as {int}", function (k, v) { this.savedSetting = { [k]: v }; });

When("I open the hosted copy", async function () {
  await this.page.setViewportSize({ width: this.width, height: 800 });
  await this.page.addInitScript(installFolder, { files: this.files, rootName: this.rootName });
  if (this.noFolderAccess) await this.page.addInitScript(() => { delete window.showDirectoryPicker; });
  if (this.savedSetting) await this.page.addInitScript((s) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("sv-settings", JSON.stringify(s)); sessionStorage.setItem("seeded", "1"); } }, this.savedSetting);
  await this.page.goto(this.baseUrl + "/index.html");
});
When("I try the demo", async function () {
  await this.page.click("#demo");
  await this.page.waitForSelector("#tree .nviews");
});
When("the demo has opened", async function () { await this.page.waitForSelector("#tree .nviews"); await this.page.waitForTimeout(150); });
When("I move the tour on {int} steps", async function (n) {
  for (let i = 0; i < n; i++) { const before = await this.page.locator("#tour-n").innerText(); await this.page.click("#tour-next"); await this.eventually(async () => assert.notEqual(await this.page.locator("#tour-n").innerText(), before)); }
  await this.page.waitForTimeout(150);
});
When("I open my own folder", async function () { await this.page.click("#open"); await this.page.waitForTimeout(200); });
When("I end the tour", async function () { await this.page.click("#tour-end"); await this.eventually(async () => assert.ok(await this.page.locator("#tour").isHidden())); });
When("I click the tour's {string}", async function (label) { await this.page.locator("#tour button:visible", { hasText: label }).click(); });
When("I press {string}", async function (k) { await this.page.keyboard.press(k); await this.page.waitForTimeout(100); });

Then("the start screen offers {string}", async function (label) {
  await this.eventually(async () => { assert.ok(await this.page.locator("#demostart").isVisible()); assert.equal((await this.page.locator("#demo").innerText()).trim(), label); });
});
Then("the start screen does not offer the demo", async function () {
  await this.page.waitForTimeout(200);
  assert.equal(await this.page.locator("#demo").isVisible(), false);
});
Then("the status reads {string}", async function (text) {
  await this.eventually(async () => assert.equal((await this.page.locator("#status").innerText()).trim(), text));
});
Then("the demo bar says {string}", async function (text) {
  await this.eventually(async () => { assert.ok(await this.page.locator("#demobar").isVisible()); assert.ok((await this.page.locator("#demobar").innerText()).includes(text)); });
});
Then("the demo bar is hidden", async function () { await this.eventually(async () => assert.ok(await this.page.locator("#demobar").isHidden())); });
Then("the tour shows step {string} titled {string}", async function (n, title) {
  await this.eventually(async () => {
    assert.ok(await this.page.locator("#tour").isVisible(), "the tour is closed");
    assert.equal(await this.page.locator("#tour-n").innerText(), n);
    assert.equal(await this.page.locator("#tour-title").innerText(), title);
  });
});
Then("the tour is closed", async function () { await this.eventually(async () => assert.ok(await this.page.locator("#tour").isHidden())); });
Then("the tour has no {string} button", async function (label) {
  assert.equal(await this.page.locator("#tour button:visible", { hasText: label }).count(), 0);
});
Then("the menu entry {string} is marked", async function (route) {
  await this.eventually(async () => {
    const marked = await this.page.$$eval(".tourmark", (els) => els.map((e) => e.dataset.go || e.id));
    assert.deepEqual(marked, [route]);
  });
});
Then("the button {string} is marked", async function (sel) {
  await this.eventually(async () => assert.deepEqual(await this.page.$$eval(".tourmark", (els) => els.map((e) => "#" + e.id)), [sel]));
});
const boxes = (page) => page.evaluate(() => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width }; };
  return { tour: r(document.getElementById("tour")), header: r(document.querySelector("header")), mark: document.querySelector(".tourmark") ? r(document.querySelector(".tourmark")) : null, w: innerWidth, h: innerHeight, sheet: document.getElementById("tour").classList.contains("sheet") };
});
Then("the tour box is beside the menu, under the top bar", async function () {
  await this.page.waitForTimeout(150);
  await this.eventually(async () => {
    const b = await boxes(this.page);
    assert.ok(b.mark, "nothing is marked");
    assert.ok(b.tour.left >= b.mark.right, `the box starts at ${b.tour.left}, the entry ends at ${b.mark.right}`);
    assert.ok(b.tour.top >= b.header.bottom, `the box top ${b.tour.top} is over the top bar (${b.header.bottom})`);
    assert.ok(!b.sheet && b.tour.right <= b.w, `the box sticks out: ${JSON.stringify(b.tour)} in ${b.w}`);
    assert.ok(b.tour.width <= 362, `the box is ${b.tour.width}px wide, as if it were still a sheet`);
  });
});
Then("the tour box is a sheet at the foot of the window", async function () {
  await this.eventually(async () => {
    const b = await boxes(this.page);
    assert.ok(b.sheet);
    assert.ok(Math.abs(b.tour.bottom - b.h) <= 1, `bottom ${b.tour.bottom} of ${b.h}`);
    assert.ok(Math.abs(b.tour.width - b.w) <= 1, `width ${b.tour.width} of ${b.w}`);
  });
});
Then("at every step the tour box is inside the window and under the top bar", async function () {
  const n = Number((await this.page.locator("#tour-n").innerText()).split(" of ")[1]);
  for (let i = 0; i < n; i++) {
    await this.page.waitForTimeout(150);
    const b = await boxes(this.page), t = await this.page.locator("#tour-title").innerText();
    assert.ok(!b.sheet, t);
    assert.ok(b.tour.left >= 0 && b.tour.right <= b.w && b.tour.bottom <= b.h, `${t}: ${JSON.stringify(b.tour)}`);
    assert.ok(b.tour.top >= b.header.bottom, `${t}: the box is over the top bar`);
    if (i < n - 1) await this.page.click("#tour-next");
  }
});
Then("the demo bar fits the window", async function () {
  const b = await this.page.locator("#demobar").evaluate((el) => { const r = el.getBoundingClientRect(); return { right: r.right, w: innerWidth, buttons: [...el.querySelectorAll("button")].map((x) => x.getBoundingClientRect().right) }; });
  assert.ok(b.right <= b.w && b.buttons.every((r) => r <= b.w), JSON.stringify(b));
});
Then("the help has no tour button", async function () {
  await this.page.waitForSelector("#help:not([hidden])");
  assert.equal(await this.page.locator("#apptour").isVisible(), false);
});
Then("the task {string} is not ticked", async function (text) {
  await this.eventually(async () => assert.equal(await this.page.locator("li.task").filter({ hasText: text }).locator("input[type=checkbox]").isChecked(), false));
});
Then("no folder is remembered", async function () {
  const v = await this.page.evaluate(() => new Promise((res) => {
    const r = indexedDB.open("openspec-explorer", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("h");
    r.onsuccess = () => { const q = r.result.transaction("h").objectStore("h").get("dir"); q.onsuccess = () => res(q.result === undefined ? "none" : "some"); q.onerror = () => res("none"); };
    r.onerror = () => res("none");
  }));
  assert.equal(v, "none");
});
Then("no settings are saved in this browser", async function () {
  await this.page.waitForTimeout(100);
  assert.equal(await this.page.evaluate(() => localStorage.getItem("sv-settings")), null);
});
Then("the ID patterns include {string}", async function (p) {
  await this.settingsTab("ids");
  assert.ok((await this.page.inputValue("#set-ids")).split("\n").includes(p));
});
Then("the setting {string} in use is {int}", async function (k, v) {
  await this.eventually(async () => {
    await this.page.click("#setbtn"); await this.page.waitForSelector("#settings:not([hidden])");
    await this.settingsTab("changes");
    assert.equal(Number(await this.page.inputValue("#set-stale")), v);
  });
});
Then("the menu shows {string} with {string}", async function (name, n) {
  await this.eventually(async () => assert.equal(await this.page.locator("#tree a", { hasText: name }).locator(".n").innerText(), n));
});
