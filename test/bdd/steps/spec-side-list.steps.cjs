const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

Given("the spec {string} has {int} more requirements", function (p, n) {
  const f = this.files[p];
  assert.ok(f, "no " + p);
  const more = Array.from({ length: n }, (_, i) => `### Requirement: ACC-${String(5 + i).padStart(2, "0")} Extra rule ${i + 1}\nThe system SHALL keep rule ${i + 1}.\n\n#### Scenario: Rule ${i + 1}\n- **GIVEN** a\n- **WHEN** b\n- **THEN** c\n`);
  f.text = f.text.replace(/\s*$/, "\n\n") + more.join("\n");
});
const marked = (page) => page.locator(".toc a.cur .id").allInnerTexts();
Then("the side list marks {string}", async function (id) {
  await this.eventually(async () => assert.deepEqual(await marked(this.page), [id]));
});
When("I scroll the spec to the bottom", async function () {
  await this.page.evaluate(() => { const m = document.querySelector("main"); m.style.scrollBehavior = "auto"; m.scrollTop = m.scrollHeight; });
});
When("I pick {string} in the side list", async function (id) {
  await this.page.locator(".toc a", { has: this.page.locator(".id", { hasText: new RegExp("^" + id + "$") }) }).click();
  // the smooth scroll ends: the position stops changing
  await this.page.waitForFunction(() => new Promise((res) => { const m = document.querySelector("main"), a = m.scrollTop; setTimeout(() => res(m.scrollTop === a), 150); }));
});
Then("the requirement {string} is on screen", async function (id) {
  const card = this.page.locator("#reqlist section.req", { has: this.page.locator(".ids .id", { hasText: new RegExp("^" + id + "$") }) });
  await this.eventually(async () => assert.ok(await card.isVisible() && (await card.boundingBox()).y < (this.page.viewportSize().height)));
});
When("I scroll the spec to the top by hand", async function () {
  const box = await this.page.locator("main").boundingBox();
  await this.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  // wheel until the page is at the top: smooth scrolling can take a moment, and a wheel during it must still count
  for (let i = 0; i < 40; i++) {
    await this.page.mouse.wheel(0, -2000);
    await this.page.waitForTimeout(100);
    if (await this.page.evaluate(() => document.querySelector("main").scrollTop === 0)) break;
  }
  await this.page.waitForFunction(() => document.querySelector("main").scrollTop === 0);
});
When("I press the key {string} to move on", async function (k) {
  await this.page.locator("main").focus().catch(() => {});
  await this.page.keyboard.press(k);
  await this.page.waitForTimeout(800);
});
