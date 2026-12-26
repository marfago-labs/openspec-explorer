const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// ----- settings
When("I open the settings", async function () { await this.page.click("#setbtn"); await this.page.waitForSelector("#settings:not([hidden])"); });
When("I set the quiet days to {string}", async function (n) { await this.settingsTab("changes"); await this.page.fill("#set-stale", n); });
When("I clear the requirement ID patterns", async function () { await this.settingsTab("ids"); await this.page.fill("#set-ids", ""); });
When("I enter the requirement ID pattern {string}", async function (p) { await this.settingsTab("ids"); await this.page.fill("#set-ids", p); });
When("I save the settings", async function () { await this.page.click("#set-save"); });
Then("the settings dialog is open", async function () { assert.ok(await this.page.locator("#settings:not([hidden])").count()); });
Then("the settings dialog says {string}", async function (t) {
  await this.eventually(async () => assert.ok((await this.page.locator("#set-err").innerText()).toLowerCase().includes(t.toLowerCase())));
});
Then("requirements show the ID tag {string}", async function (id) {
  await this.eventually(async () => assert.ok(await this.page.locator("#content .id").filter({ hasText: id }).count()));
});
Then("requirements show no ID tags", async function () {
  await this.page.waitForTimeout(200);
  assert.equal(await this.page.locator("#content .req .id").count(), 0);
});

// ----- the quiet row on the overview
Then("the quiet row names {string}", async function (name) {
  await this.eventually(async () => assert.ok((await this.page.locator(".quietbar").innerText()).includes(name)));
});
Then("the quiet row says {string}", async function (t) {
  await this.eventually(async () => assert.ok((await this.page.locator(".quietbar").innerText()).includes(t)));
});
Then("there is no quiet row", async function () {
  await this.page.waitForTimeout(200);
  assert.equal(await this.page.locator(".quietbar").count(), 0);
});

// ----- editing one requirement
When("I edit the requirement {string}", async function (title) {
  await this.page.locator("section.req").filter({ hasText: title }).locator("[data-edit]").click();
});
When("I change the requirement title to {string}", async function (t) { await this.page.fill(".editform .rt", t); });
When("I save the requirement", async function () { await this.page.click(".editform .savereq"); });
Then("the requirement {string} is listed", async function (t) {
  await this.eventually(async () => assert.ok(await this.page.locator("section.req h3").filter({ hasText: t }).count()));
});
Then("the written file keeps its other requirements unchanged", async function () {
  const w = await this.writes();
  assert.equal(w.length, 1);
  const before = this.files[w[0].path].text, after = w[0].text;
  const blocks = (s) => s.split(/^### Requirement:/m).slice(1).map((b) => b.trim());
  const b = blocks(before), a = blocks(after);
  assert.equal(a.length, b.length);
  assert.equal(a.filter((x, i) => x !== b[i]).length, 1, "more than one requirement changed");
});

// ----- code search link
When("I enter the code search link {string}", async function (t) { await this.settingsTab("code"); await this.page.fill("#set-code", t); });
Given("I have saved the code search link {string}", async function (t) {
  await this.page.click("#setbtn"); await this.page.waitForSelector("#settings:not([hidden])");
  await this.settingsTab("code"); await this.page.fill("#set-code", t); await this.page.click("#set-save");
  await this.page.waitForSelector("#settings", { state: "hidden" });
});
Then("the code search link field says {string}", async function (t) { assert.equal(await this.page.inputValue("#set-code"), t); });
Then("no ID tag has a code search icon", async function () {
  await this.page.waitForSelector("#content .id");
  assert.equal(await this.page.locator("#content a.codelink").count(), 0);
});
Then("the ID {string} has a code search icon that opens {string} in a new tab", async function (id, url) {
  const a = this.page.locator("#content .req .ids .id", { hasText: id }).first().locator("xpath=following-sibling::a[1]");
  await a.waitFor({ timeout: 5000 });
  assert.equal(await a.getAttribute("class"), "codelink");
  assert.equal(await a.getAttribute("href"), url);
  assert.equal(await a.getAttribute("target"), "_blank");
});
Then("the icon is safe to open: it has rel {string}", async function (rel) {
  assert.equal(await this.page.locator("#content a.codelink").first().getAttribute("rel"), rel);
});
When("I click the code search icon of {string}", async function (id) {
  await this.page.context().route("https://example.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "ok" }));
  this.popup = this.page.waitForEvent("popup");
  await this.page.locator("#rqbody .id", { hasText: id }).first().locator("xpath=following-sibling::a[1]").click();
});
Then("a new tab opens at {string}", async function (url) { const p = await this.popup; assert.equal(p.url(), url); });
Then("the page is still {string}", async function (hash) { assert.equal(await this.page.evaluate(() => location.hash), hash); });
When("I click the code search icon on the card of {string}", async function (id) {
  await this.page.context().route("https://example.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "ok" }));
  this.popup = this.page.waitForEvent("popup");
  await this.page.locator("#content .req .ids .id", { hasText: id }).first().locator("xpath=following-sibling::a[1]").click();
});

When("I print the requirement {string}", async function (id) {
  await this.page.evaluate(() => { window.print = () => { window.__printed = true; }; });
  const card = this.page.locator("#content section.req", { has: this.page.locator(".ids .id", { hasText: id }) }).first();
  await card.locator("[data-print]").click();
  await this.page.waitForFunction(() => window.__printed === true);
});
Then("the printed sheet shows the ID {string} without a search icon", async function (id) {
  assert.ok(await this.page.locator("#printarea .id", { hasText: id }).count());
  assert.equal(await this.page.locator("#printarea a.codelink").count(), 0);
});
const { AGENT_RULE: RULE, ID_RULE } = require("../../../app/js/logic.js");
Then("the settings show the agent instruction", async function () { await this.settingsTab("code"); assert.equal(await this.page.locator("#set-rule").innerText(), RULE); });
When("I copy the agent instruction", async function () {
  await this.page.evaluate(() => { window.__clip = null; Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { window.__clip = t; } } }); });
  await this.settingsTab("code"); await this.page.click("#set-copyrule");
});
When("I copy the ID instruction", async function () {
  await this.page.evaluate(() => { window.__clip = null; Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { window.__clip = t; } } }); });
  await this.settingsTab("code"); await this.page.click("#set-copyidrule");
});
Then("the settings show the ID instruction", async function () { await this.settingsTab("code"); assert.equal(await this.page.locator("#set-idrule").innerText(), ID_RULE); });
Then("the clipboard holds the ID instruction", async function () {
  await this.page.waitForFunction(() => window.__clip !== null);
  assert.equal(await this.page.evaluate(() => window.__clip), ID_RULE);
  await this.eventually(async () => assert.equal(await this.page.locator("#set-copyidrule").innerText(), "Copied"));
  assert.equal(await this.page.locator("#set-copyrule").innerText(), "Copy", "only the pressed button changes");
});
Then("the clipboard holds the agent instruction", async function () {
  await this.page.waitForFunction(() => window.__clip !== null);
  assert.equal(await this.page.evaluate(() => window.__clip), RULE);
  await this.eventually(async () => assert.equal(await this.page.locator("#set-copyrule").innerText(), "Copied"));
});

// ----- the tabs of the Settings dialog
const shownTabs = (w) => w.page.locator("#settabs [data-settab]:visible").allInnerTexts();
Then("the settings tabs are {string}", async function (list) {
  assert.deepEqual((await shownTabs(this)).map((s) => s.trim()), list.split(",").map((s) => s.trim()));
});
When("I open the settings tab {string}", async function (label) {
  await this.page.locator("#settabs [data-settab]", { hasText: label }).click();
});
Then("the settings tab {string} is shown", async function (label) {
  await this.eventually(async () => {
    assert.equal((await this.page.locator("#settabs [aria-selected=true]").innerText()).trim(), label);
    const panels = await this.page.locator("#settings [data-settab-panel]:visible").count();
    assert.equal(panels, 1, "exactly one tab's fields are shown");
  });
});
Then("the field {string} is not visible", async function (label) {
  assert.equal(await this.page.locator("#settings label", { hasText: label }).isVisible(), false);
});
// a short window must not squeeze the tab bar: every tab is drawn whole, its underline below its label
Then("every settings tab is drawn whole", async function () {
  const b = await this.page.locator("#settabs").evaluate((el) => {
    const bar = el.getBoundingClientRect();
    return { bar: bar.height, tabs: [...el.querySelectorAll("[data-settab]")].filter((t) => t.offsetParent).map((t) => ({ name: t.textContent, h: t.getBoundingClientRect().height, bottom: t.getBoundingClientRect().bottom - bar.top })) };
  });
  for (const t of b.tabs) assert.ok(t.bottom <= b.bar + 0.5, `"${t.name}" is cut off: ${t.h}px tall, the tab bar ${b.bar}px`);
  const save = await this.page.locator("#set-save").evaluate((el) => { const r = el.getBoundingClientRect(), box = el.closest(".setbox").getBoundingClientRect(); return { bottom: r.bottom, box: box.bottom, h: innerHeight }; });
  assert.ok(save.bottom <= save.box + 0.5 && save.bottom <= save.h, `Save is cut off: its bottom at ${save.bottom}, the dialog ends at ${save.box}`);
});
Then("the settings tabs fit without a scroll bar", async function () {
  const box = await this.page.locator("#settabs").evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight, sw: el.scrollWidth, cw: el.clientWidth }));
  assert.ok(box.sh <= box.ch, `the tab bar overflows downwards (${box.sh} > ${box.ch}), which shows a scroll bar`);
  assert.ok(box.sw <= box.cw, `the tabs do not fit across (${box.sw} > ${box.cw})`);
});
