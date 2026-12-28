// The list beside a spec: its own Scan code, why a row has no dot, and its scroll bar (SC-17)
const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");
const { loadExample } = require("../support/fakefolder.cjs");

Given("the example folder only, picked as the openspec folder itself", function () {
  this.rootName = "openspec";
  this.files = Object.fromEntries(Object.entries(loadExample()).map(([p, text]) => [p, { text, age: 3 }]));
});
Given("the folder {string} has a spec {string} with {int} requirements", function (folder, cap, n) {
  const reqs = Array.from({ length: n }, (_, i) => `### Requirement: NTE-${String(i + 1).padStart(2, "0")} Note rule number ${i + 1}\nA note SHALL follow rule ${i + 1}.\n`).join("\n");
  this.addFile(`${folder}/openspec/specs/${cap}/spec.md`, `# ${cap} Specification\n\n## Purpose\n\nMade up.\n\n## Requirements\n\n${reqs}`);
});
const scanBtn = (w) => w.page.locator(".toc .tochead [data-scan]");
Then("the side list does not offer {string}", async function (_label) {
  await this.page.waitForSelector(".toc");
  await this.eventually(async () => assert.equal(await scanBtn(this).count(), 0));
});
