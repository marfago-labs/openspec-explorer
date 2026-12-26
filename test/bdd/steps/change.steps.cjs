const { When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

const tabs = (w) => w.page.locator(".ctabs a").evaluateAll((els) => els.map((e) => e.innerText.replace(/\s+/g, " ").trim()));

Then("the tabs are {string}", async function (list) {
  await this.eventually(async () => assert.deepEqual(await tabs(this), list.split(",").map((s) => s.trim())));
});
Then("the active tab is {string}", async function (label) {
  await this.eventually(async () => assert.equal((await this.page.locator(".ctabs a.on").innerText()).replace(/\s+/g, " ").trim(), label));
});
Then("the address ends with {string}", async function (end) {
  await this.eventually(async () => assert.ok((await this.page.url()).endsWith(end), this.page.url()));
});

When("I tick the task {string}", async function (text) {
  await this.page.locator("li.task").filter({ hasText: text }).locator("input[type=checkbox]").click();   // the viewer redraws at once, so wait for no "checked" state
});
Then("only the file {string} was written", async function (file) {
  await this.eventually(async () => {
    const w = await this.writes();
    assert.ok(w.length >= 1, "nothing was written");
    assert.deepEqual([...new Set(w.map((x) => x.path))], [file]);
  });
});
Then("nothing was written", async function () { assert.equal((await this.writes()).length, 0); });
Then("the file {string} contains {string}", async function (file, text) {
  await this.eventually(async () => assert.ok((await this.fileText(file)).includes(text), `${file} does not contain "${text}"`));
});
Then("the file {string} does not contain {string}", async function (file, text) {
  assert.ok(!(await this.fileText(file)).includes(text));
});
Then("the task {string} is ticked", async function (text) {
  await this.eventually(async () => assert.ok(await this.page.locator("li.task").filter({ hasText: text }).locator("input[type=checkbox]").isChecked()));
});
Then("the task {string} cannot be ticked", async function (text) {
  assert.ok(await this.page.locator("li.task").filter({ hasText: text }).locator("input[type=checkbox]").isDisabled());
});

// ----- archive readiness and stages
Then("the checklist says {string}", async function (t) {
  await this.eventually(async () => assert.ok((await this.page.locator(".rdy h2").innerText()).replace(/\s+/g, " ").includes(t)));
});
Then("the check {string} is open", async function (label) {
  await this.eventually(async () => assert.ok(await this.page.locator(".rdy li.bad").filter({ hasText: label }).count(), `"${label}" is not open`));
});
Then("the check {string} is done", async function (label) {
  await this.eventually(async () => assert.ok(await this.page.locator(".rdy li.ok").filter({ hasText: label }).count(), `"${label}" is not done`));
});
Then("the checklist has the note {string}", async function (t) {
  await this.eventually(async () => assert.ok((await this.page.locator(".rdy li.note").innerText()).includes(t)));
});
Then("there is no archive checklist", async function () {
  await this.page.waitForTimeout(200);
  assert.equal(await this.page.locator(".rdy").count(), 0);
});
Then("the current stage is {string}", async function (stage) {
  await this.eventually(async () => assert.equal((await this.page.locator(".stages .now").innerText()).replace(/[^A-Za-z ]/g, "").trim(), stage));
});
Then("the pipeline column {string} holds {string}", async function (col, name) {
  await this.eventually(async () => {
    const lane = this.page.locator(".lane").filter({ hasText: col }).first();
    assert.ok((await lane.innerText()).includes(name), `${name} is not in ${col}`);
  });
});
Then("the pipeline column {string} does not hold {string}", async function (col, name) {
  await this.page.waitForTimeout(200);
  const lane = this.page.locator(".lane").filter({ hasText: col }).first();
  assert.ok(!(await lane.innerText()).includes(name));
});
Then("the spec {string} of the change is labelled {string}", async function (spec, label) {
  await this.eventually(async () => {
    const row = this.page.locator(".srow").filter({ hasText: spec }).first();
    assert.ok((await row.locator(".sstate").innerText()).includes(label));
  });
});

When("I click the spec heading {string}", async function (cap) {
  await this.page.locator("#content h3 a.caplink").filter({ hasText: cap }).click();
});

// the colour of the bar beside each task on the Tasks tab, against the page's own green and red
Then(/^(\d+) tasks? (?:is|are) marked done and (\d+) (?:is|are) marked not done$/, async function (done, open) {
  await this.eventually(async () => {
    const got = await this.page.evaluate(() => {
      const probe = (v) => { const e = document.createElement("i"); e.style.color = `var(${v})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
      const ok = probe("--ok-ink"), bad = probe("--bad-ink"), n = { ok: 0, bad: 0 };
      for (const li of document.querySelectorAll("#content ul.tasks.marked li.task")) {
        const c = getComputedStyle(li).borderLeftColor; if (c === ok) n.ok++; else if (c === bad) n.bad++;
      }
      return n;
    });
    assert.deepEqual(got, { ok: Number(done), bad: Number(open) });
  });
});
Then("no open check reads {string}", async function (label) {
  assert.equal(await this.page.locator(".rdy li.bad").filter({ hasText: label }).count(), 0);
});
