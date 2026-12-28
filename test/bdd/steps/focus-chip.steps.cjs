// Steps for focus-chip.feature: the focus in the top bar, its name and its scope switch.
const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

const chip = (w) => w.page.locator("#fchip");
const sw = (w) => w.page.locator("#fchip .fswitch");

Given("the example folder with no change in progress", function () {
  for (const k of Object.keys(this.files)) if (/^changes\/(?!archive\/)/.test(k)) delete this.files[k];
});
Then("the top bar says {string} with no switch", async function (text) {
  await this.eventually(async () => {
    assert.ok(await chip(this).isVisible(), "the chip is always there");
    assert.equal((await chip(this).locator(".fcname .lbl").innerText()).trim(), text);
    assert.equal(await sw(this).count(), 0);
  });
});
Then("the top bar shows the focus {string} with the switch {word}", async function (name, state) {
  await this.eventually(async () => {
    assert.ok(await chip(this).isVisible(), "the chip shows");
    assert.ok((await chip(this).locator(".fcname").getAttribute("title")).includes(name));
    assert.equal(await sw(this).getAttribute("aria-checked"), state === "on" ? "true" : "false");
    assert.equal((await sw(this).innerText()).trim(), state === "on" ? "Scoped" : "All");
  });
});
When("I turn the focus switch {word}", async function (state) {
  assert.equal(await sw(this).getAttribute("aria-checked"), state === "on" ? "false" : "true", "the switch is not already " + state);
  await sw(this).click();
  await this.eventually(async () => assert.equal(await sw(this).getAttribute("aria-checked"), state === "on" ? "true" : "false"));
});
When("I click the focus name in the top bar", async function () { await chip(this).locator(".fcname").click(); });
Then("the menu has no scope control", async function () {
  assert.equal(await this.page.locator("#tree [data-fmode], #content [data-fmode='0']").count(), 0);
});
Then("the focus chip shows its switch but not the name", async function () {
  assert.ok(await sw(this).isVisible());
  assert.equal(await chip(this).locator(".fcname .lbl").isVisible(), false);
  assert.ok(await chip(this).locator(".fcname").isVisible(), "the mark that opens the Focus page stays");
});
Then("the top bar fits on one line", async function () {
  const h = await this.page.locator("header").evaluate((e) => e.getBoundingClientRect().height);
  const tall = await this.page.locator("body > header").evaluate((e) => [...e.children].filter((c) => c.offsetParent && c.getBoundingClientRect().height > 44).map((c) => `${c.id || c.className} ${Math.round(c.getBoundingClientRect().height)}px: ${c.textContent.trim().slice(0, 40)}`));
  assert.ok(h < 60, `header is ${h}px tall; on two lines: ${tall.join("; ")}`);
});
When("I clear the focus", async function () {
  await this.go("/focus");
  await this.page.locator("[data-fpick='none']").click();
});
Then("the focus chip names {string} in full on hover and cuts it on screen", async function (name) {
  const lbl = chip(this).locator(".fcname .lbl");
  assert.ok((await chip(this).locator(".fcname").getAttribute("title")).includes(name));
  assert.ok(await lbl.evaluate((e) => e.scrollWidth > e.clientWidth), "the name is cut with an ellipsis");
});
Then("the focus chip shows the name {string} as text", async function (name) {
  await this.eventually(async () => assert.equal((await chip(this).locator(".fcname .lbl").innerText()).trim(), name));
  assert.equal(await chip(this).locator("img").count(), 0);
  assert.ok((await chip(this).locator(".fcname").getAttribute("title")).includes(name), "the tooltip holds the name as text");
});
