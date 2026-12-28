const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// PL-01 PL-02 PL-03 the Pipeline's folded cards, the archive lane's older cards and a big change's specs
Given("the folder {string} has {int} more archived change(s)", function (folder, n) {
  for (let i = 1; i <= n; i++) {   // older than the example's archive: 2026-11-01 is the oldest
    const name = `2026-11-${String(i).padStart(2, "0")}-old-work-${i}`, dir = `${folder}/openspec/changes/archive/${name}`;
    this.addFile(`${dir}/proposal.md`, `## Why\nOld work number ${i}.\n`);
    this.addFile(`${dir}/tasks.md`, "## 1. Work\n- [x] 1.1 done\n");
    this.addFile(`${dir}/specs/old-spec-${i}/spec.md`, `## ADDED Requirements\n### Requirement: OLD-${i} Old thing\nIt SHALL be old.\n\n#### Scenario: Old\n- **WHEN** read\n- **THEN** it is there\n`);
  }
});
Given("the folder {string} also has the change {string} that drafts {int} specs", function (folder, change, n) {
  const dir = `${folder}/openspec/changes/${change}`;
  this.addFile(`${dir}/proposal.md`, "## Why\nA change that touches many specs.\n");
  this.addFile(`${dir}/tasks.md`, "## 1. Work\n- [x] 1.1 one thing\n- [ ] 1.2 another\n");
  for (let i = 1; i <= n; i++) this.addFile(`${dir}/specs/part-${i}/spec.md`, `## ADDED Requirements\n### Requirement: PRT-${i} Part ${i}\nIt SHALL be part ${i}.\n\n#### Scenario: Part\n- **WHEN** read\n- **THEN** it is there\n`);
});

const card = (w, name) => w.page.locator(`#content .card.pc[data-go="/c/${encodeURIComponent(name)}"]`);
const lane = (w, col) => w.page.locator("#content .lane", { has: w.page.locator("h2", { hasText: col }) });
const visibleText = (loc) => loc.evaluate((el) => el.innerText);
async function hasButton(loc, label, open) {
  const b = loc.locator(":scope > .ptog");
  assert.equal(await b.count(), 1, "one button");
  assert.equal((await b.innerText()).trim(), label);
  assert.equal(await b.getAttribute("aria-expanded"), String(open));
  const target = await b.getAttribute("aria-controls");
  assert.equal(await loc.page().locator("#" + target).isVisible(), open, "what the button names is shown when it says open");
}

Then("the card {string} says {string}", async function (name, text) {
  await this.eventually(async () => assert.equal((await card(this, name).locator(".psum").innerText()).trim(), text));
});
Then("the card {string} shows {string}", async function (name, text) {
  await this.eventually(async () => assert.ok((await visibleText(card(this, name))).includes(text), await visibleText(card(this, name))));
});
Then("the card {string} does not show {string}", async function (name, text) {
  await this.eventually(async () => assert.ok(!(await visibleText(card(this, name))).includes(text), await visibleText(card(this, name))));
});
Then("the card {string} has the button {string}, closed", async function (name, label) { await hasButton(card(this, name), label, false); });
Then("the card {string} has the button {string}, open", async function (name, label) { await hasButton(card(this, name), label, true); });
Then("the card {string} has no button", async function (name) {
  await card(this, name).waitFor();
  assert.equal(await card(this, name).locator(".ptog").count(), 0);
});
When("I press {string} on the card {string}", async function (label, name) {
  await card(this, name).locator(".ptog", { hasText: label }).click();
});
When("I click the name on the card {string}", async function (name) { await card(this, name).locator("h3").click(); });
Then("the address is {string}", async function (url) {
  await this.page.waitForTimeout(150);
  await this.eventually(async () => assert.equal(await this.page.evaluate(() => decodeURIComponent(location.hash.slice(1))), url));
});

const shownCards = (w, col) => lane(w, col).locator(".card.pc").evaluateAll((cs) => cs.filter((c) => c.offsetParent !== null).map((c) => c.querySelector("h3").textContent.trim()));
Then("the column {string} counts {int} and shows {int} cards, newest first from {string}", async function (col, total, n, first) {
  await this.eventually(async () => {
    assert.equal((await lane(this, col).locator("h2 .n").innerText()).trim(), String(total));
    const names = await shownCards(this, col);
    assert.equal(names.length, n, names.join(", "));
    assert.equal(names[0], first);
    assert.deepEqual([...names].sort().reverse(), names, "newest first");
  });
});
Then("the column {string} shows {int} cards", async function (col, n) {
  await this.eventually(async () => assert.equal((await shownCards(this, col)).length, n));
});
When("I press {string} in the column {string}", async function (label, col) {
  await lane(this, col).locator(":scope > .ptog", { hasText: label }).click();
});
Then("the column {string} has the button {string}, open", async function (col, label) { await hasButton(lane(this, col), label, true); });
Then("the column {string} has no lane button", async function (col) {
  assert.equal(await lane(this, col).locator(":scope > .ptog").count(), 0);
});

const specNames = (w, name) => card(w, name).locator(".srow .sname").evaluateAll((s) => s.filter((x) => x.offsetParent !== null).map((x) => x.textContent.trim()));
Then("the card {string} lists {int} specs", async function (name, n) {
  await this.eventually(async () => assert.equal((await specNames(this, name)).length, n));
});
Then("the card {string} lists {int} specs, in order", async function (name, n) {
  await this.eventually(async () => assert.deepEqual(await specNames(this, name), Array.from({ length: n }, (_, i) => `part-${i + 1}`)));
});

When("I move the keyboard focus to {string} on the card {string}", async function (label, name) {
  await card(this, name).locator(".ptog", { hasText: label }).focus();
});
When("I press {string} on the keyboard", async function (key) { await this.page.keyboard.press(key); });

When("I open every Pipeline button", async function () {
  // the lane's button first shows the older cards, whose own buttons are then pressed too
  for (let i = 0; i < 50; i++) {
    const closed = this.page.locator('#content .ptog[aria-expanded="false"]:visible');
    if (!(await closed.count())) break;
    await closed.first().click();
  }
  assert.equal(await this.page.locator('#content .ptog[aria-expanded="false"]').count(), 0);
});
Then("every Pipeline button sits inside its card or column", async function () {
  const bad = await this.page.evaluate(() => [...document.querySelectorAll("#content .ptog")].filter((b) => b.offsetParent !== null).filter((b) => {
    const r = b.getBoundingClientRect(), box = b.parentElement.getBoundingClientRect();
    return r.width === 0 || r.left < box.left - 1 || r.right > box.right + 1 || r.right > innerWidth + 1 || r.height < 24;
  }).map((b) => b.textContent));
  assert.deepEqual(bad, []);
});
