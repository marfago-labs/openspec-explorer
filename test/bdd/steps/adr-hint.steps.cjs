const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// AD-HINT an ADR folder set with no ID pattern that reads ADR numbers
const ADR = "ADR[ -]\\d+";
const note = (w) => w.page.locator("#set-adrnote");

Given("the ADR folder setting is empty", async function () {
  await this.page.addInitScript(() => {
    const s = JSON.parse(localStorage.getItem("sv-settings") || "{}");
    s.adrDir = "";
    localStorage.setItem("sv-settings", JSON.stringify(s));
  });
});
Given("no file in the example specs cites an ADR", function () {
  const citing = Object.entries(this.files).filter(([p, f]) => /\/openspec\//.test(p) && /\bADR[ -]?\d/i.test(f.text || ""));
  assert.deepEqual(citing.map(([p]) => p), [], "the example specs must not cite an ADR for this scenario");
});
Then("the saved ID patterns hold the ADR pattern", async function () {
  const ids = await this.page.evaluate(() => JSON.parse(localStorage.getItem("sv-settings") || "{}").ids || []);
  assert.ok(ids.includes(ADR), `saved: ${JSON.stringify(ids)}`);
  assert.equal(ids.filter((x) => x === ADR).length, 1, "added once");
});
Then("{string} on {string} is a link", async function (ref, url) {
  await this.page.evaluate((u) => { location.hash = "#" + u; }, url);
  await this.eventually(async () => assert.ok(await this.page.locator("#content a.ref", { hasText: ref }).count() > 0, `${ref} is not a link`));
});
Then("the Settings say {string}", async function (text) {
  await this.settingsTab("ids");
  await this.eventually(async () => {
    assert.equal(await note(this).isVisible(), true, "the ADR note is hidden");
    assert.ok((await note(this).innerText()).includes(text), `the note says: ${await note(this).innerText()}`);
  });
});
Then("the Settings say nothing about ADR records being off", async function () {
  await this.settingsTab("ids");
  await this.eventually(async () => assert.equal(await note(this).isVisible(), false, `the note says: ${await note(this).innerText()}`));
});
When("I take the ADR pattern out of the ID patterns", async function () {
  await this.settingsTab("ids");
  const v = (await this.page.inputValue("#set-ids")).split("\n").filter((l) => l.trim() !== ADR).join("\n");
  await this.page.fill("#set-ids", v);
});
Then("the ADR note fits the Settings", async function () {
  await this.settingsTab("ids");
  const r = await note(this).evaluate((n) => {
    const b = n.getBoundingClientRect(), box = n.closest(".field").getBoundingClientRect();
    return { visible: b.width > 0, inside: b.left >= box.left - 1 && b.right <= box.right + 1 && b.right <= innerWidth + 1, wraps: n.scrollWidth <= n.clientWidth + 1 };
  });
  assert.deepEqual(r, { visible: true, inside: true, wraps: true });
});
const offered = async (w) => { await w.settingsTab("ids"); return (await w.page.locator("#set-idsugg button").allInnerTexts()).map((t) => t.replace(/^\+\s*/, "").replace(/\s+/g, " ").trim()); };
Then("the ID styles offered to add are {string}", async function (list) {
  assert.deepEqual(await offered(this), list.split(" | "));
});
Then("no ID style is offered to add", async function () {
  assert.deepEqual(await offered(this), []);
  assert.equal(await this.page.locator("#set-idsugg").isVisible(), false, "the empty row takes no room");
});
