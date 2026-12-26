const { Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// where each view names a change; {n} is the change's name
const WHERE = {
  "overview cards": '#content .card[data-go="/c/{n}"]',
  "menu": '#tree a[data-go="/c/{n}"]',
  "pipeline cards": '#content .card.pc[data-go="/c/{n}"]',
  "timeline rows": '#content .trow[data-go="/c/{n}"]',
  "timeline events": '#content .ev[data-go="/c/{n}"]',
  "matrix columns": '#content th.mc:has(a[data-go="/c/{n}"])',
  "dashboard chart": '#content .hrow[data-go="/c/{n}"]',
};
const place = (w, view, n) => { assert.ok(WHERE[view], `no view "${view}"`); return w.page.locator(WHERE[view].replace("{n}", n)); };

Then(/^the (.+?) marks "([^"]+)" with the focus star$/, async function (view, n) {
  await this.eventually(async () => {
    const at = place(this, view, n);
    assert.ok(await at.count(), `${n} is not in the ${view}`);
    assert.ok(await at.first().locator(".fstar").isVisible(), `${n} has no star in the ${view}`);
  });
});
Then(/^the (.+?) does not mark "([^"]+)"$/, async function (view, n) {
  const at = place(this, view, n);
  await this.eventually(async () => assert.ok(await at.count(), `${n} is not in the ${view}`));
  assert.equal(await at.locator(".fstar").count(), 0, `${n} has a star in the ${view}`);
});
Then("the focus star reads {string}", async function (t) {
  const s = this.page.locator("#content .fstar").first();
  await this.eventually(async () => assert.ok(await s.isVisible()));
  assert.equal(await s.getAttribute("title"), t);
  assert.equal(await s.getAttribute("aria-label"), t);
  assert.equal((await s.innerText()).trim(), "★");
});
Then("the Compare picker lists {string}", async function (t) {
  await this.eventually(async () => assert.ok((await this.page.locator("#content select option").allInnerTexts()).map((x) => x.trim()).includes(t)));
});
Then("the Compare picker lists {string} without a star", async function (t) {
  const all = (await this.page.locator("#content select option").allInnerTexts()).map((x) => x.trim());
  assert.ok(all.includes(t), all.join(" | "));
  assert.ok(!all.includes("★ " + t));
});
Then("the line {string} has the focus star", async function (t) {
  await this.eventually(async () => assert.ok(await this.page.locator("#content p.meta", { hasText: t }).locator(".fstar").isVisible()));
});
Then("the badge for {string} has the focus star", async function (n) {
  await this.eventually(async () => assert.ok(await this.page.locator(`#content .badge[data-go="/c/${n}"] .fstar`).first().isVisible()));
});
Then("the badge for {string} has no focus star", async function (n) {
  await this.eventually(async () => assert.ok(await this.page.locator(`#content .badge[data-go="/c/${n}"]`).count()));
  assert.equal(await this.page.locator(`#content .badge[data-go="/c/${n}"] .fstar`).count(), 0);
});
Then("no focus star is shown", async function () {
  await this.page.waitForTimeout(200);
  assert.equal(await this.page.locator("#content .fstar, #tree .fstar").count(), 0);
});
Then("no focus star is shown in the menu", async function () {
  await this.eventually(async () => assert.equal(await this.page.locator("#tree .fstar:visible").count(), 0));
});
const overlap = (w, n) => w.page.locator("#content .radarcard", { has: w.page.locator(".rchead b", { hasText: new RegExp(`^${n}(\\s*★)?$`) }) });
Then("the overlap card for {string} has the focus star", async function (n) {
  await this.eventually(async () => { assert.ok(await overlap(this, n).count(), `no overlap card for ${n}`); assert.ok(await overlap(this, n).locator(".fstar").isVisible()); });
});
Then("the overlap card for {string} has no focus star", async function (n) {
  await this.eventually(async () => assert.ok(await overlap(this, n).count(), `no overlap card for ${n}`));
  assert.equal(await overlap(this, n).locator(".fstar").count(), 0);
});
// the star never wraps onto a line of its own: its middle is level with the last line of the text before it
Then("the focus star sits on the same line as the end of the name", async function () {
  const bad = await this.page.evaluate(() => [...document.querySelectorAll("#content .fstar")].filter((s) => s.offsetParent).filter((s) => {
    const r = s.getBoundingClientRect(), range = document.createRange(), prev = s.previousSibling;
    if (!prev) return false;
    range.selectNodeContents(prev); const rects = range.getClientRects(); const last = rects[rects.length - 1];
    if (!last) return false;
    const mid = (r.top + r.bottom) / 2;
    return mid < last.top - 2 || mid > last.bottom + 2;
  }).length);
  assert.equal(bad, 0, `${bad} stars wrapped away from their name`);
});
