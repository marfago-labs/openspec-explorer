const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

const ADR = "ADR[ -]\\d+";
async function adrOn(world, folder) {
  await world.page.addInitScript(([pattern, dir]) => {
    const s = JSON.parse(localStorage.getItem("sv-settings") || "{}");
    s.ids = ["[A-Z][A-Z0-9]{1,5}-\\d+", pattern];
    if (dir) s.adrDir = dir;
    localStorage.setItem("sv-settings", JSON.stringify(s));
  }, [ADR, folder || ""]);
}
Given("the ADR pattern is on", async function () { await adrOn(this); });
Given("the ADR pattern is on, with the ADR folder {string}", async function (dir) { await adrOn(this, dir); });

When("I add the suggested ID pattern {string}", async function (example) {
  await this.settingsTab("ids");
  await this.page.locator("#set-idsugg button", { hasText: example }).click();
  assert.match(await this.page.inputValue("#set-ids"), /ADR\[ -\]\\d\+/);
  assert.equal(await this.page.locator("#set-idsugg button", { hasText: example }).count(), 0, "the button goes once its pattern is in the list");
});
When("I set the ADR folder to {string}", async function (dir) { await this.settingsTab("ids"); await this.page.fill("#set-adr", dir); });
When("I click the reference {string}", async function (ref) {
  await this.page.locator("#content a.ref", { hasText: ref }).first().click();
});
Then("{string} is not a link", async function (text) {
  assert.equal(await this.page.locator("#content a", { hasText: text }).count(), 0);
});
// ---- the Dashboard entry for records cited but not written
const entry = (w, title) => w.page.locator("#content details.check", { has: w.page.locator("summary b", { hasText: title }) });
const ADR_ENTRY = "Decision records cited but not written";
Then("the Dashboard has no entry {string}", async function (title) {
  await this.page.waitForSelector("#content details.check");
  await this.page.waitForTimeout(300);   // the ADR folder is read after the page is drawn
  assert.equal(await entry(this, title).count(), 0);
});
Then("the Dashboard entry {string} is info and counts {int}", async function (title, n) {
  await this.eventually(async () => {
    const e = entry(this, title);
    assert.ok(await e.count(), "no entry");
    assert.match(await e.getAttribute("class"), /\binfo\b/);
    assert.equal((await e.locator(".cn").innerText()).trim(), String(n));
  });
});
Then("the Dashboard entry {string} says none", async function (title) {
  await this.eventually(async () => {
    const e = entry(this, title);
    assert.ok(await e.count(), "no entry");
    assert.equal((await e.locator(".cn").innerText()).trim(), "none");
  });
});
When("I open the Dashboard entry {string}", async function (title) {
  await this.eventually(async () => assert.ok(await entry(this, title).count()));
  await entry(this, title).evaluate((d) => { d.open = true; });
});
Then("the entry lists {string} with {string}", async function (label, meta) {
  await this.eventually(async () => {
    const li = entry(this, ADR_ENTRY).locator("li", { has: this.page.locator("a", { hasText: label }) });
    assert.equal(await li.count(), 1, `${label} is not listed`);
    assert.equal((await li.locator(".meta").textContent()).trim(), meta);   // the entry may be folded
  });
});
Then("the entry does not list {string}", async function (label) {
  assert.equal(await entry(this, ADR_ENTRY).locator("li a", { hasText: label }).count(), 0);
});
Then("the Health findings tile says {string}", async function (n) {
  const tile = this.page.locator("#content .tile", { has: this.page.locator(".tl", { hasText: "Health findings" }) });
  assert.equal((await tile.locator(".tv").innerText()).trim(), n);
});
When("I click {string} in the entry", async function (label) {
  await entry(this, ADR_ENTRY).evaluate((d) => { d.open = true; });
  await entry(this, ADR_ENTRY).locator("li a", { hasText: label }).click();
});
Then("the Dashboard entry {string} fits the window", async function (title) {
  const r = await entry(this, title).evaluate((e) => { const b = e.getBoundingClientRect(); return { right: b.right, sw: e.scrollWidth, cw: e.clientWidth, vw: innerWidth }; });
  assert.ok(r.right <= r.vw + 1, `the entry ends at ${r.right}px of ${r.vw}px`);
  assert.ok(r.sw <= r.cw + 1, "its content scrolls sideways");
});
// ---- the Decision records tile
const tileOf = (w, label) => w.page.locator("#content .tile", { has: w.page.locator(".tl", { hasText: new RegExp(`^${label}$`) }) });
Then("the Dashboard has no tile {string}", async function (label) {
  await this.page.waitForSelector("#content .tile");
  await this.page.waitForTimeout(300);   // the ADR folder is read after the page is drawn
  assert.equal(await tileOf(this, label).count(), 0);
});
When("I click {string} on the tile {string}", async function (text, label) { await tileOf(this, label).locator("a", { hasText: text }).click(); });
Then("the Dashboard entry {string} is open", async function (title) {
  await this.eventually(async () => assert.equal(await entry(this, title).evaluate((d) => d.open), true));
});
Then("every Dashboard tile fits the window and shows its whole text", async function () {
  const bad = await this.page.evaluate(() => [...document.querySelectorAll("#content .tile")].filter((t) => {
    const r = t.getBoundingClientRect();
    return r.right > innerWidth + 1 || r.left < -1 || t.scrollWidth > t.clientWidth + 1 || [...t.children].some((c) => c.scrollWidth > c.clientWidth + 1);
  }).map((t) => t.querySelector(".tl").textContent));
  assert.deepEqual(bad, []);
});
Then("the Dashboard tiles sit in {int} rows", async function (n) {
  const tops = await this.page.locator("#content .tile").evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().top)))]);
  assert.equal(tops.length, n, `rows at ${tops}`);
});
