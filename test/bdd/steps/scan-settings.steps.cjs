// SC-23 the scan's additions on the Settings Code tab: more that counts as a test, more folders to skip
const { When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

const lines = (s) => s.replace(/\\n/g, "\n");
const fieldOf = (w, label) => w.page.locator("#settings label", { hasText: label }).first();
async function openCodeTab(w) {
  if (await w.page.locator("#settings[hidden]").count()) { await w.page.click("#setbtn"); await w.page.waitForSelector("#settings:not([hidden])"); }
  await w.settingsTab("code");
}
async function fillScan(w, tests, skip) {
  await openCodeTab(w);
  await w.page.fill("#set-scantests", lines(tests));
  await w.page.fill("#set-scanskip", lines(skip));
}

When("I add the test folder {string} in Settings", async function (t) { await openCodeTab(this); await this.page.fill("#set-scantests", lines(t)); });
When("I enter the scan settings tests {string} and skip {string}", async function (t, s) { await fillScan(this, t, s); });
When("I save the scan settings with tests {string} and skip {string}", async function (t, s) {
  await fillScan(this, t, s);
  await this.page.click("#set-save");
  await this.page.waitForSelector("#settings", { state: "hidden" });
});

Then("the Code tab has the fields {string} and {string}", async function (a, b) {
  for (const label of [a, b]) {
    const l = fieldOf(this, label);
    await l.scrollIntoViewIfNeeded();
    assert.ok(await l.isVisible(), `${label} is shown`);
    const id = await l.getAttribute("for");
    assert.ok(await this.page.locator("#" + id).isVisible(), `the box for ${label} is shown`);
  }
});
const shownRule = (w) => w.page.locator("#set-testrule").textContent();
Then("the scan rule shown in Settings names {string}", async function (t) {
  await this.eventually(async () => assert.ok((await shownRule(this)).includes(t), await shownRule(this)));
});
Then("the scan rule shown in Settings does not name {string}", async function (t) {
  await this.eventually(async () => assert.ok(!(await shownRule(this)).includes(t), await shownRule(this)));
});
Then("the field {string} says {string}", async function (label, value) {
  const id = await fieldOf(this, label).getAttribute("for");
  assert.equal(await this.page.inputValue("#" + id), lines(value));
});
Then("the saved scan settings are empty", async function () {
  const s = await this.page.evaluate(() => { try { return JSON.parse(localStorage.getItem("sv-settings") || "{}"); } catch { return {}; } });
  assert.deepEqual([s.scanTests || [], s.scanSkip || []], [[], []]);
});
Then("the Dashboard check {string} explains {string}", async function (title, text) {
  const c = this.page.locator("details.check", { has: this.page.locator("summary b", { hasText: title }) });
  await this.eventually(async () => assert.ok((await c.locator("p.meta").first().textContent()).includes(text)));
});

// ----- responsive
Then("both scan settings fields are visible when scrolled to and fill the dialog's width", async function () {
  const body = await this.page.locator("#settings .setbody").evaluate((el) => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return { left: r.left + parseFloat(cs.paddingLeft), right: r.right - parseFloat(cs.paddingRight) - (el.offsetWidth - el.clientWidth) };
  });
  for (const id of ["#set-scantests", "#set-scanskip"]) {
    const t = this.page.locator(id);
    await t.scrollIntoViewIfNeeded();
    assert.ok(await t.isVisible(), `${id} is shown`);
    const b = await t.boundingBox();
    assert.ok(b.x >= body.left - 1 && b.x + b.width <= body.right + 1, `${id} stays inside the dialog (${b.x}..${b.x + b.width} in ${body.left}..${body.right})`);
    assert.ok(b.width >= body.right - body.left - 2, `${id} fills the dialog's width (${b.width} of ${body.right - body.left})`);
    assert.ok(b.height >= 40, `${id} has room for a few lines`);
  }
});
Then("the Settings dialog does not scroll sideways", async function () {
  const d = await this.page.evaluate(() => {
    const b = document.querySelector("#settings .setbody"), box = document.querySelector("#settings .setbox").getBoundingClientRect();
    return { over: b.scrollWidth - b.clientWidth, left: box.left, right: box.right, w: window.innerWidth };
  });
  assert.ok(d.over <= 0, `the Settings body is ${d.over}px wider than the dialog`);
  assert.ok(d.left >= 0 && d.right <= d.w, `the dialog fits the window (${d.left}..${d.right} of ${d.w})`);
});
Then("the out-of-date notice sits on its own line inside the scan bar", async function () {
  const r = await this.page.evaluate(() => {
    const bar = document.querySelector(".scanbar"), n = bar.querySelector(".scanold"), btn = bar.querySelector("[data-scan]");
    const a = bar.getBoundingClientRect(), b = n.getBoundingClientRect(), c = btn.getBoundingClientRect();
    return { barL: a.left, barR: a.right, l: b.left, r: b.right, top: b.top, btnBottom: c.bottom };
  });
  assert.ok(r.l >= r.barL - 1 && r.r <= r.barR + 1, `the notice stays inside the bar (${r.l}..${r.r} in ${r.barL}..${r.barR})`);
  assert.ok(r.top >= r.btnBottom - 1, "the notice is below the button, on a line of its own");
});
