const { Given, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// An editor can leave a CR on its own inside a line, as in "title\r (matrix row 1)".
Given("the spec {string} has a lone carriage return in its first requirement title", function (p) {
  const f = this.files[p];
  assert.ok(f, "no " + p);
  const lines = f.text.split("\n"), i = lines.findIndex((l) => l.startsWith("### Requirement: "));
  lines[i] = lines[i] + "\r (matrix row 1)";
  f.text = lines.join("\n");
});
Then("the spec shows {int} requirements", async function (n) {
  await this.eventually(async () => assert.equal(await this.page.locator("#content section.req").count(), n));
});
Then("the first requirement is named {string}", async function (t) {
  await this.eventually(async () => assert.equal((await this.page.locator("#content section.req h3, #content section.req h2").first().innerText()).replace(/\s+/g, " ").trim(), t));
});
Then("the first requirement has the ID {string}", async function (id) {
  assert.deepEqual(await this.page.locator("#content section.req").first().locator(".ids .id").allInnerTexts(), [id]);
});
Then("the check {string} lists {string}", async function (title, path) {
  const box = this.page.locator("details.check", { has: this.page.locator("summary b", { hasText: title }) });
  await this.eventually(async () => assert.ok((await box.locator("li").allTextContents()).some((t) => t.includes(path)), `${title} does not list ${path}`));
});
Then("the check {string} lists nothing", async function (title) {
  const box = this.page.locator("details.check", { has: this.page.locator("summary b", { hasText: title }) });
  await this.eventually(async () => assert.equal(await box.count(), 1, "no such check"));
  assert.equal(await box.locator("li").count(), 0);
});
Given("the task list {string} reads {string}", function (p, text) {
  this.files[p] = { text: text.replace(/\\r/g, "\r").replace(/\\n/g, "\n"), age: 3 };
});
Then("the page shows {int} task boxes, {int} of them ticked", async function (n, done) {
  await this.eventually(async () => {
    assert.equal(await this.page.locator("#content input[type=checkbox]").count(), n);
    assert.equal(await this.page.locator("#content input[type=checkbox]:checked").count(), done);
  });
});
Then("no task text holds another task", async function () {
  for (const t of await this.page.locator("#content li").allInnerTexts()) assert.ok(!/- \[[ xX]\]/.test(t), t);
});
