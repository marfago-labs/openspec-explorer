const { When, Then, Given } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

const width = (page) => page.evaluate(() => { const r = document.getElementById("tree").getBoundingClientRect(); return r.right > 1 ? r.width : 0; });

When("I click the menu button", async function () { await this.page.locator("#menu").click(); });
When("I press the key {string}", async function (k) { await this.page.locator("body").press(k); });
When("I click the {string} icon in the rail", async function (t) { await this.page.locator(`#tree summary[title="${t}"], #tree .nviews a[data-q="${t.toLowerCase()}"]`).first().click(); });
When("I click the menu item {string}", async function (name) { await this.page.locator(`#tree a[data-q="${name.toLowerCase()}"]`).first().click(); });
Given("the window is {int} pixels wide", async function (w) { await this.page.setViewportSize({ width: w, height: 800 }); });

Then("the menu on the left is a rail of icons", async function () {
  await this.eventually(async () => { const w = await width(this.page); assert.ok(w > 30 && w < 80, `the menu is ${w}px wide`); });
  assert.equal(await this.page.locator("#tree .lab:visible").count(), 0, "labels still show");
  if (await this.page.locator("#tree .nviews").count()) assert.ok(await this.page.locator("#tree .nviews a .ic:visible").count() >= 5, "the icons are gone");   // none before a folder is open
});
Then("the menu on the left is at full width", async function () {
  await this.eventually(async () => { const w = await width(this.page); assert.ok(w > 200, `the menu is ${w}px wide`); });
  if (await this.page.locator("#tree .nviews").count()) assert.ok(await this.page.locator("#tree .lab:visible").count() > 5, "the labels do not show");
});
Then("the menu on the left slides in at full width", async function () {
  await this.eventually(async () => { const w = await width(this.page); assert.ok(w > 200, `the menu is ${w}px wide`); });
});
Then("the rail shows the count {string} with no label next to it", async function (n) {
  const a = this.page.locator("#tree .nviews a", { has: this.page.locator(".n", { hasText: new RegExp(`^${n}$`) }) }).first();
  assert.ok(await a.locator(".n").isVisible(), `no count ${n}`);
  assert.ok(!(await a.locator(".lab").isVisible()), "its label shows");
  assert.ok(await a.getAttribute("title"), "no tooltip says what it is");
});
Then("the rail marks the section {string}", async function (k) {
  await this.eventually(async () => {
    const [on, off] = await this.page.evaluate((k) => [...document.querySelectorAll("#tree details.nsec > summary")].reduce((acc, s) => {
      const bg = getComputedStyle(s).backgroundColor; (s.parentElement.dataset.sec === k ? acc[0] : acc[1]).push(bg); return acc; }, [[], []]), k);
    assert.ok(on.length && !off.includes(on[0]), `section ${k} looks like the others: ${on} vs ${off}`);
  });
});
Then("the menu button says {string}", async function (t) { await this.eventually(async () => assert.equal(await this.page.locator("#menu").getAttribute("aria-label"), t)); });   // a resize reaches the page a moment later
Then("the menu button's tooltip is {string}", async function (t) { await this.eventually(async () => assert.equal(await this.page.locator("#menu").getAttribute("title"), t)); });
Then("the menu button is marked {word}", async function (s) { await this.eventually(async () => assert.equal(await this.page.locator("#menu").getAttribute("aria-expanded"), String(s === "expanded"))); });
Then("every icon in the rail has a tooltip", async function () {
  const items = await this.page.locator("#tree .nviews a:visible, #tree details.nsec > summary:visible").evaluateAll((els) => els.map((e) => [e.getAttribute("title") || "", e.querySelector(".ic") ? 1 : 0]));
  assert.ok(items.length >= 10, `only ${items.length} icons`);
  for (const [title, ic] of items) { assert.ok(title.trim(), "an icon has no tooltip"); assert.equal(ic, 1, `${title} has no icon`); }
});
Then("the {string} icon in the rail has its count {string}", async function (t, n) {
  const badge = this.page.locator(`#tree summary[title="${t}"] .n`);
  assert.ok(await badge.isVisible(), "no badge"); assert.equal((await badge.innerText()).trim(), n);
});
Then("the menu filter holds {string}", async function (t) { assert.equal(await this.page.inputValue("#tq"), t); });
Then("the menu shows its labels", async function () { assert.ok(await this.page.locator("#tree .lab:visible").count() > 5, "the labels do not show"); });
Then("the menu on the left is out of sight", async function () { await this.eventually(async () => assert.equal(await width(this.page), 0)); });
Then("the menu on the left keeps its full width", async function () {
  await this.page.waitForTimeout(200);
  const w = await width(this.page); assert.ok(w > 200, `the menu is ${w}px wide`);
});
Then("the shortcut list says {string}", async function (t) { await this.eventually(async () => assert.ok((await this.page.locator("#help").innerText()).includes(t))); });
Given("the window is {int} by {int} pixels", async function (w, h) { await this.page.setViewportSize({ width: w, height: h }); });
When("I click the scrim", async function () {
  const vw = this.page.viewportSize().width;
  await this.page.mouse.click(vw - 10, 300);   // the strip of page the slide-in leaves uncovered
});
Then("the scrim is {word}", async function (state) {
  await this.eventually(async () => assert.equal(await this.page.locator("#scrim").isVisible(), state === "shown"));
});
Then("the menu button is shown", async function () { assert.ok(await this.page.locator("#menu").isVisible()); });
Then("the menu on the left is at most {int} percent of the window wide", async function (pct) {
  await this.eventually(async () => {
    const w = await width(this.page), vw = this.page.viewportSize().width;
    assert.ok(w > 0 && w <= vw * pct / 100 + 1, `the menu is ${w}px of ${vw}px`);
  });
});
Given("I note how wide the page area is", async function () { this.mainWidth = await this.page.locator("#main").evaluate((m) => m.getBoundingClientRect().width); });
Then("the page area is at least {int} pixels wider", async function (d) {
  await this.eventually(async () => {
    const now = await this.page.locator("#main").evaluate((m) => m.getBoundingClientRect().width);
    assert.ok(now - this.mainWidth >= d, `the page area grew from ${this.mainWidth}px to ${now}px`);
  });
});
Then("the menu scrolls up and down but not sideways", async function () {
  const m = await this.page.locator("#tree").evaluate((t) => ({ sw: t.scrollWidth, cw: t.clientWidth, sh: t.scrollHeight, ch: t.clientHeight, ox: getComputedStyle(t).overflowX }));
  assert.ok(m.sh > m.ch, `nothing to scroll: ${m.sh} <= ${m.ch}`);
  assert.ok(m.sw <= m.cw, `the rail scrolls sideways: ${m.sw} > ${m.cw}`);
  assert.equal(m.ox, "hidden");
});
Then("every badge in the rail stays inside it", async function () {
  const out = await this.page.evaluate(() => {
    const t = document.getElementById("tree").getBoundingClientRect();
    return [...document.querySelectorAll("#tree .n")].filter((n) => n.offsetParent).map((n) => n.getBoundingClientRect()).filter((r) => r.left < t.left - 0.5 || r.right > t.right + 0.5).length;
  });
  assert.equal(out, 0, `${out} badges stick out of the rail`);
});
Then("the {string} icon in the rail has the badge {string}", async function (t, n) {
  const badge = this.page.locator(`#tree .nviews a[data-q="${t.toLowerCase()}"] .n`);
  await this.eventually(async () => { assert.ok(await badge.isVisible(), "no badge"); assert.equal((await badge.innerText()).trim(), n); });
});
When("I move the mouse away from the cards", async function () { await this.page.waitForSelector("#reqlist .req"); await this.page.mouse.move(2, 2); });   // the focus stays where it is
Then("the tools of the first card are {word}", async function (state) {
  await this.page.waitForTimeout(250);   // the tools fade in and out over .15s: read them once that is over
  await this.eventually(async () => {
    const o = await this.page.locator("#reqlist .req .tools").first().evaluate((t) => Number(getComputedStyle(t).opacity));
    assert.equal(o > 0.5, state === "shown", `opacity ${o}`);
  });
});
const cardOf = (w, id) => w.page.locator("#reqlist section.req", { has: w.page.locator(".ids .id", { hasText: new RegExp(`^${id}$`) }) }).first();
Then("the tools of the card {string} are {word}", async function (id, state) {
  await this.page.waitForTimeout(250);   // the tools fade in and out over .15s: read them once that is over
  await this.eventually(async () => {
    const o = await cardOf(this, id).locator(".tools").evaluate((t) => Number(getComputedStyle(t).opacity));
    assert.equal(o > 0.5, state === "shown", `opacity ${o}`);
  });
});
When("I point at the card {string}", async function (id) { await cardOf(this, id).locator("h3").hover(); });
When("I click {string} on the card {string}", async function (label, id) {
  await this.page.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await cardOf(this, id).locator(".tools button", { hasText: label }).click();
});
When("I press Tab until {string} of the card {string} has the focus", async function (label, id) {
  const target = cardOf(this, id).locator(".tools button", { hasText: label });
  for (let i = 0; i < 80; i++) {
    if (await target.evaluate((b) => b === document.activeElement)) return;
    await this.page.keyboard.press("Tab");
  }
  assert.fail(`Tab never reached ${label}`);
});
