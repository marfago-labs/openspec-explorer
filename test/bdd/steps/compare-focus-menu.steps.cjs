const { When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// ----- compare
When("I choose {string} as change {word}", async function (name, side) {
  const sel = this.page.locator(side === "A" ? "#cmpa" : "#cmpb");
  await sel.selectOption({ value: name });
});
Then("change A is {string} and change B is {string}", async function (a, b) {
  await this.eventually(async () => {
    assert.equal(await this.page.locator("#cmpa").inputValue(), a);
    assert.equal(await this.page.locator("#cmpb").inputValue(), b);
  });
});
Then("the comparison table is shown", async function () {
  await this.eventually(async () => assert.ok(await this.page.locator(".cmptab").count()));
});

// ----- focus
When("I focus on {string}", async function (name) {
  await this.page.locator(`[data-fpick="${name}"]`).click();
});
Then("the focus page is about {string}", async function (name) {
  await this.eventually(async () => assert.ok((await this.page.locator("#content h1").innerText()).includes(name)));
});
When("I scope the viewer to the focus", async function () {
  await this.page.locator("#tree [data-fmode='1']").click();
});

// ----- the menu
When("I type {string} in the menu filter", async function (t) { await this.page.fill("#tq", t); });
When("I close the menu section {string}", async function (sec) {
  await this.page.locator(`#tree details[data-sec="${sec}"] > summary`).click();
});
Then("the menu section {string} is {word}", async function (sec, state) {
  await this.eventually(async () => assert.equal(await this.page.locator(`#tree details[data-sec="${sec}"]`).evaluate((d) => d.open), state === "open"));
});
Then("the menu says {string}", async function (t) {
  await this.eventually(async () => assert.ok((await this.page.locator("#tree").innerText()).includes(t)));
});
When("I open the navigation drawer", async function () { await this.page.click("#menu"); });
Then("the navigation drawer is {word}", async function (state) {
  await this.eventually(async () => assert.equal(await this.page.evaluate(() => document.body.classList.contains("navopen")), state === "open"));
});

// ----- counts and hints when the viewer is scoped to the focus
Then("the menu count of {string} is {string}", async function (label, n) {
  await this.eventually(async () => assert.equal(await this.page.locator(`#tree a[data-q="${label.toLowerCase()}"] .n`).innerText(), n));
});
Then("the menu section {string} counts {string}", async function (sec, n) {
  await this.eventually(async () => assert.equal(await this.page.locator(`#tree details[data-sec="${sec}"] > summary .n`).innerText(), n));
});
Then("the menu has no scope hint", async function () {
  assert.equal(await this.page.locator("#tree .scopehint").count(), 0);
});
When("I click the scope hint's link", async function () {
  await this.page.locator("#tree .scopehint a").click();
});
When("I show everything again", async function () {
  await this.page.locator("#tree [data-fmode='0']").click();
});
