const { Given, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// FR-01 the Focus count in the menu
Given("the change {string} has {int} tasks, {int} of them done", function (change, total, done) {
  const p = `changes/${change}/tasks.md`;
  assert.ok(this.files[p], `no tasks.md for ${change}`);
  const rows = Array.from({ length: total }, (_, i) => `- [${i < done ? "x" : " "}] ${Math.floor(i / 10) + 1}.${(i % 10) + 1} Task ${i + 1}`);
  this.files[p].text = "## 1. Work\n\n" + rows.join("\n") + "\n";
});
Then("the menu item {string} says {string} when pointed at", async function (label, t) {
  const a = this.page.locator(`#tree .nviews a[data-q="${label.toLowerCase()}"]`);
  await this.eventually(async () => assert.equal(await a.getAttribute("title"), t));
});
Then("the {string} icon in the rail has no badge", async function (label) {
  assert.equal(await this.page.locator(`#tree .nviews a[data-q="${label.toLowerCase()}"] .n`).count(), 0);
});
