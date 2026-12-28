// SC-24 the one Scan code, in the top bar
const { When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

Then("the top bar has no Scan code", async function () {
  await this.page.waitForTimeout(200);
  assert.equal(await this.page.locator("#scan").isVisible(), false);
});
Then("its tooltip says {string}", async function (t) {
  await this.eventually(async () => { const got = await this.page.locator("#scan").getAttribute("title"); assert.ok(got.includes(t), got); });
});
Then("its tooltip starts with {string}", async function (t) {
  await this.eventually(async () => { const got = await this.page.locator("#scan").getAttribute("title"); assert.ok(got.startsWith(t), got); });
});
Then("the page has no Scan code of its own", async function () {
  await this.page.waitForTimeout(150);
  assert.equal(await this.page.locator("#content [data-scan], #content button", { hasText: /^\s*Scan (code|again)\s*$/ }).count(), 0);
});
When("I start a slow scan", async function () {
  await this.page.evaluate(() => { window.__readDelay = 80; });
  await this.page.locator("#scan").click();
});
When("the scan ends", async function () {
  await this.page.evaluate(() => { window.__readDelay = 0; });
  await this.page.locator("#busy").waitFor({ state: "hidden", timeout: 20000 }).catch(() => {});
});
Then("the Scan code button reads {string} and is off", async function (label) {
  await this.eventually(async () => { assert.equal((await this.page.locator("#scan .lbl").textContent()).trim(), label); assert.equal(await this.page.locator("#scan").getAttribute("aria-disabled"), "true"); });
});
When("I press the switched-off Scan code", async function () { await this.page.locator("#scan").click({ force: true }); });   // aria-disabled: Playwright waits for it to be enabled, a person can still press it
Then("nothing was scanned", async function () {
  await this.page.waitForTimeout(200);
  assert.ok(!(await this.page.evaluate(() => window.__reads || [])).some((p) => /\.py$|src\//.test(p)));
  assert.equal((await this.page.locator("#scan .lbl").textContent()).trim(), "Scan code");
});
When("I fill {string} with {string}", async function (label, value) {
  const id = await this.page.locator("#settings label", { hasText: label }).first().getAttribute("for");
  await this.page.fill("#" + id, value);
});
Then("the button shows the out-of-date dot", async function () {
  await this.eventually(async () => assert.ok(await this.page.locator("#scan .scandot").isVisible()));
});
Then("the button shows no out-of-date dot", async function () {
  await this.eventually(async () => assert.equal(await this.page.locator("#scan .scandot").isVisible(), false));
});
When("I put the focus on Scan code and press Enter", async function () {
  await this.page.focus("#scan");
  await this.page.keyboard.press("Enter");
  await this.page.locator("#busy").waitFor({ state: "hidden", timeout: 15000 }).catch(() => {});
});
Then(/^the Scan code button (shows|does not show) its label$/, async function (shows) {
  await this.eventually(async () => assert.equal(await this.page.locator("#scan .lbl").isVisible(), shows === "shows"));
});
Then("the Scan code button sits inside the top bar", async function () {
  const b = await this.page.evaluate(() => { const h = document.querySelector("body > header").getBoundingClientRect(), s = document.getElementById("scan").getBoundingClientRect(); return { h, s: { left: s.left, right: s.right, top: s.top, bottom: s.bottom, w: s.width } }; });
  assert.ok(b.s.w > 20, `squeezed to ${b.s.w}px`);
  assert.ok(b.s.left >= b.h.left && b.s.right <= b.h.right && b.s.top >= b.h.top && b.s.bottom <= b.h.bottom, JSON.stringify(b));
});

// About 35px more over the whole top bar: more than the 17 to 21px by which Linux's fonts overflowed it in CI
When("the top bar's words are drawn wider, as some systems draw them", async function () {
  await this.page.addStyleTag({ content: "header, header * { letter-spacing: .04em !important; }" });
  await this.page.waitForTimeout(100);
});
Then("nothing in the top bar spills out of it", async function () {
  const out = await this.page.evaluate(() => {
    const h = document.querySelector("header"), r = h.getBoundingClientRect();
    return [...h.children].filter((k) => k.offsetParent !== null).filter((k) => { const b = k.getBoundingClientRect(); return b.right > r.right + 1 || b.left < r.left - 1 || b.top > r.top + 20; })
      .map((k) => k.id || k.className);
  });
  const all = await this.page.evaluate(() => [...document.querySelector("header").children].filter((k) => k.offsetParent !== null).map((k) => `${k.id || k.className}:${Math.round(k.getBoundingClientRect().width)}`).join(" ") + ` in ${innerWidth}px`);
  assert.deepEqual(out, [], `these spill out of the top bar or drop below its row; the top bar holds ${all}`);
});
