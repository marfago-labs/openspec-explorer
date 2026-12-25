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
