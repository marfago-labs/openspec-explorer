const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { pathToFileURL } = require("node:url");
const V = (t) => t.split("VERSION").join(require("../../../package.json").version);   // the scenarios hold for every version
const root = path.resolve(__dirname, "..", "..", "..");

// SF-01 the narrow footer at the bottom of every screen
Given("a browser window {int} pixels wide and {int} pixels tall", function (w, h) { this.width = w; this.height = h; });
// the page as the hosted-copy workflow publishes it, with the visits notice; the analytics script itself is never fetched
Given("the hosted copy counts visits", async function () {
  const { addAnalytics } = await import(pathToFileURL(path.join(root, "tools", "add-analytics.mjs")));
  const body = addAnalytics(fs.readFileSync(path.join(root, "app", "index.html"), "utf8"), "0".repeat(32));
  await this.page.route("**/index.html", (r) => r.fulfill({ status: 200, contentType: "text/html", body }));
  await this.page.route("https://static.cloudflareinsights.com/**", (r) => r.abort());
});
Then("the footer says {string}", async function (t) {
  await this.eventually(async () => assert.equal((await this.page.locator("#appfoot").innerText()).replace(/\s+/g, " ").trim(), V(t)));
});
Then("the footer links to {string} at {string}", async function (label, url) {
  const a = this.page.locator("#appfoot a", { hasText: label });
  assert.equal(await a.count(), 1, "no link " + label);
  assert.equal(await a.getAttribute("href"), V(url));
  assert.equal(await a.getAttribute("target"), "_blank");
  assert.equal(await a.getAttribute("rel"), "noopener noreferrer");
});
Then("the footer is one line {int} pixels tall at the bottom of the window", async function (h) {
  const r = await this.page.evaluate(() => { const b = document.getElementById("appfoot").getBoundingClientRect(); return { top: b.top, bottom: b.bottom, view: innerHeight }; });
  assert.ok(Math.abs(r.bottom - r.view) <= 1, `the footer ends at ${r.bottom}px, the window at ${r.view}px`);
  assert.ok(Math.abs(r.bottom - r.top - h) <= 1, `the footer is ${r.bottom - r.top}px tall`);
});
// may: the boxes that can be cut short, with "…", when the line has no room; the visits notice always can
const spills = (page, may) => page.evaluate((may) => {
    const f = document.getElementById("appfoot"), fb = f.getBoundingClientRect(), bad = [];
    if (f.scrollWidth > f.clientWidth + 1) bad.push(`the footer holds ${f.scrollWidth}px in ${f.clientWidth}px`);
    for (const p of f.children) {
      if (!p.offsetParent) continue;
      const b = p.getBoundingClientRect();
      if (b.left < fb.left - 1 || b.right > fb.right + 1 || b.top < fb.top - 1 || b.bottom > fb.bottom + 1) bad.push(`#${p.id} spills out`);
      if (!may.includes(p.id) && p.scrollWidth > p.clientWidth + 1) bad.push(`#${p.id} is cut short`);
    }
    return bad;
}, may);
Then("nothing in the footer spills out of it", async function () {
  assert.deepEqual(await spills(this.page, ["visits"]), []);
});
Then("nothing in the footer spills out of it, though the version and the copyright may be cut short", async function () {
  assert.deepEqual(await spills(this.page, ["visits", "startver", "copyright"]), []);
});
Then("the footer's links are shown whole", async function () {
  const r = await this.page.evaluate(() => { const s = document.getElementById("startlinks"); return { shown: !!s.offsetParent, w: s.scrollWidth, c: s.clientWidth, n: s.querySelectorAll("a").length }; });
  assert.ok(r.shown && r.n === 3, "the links are not all shown");
  assert.ok(r.w <= r.c + 1, `the links need ${r.w}px and have ${r.c}px`);
});
Then("the footer shows no copyright", async function () {
  assert.equal(await this.page.locator("#copyright").isVisible(), false);
});
Then("the footer's copyright reads {string} when pointed at", async function (t) {
  assert.equal(await this.page.locator("#copyright").getAttribute("title"), t);
});
Then("the footer shows the version and the links", async function () {
  assert.equal(await this.page.locator("#startver").isVisible(), true, "no version");
  assert.equal(await this.page.locator("#startlinks").isVisible(), true, "no links");
});
Then("the footer shows only the links", async function () {
  assert.equal(await this.page.locator("#startver").isVisible(), false, "the version is shown");
  assert.equal(await this.page.locator("#startlinks").isVisible(), true, "no links");
});
Then("the page ends above the footer", async function () {
  const r = await this.page.evaluate(() => ({ main: document.getElementById("main").getBoundingClientRect().bottom, foot: document.getElementById("appfoot").getBoundingClientRect().top }));
  assert.ok(r.main <= r.foot + 1, `the page ends at ${r.main}px, the footer starts at ${r.foot}px`);
});
// SF-02 what the copyright shows at this width: the holder is left out on the narrowest phones
Then("the footer's copyright reads {string}", async function (t) {
  const c = this.page.locator("#copyright");
  assert.equal(await c.count(), 1, "no copyright in the footer");
  assert.equal((await c.innerText()).replace(/\s+/g, " ").trim(), t);
});
When("the footer's words are drawn wider, as some systems draw them", async function () {
  await this.page.addStyleTag({ content: "#appfoot, #appfoot * { letter-spacing: .04em; }" });
});
When("I scroll the page to the bottom", async function () {
  await this.page.evaluate(() => { const m = document.getElementById("main"); m.style.scrollBehavior = "auto"; m.scrollTop = m.scrollHeight; });
});
Then("the visits notice in the footer can be read whole by pointing at it", async function () {
  const v = this.page.locator("#appfoot #visits");
  assert.equal(await v.isVisible(), true, "no visits notice in the footer");
  const t = await v.getAttribute("title");
  assert.match(t, /^Visits to this hosted copy are counted with Cloudflare Web Analytics: no cookies, and nothing from your folder is sent\.$/);
});
When("the notice of a new version is shown", async function () {
  await this.page.evaluate(() => { document.getElementById("updatever").textContent = "0.9.0"; document.getElementById("updatebar").hidden = false; });
});
Then("the notice of a new version ends above the footer", async function () {
  const r = await this.page.evaluate(() => ({ bar: document.getElementById("updatebar").getBoundingClientRect().bottom, foot: document.getElementById("appfoot").getBoundingClientRect().top }));
  assert.ok(r.bar <= r.foot - 8, `the notice ends at ${r.bar}px, the footer starts at ${r.foot}px`);
});
