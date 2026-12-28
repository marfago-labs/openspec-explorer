const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// ----- folder and storage set-up (before the viewer opens)
Given("the requirement {string} of {string} is renamed to {string}", function (from, path, to) {
  const f = this.files[path];
  assert.ok(f && f.text.includes("Requirement: " + from), `no requirement "${from}" in ${path}`);
  f.text = f.text.replace("Requirement: " + from, "Requirement: " + to);
});
Given("the browser already holds the code search link {string}", async function (t) {
  await this.page.addInitScript((v) => {
    const s = JSON.parse(localStorage.getItem("sv-settings") || "{}"); s.codeSearch = v; localStorage.setItem("sv-settings", JSON.stringify(s));
  }, t);
});

// ----- settings
When("I press Reset to defaults", async function () { await this.page.click("#set-reset"); });
When("I cancel the settings", async function () { await this.page.click("#set-cancel"); await this.page.waitForSelector("#settings", { state: "hidden" }); });

// ----- icons
const icons = (page, scope = "#content") => page.locator(`${scope} a.codelink`);
Then("no code search icon is shown", async function () {
  await this.page.waitForTimeout(150);
  assert.equal(await icons(this.page).count(), 0);
});
Then("every ID tag in {string} has a code search icon", async function (scope) {
  await this.eventually(async () => assert.ok(await this.page.locator(`${scope} .id`).count()));
  const pairs = await this.page.locator(`${scope} .id`).evaluateAll((els) => els.map((e) => {
    const a = e.nextElementSibling;
    return { id: e.textContent, ok: !!a && a.matches("a.codelink"), href: a && a.getAttribute("href") };
  }));
  for (const p of pairs) {
    assert.ok(p.ok, `ID ${p.id} has no icon`);
    assert.equal(p.href, "https://example.com/search?q=" + encodeURIComponent(p.id));
  }
});
Then("every code search icon opens in a new tab with rel {string}", async function (rel) {
  const all = await icons(this.page).evaluateAll((els) => els.map((a) => [a.getAttribute("target"), a.getAttribute("rel")]));
  assert.ok(all.length);
  for (const [t, r] of all) { assert.equal(t, "_blank"); assert.equal(r, rel); }
});
Then("the icon of {string} is named {string}", async function (id, name) {
  const a = this.page.locator("#content .req .ids .id", { hasText: id }).first().locator("xpath=following-sibling::a[1]");
  assert.equal(await a.getAttribute("aria-label"), name);
  assert.equal(await a.getAttribute("title"), name);
  assert.equal(await a.locator("svg").getAttribute("aria-hidden"), "true");
});
When("I hover over every code search icon", async function () {
  await this.page.evaluate(() => { window.__pwned = 0; });
  await this.eventually(async () => assert.ok(await icons(this.page).count()));
  for (const a of await icons(this.page).all()) await a.hover();
  for (const e of await this.page.locator("#content .id").all()) await e.hover();
});
Then("the page was not taken over", async function () { assert.equal(await this.page.evaluate(() => window.__pwned), 0); });
Then("every code search icon points to {string} with the ID only in {string}", async function (base, key) {
  const hrefs = await icons(this.page).evaluateAll((els) => els.map((a) => [a.getAttribute("href"), a.attributes.length]));
  assert.ok(hrefs.length);
  for (const [h, n] of hrefs) {
    const u = new URL(h);
    assert.equal(u.origin + u.pathname, base);
    assert.deepEqual([...u.searchParams.keys()], [key]);
    assert.equal(n, 6, "class, href, target, rel, title, aria-label and nothing else");
  }
});

// ----- clicks
const catchPopup = async (world) => {
  await world.page.context().route("https://example.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "ok" }));
  world.popup = world.page.waitForEvent("popup");
};
When("I click the first code search icon in {string}", async function (scope) {
  await catchPopup(this);
  await icons(this.page, scope).first().click();
});
When("I press Enter on the first code search icon in {string}", async function (scope) {
  await catchPopup(this);
  await icons(this.page, scope).first().focus();
  await this.page.keyboard.press("Enter");
});
Then("a new tab opens at a search address", async function () {
  const p = await this.popup;
  assert.match(p.url(), /^https:\/\/example\.com\/search\?q=/);
});

// ----- no writes, no requests
Given("I watch the network", async function () {
  this.requests = [];
  this.page.on("request", (r) => this.requests.push(r.url()));
});
Then("nothing was written to the folder", async function () {
  assert.deepEqual(await this.page.evaluate(() => window.__writes), []);
});
Then("no request went to {string}", async function (host) {
  assert.deepEqual(this.requests.filter((u) => u.includes(host)), []);
});

// ----- copy
When("I press Copy next to the agent instruction", async function () { await this.settingsTab("code"); await this.page.click("#set-copyrule"); });
When("the clipboard refuses to be written", async function () {
  await this.page.evaluate(() => { Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("denied"); } } }); });
});
Then("the copy button says {string}", async function (t) {
  await this.eventually(async () => assert.equal(await this.page.locator("#set-copyrule").innerText(), t));
});
Then("the copy button says {string} again after a moment", async function (t) {
  await this.eventually(async () => assert.equal(await this.page.locator("#set-copyrule").innerText(), t), 4000);
});
Then("every code search icon has only its own attributes", async function () {
  const names = await icons(this.page).evaluateAll((els) => els.map((a) => [...a.attributes].map((x) => x.name).sort().join(",")));
  assert.ok(names.length);
  for (const n of names) assert.equal(n, "aria-label,class,href,rel,target,title");
});

// ----- RL-08 where the instructions are already found
const { AGENT_RULE, ID_RULE } = require("../../../app/js/logic.js");
const RULES = { test: AGENT_RULE, agent: AGENT_RULE, ID: ID_RULE };
const putRule = function (p, rule) {
  const old = (this.files[p] && this.files[p].text) || "";
  if (/config\.yaml$/.test(p)) {
    const key = rule === ID_RULE ? "rules:\n  specs:\n    - " : "operations:\n  apply:\n    guidance:\n      - ";
    this.addFile(p, old.replace(/\n?$/, "\n") + key + rule + "\n");
  } else {
    this.addFile(p, old + "# Agents\n\n- " + rule.replace(/, in /, ",\n  in ") + "\n");   // wrapped, as people write it
  }
};
Given("the file {string} holds the {word} instruction", function (p, which) { assert.ok(RULES[which], "no " + which + " instruction"); putRule.call(this, p, RULES[which]); });
// RL-09 the team swapped the example ID in the line for one of its own, as the line invites
Given("the file {string} holds the {word} instruction, with the example ID {string}", function (p, which, id) {
  assert.ok(RULES[which], "no " + which + " instruction");
  const rule = RULES[which].replace(/\bLNK-0\d\b/, id);
  assert.notEqual(rule, RULES[which], "the example ID was swapped");
  putRule.call(this, p, rule);
});
const notes = (page, box) => page.locator(`${box} .rulecheck`).evaluateAll((els) => els.map((e) => `${e.className.replace("rulecheck ", "")} ${e.innerText}`).join(" | "));
Then("the ID instruction check shows {string}", async function (t) {
  await this.settingsTab("code");
  await this.eventually(async () => assert.equal(await notes(this.page, "#set-idcheck"), t));
});
Then("the agent instruction check shows {string}", async function (t) {
  await this.settingsTab("code");
  await this.eventually(async () => assert.equal(await notes(this.page, "#set-rulecheck"), t));
});
Then("each note has its icon", async function () {
  const n = await this.page.locator("#settings .rulecheck").count();
  assert.ok(n > 0);
  assert.equal(await this.page.locator("#settings .rulecheck svg").count(), n);
  const own = { found: "ic-done", missing: "ic-warn", outside: "ic-help" };   // green check, amber warning, grey question mark
  for (const [state, cls] of Object.entries(own)) {
    const all = await this.page.locator(`#settings .rulecheck.${state}`).count();
    assert.equal(await this.page.locator(`#settings .rulecheck.${state} svg.${cls}`).count(), all, `${state} notes show ${cls}`);
  }
});
Then("no file was written", async function () {
  assert.deepEqual(await this.page.evaluate(() => window.__writes), []);
});
