// What search engines and link previews read: the start screen's explanation, the tab title, and the
// hosted copy's address and app data, added here by the same tool the hosted-copy workflow runs.
const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { pathToFileURL } = require("node:url");
const root = path.resolve(__dirname, "..", "..", "..");
const text = (s) => s.replace(/\s+/g, " ").trim();

// a made-up description, written into the page's description tag the way a careless edit could
Given("the description reads {string}", function (d) { this.seoDescription = d; });
Given("the hosted copy is ready for search engines at {string}", async function (site) {
  const { addSeo } = await import(pathToFileURL(path.join(root, "tools", "add-seo.mjs")));
  let html = fs.readFileSync(path.join(root, "app", "index.html"), "utf8");
  if (this.seoDescription) html = html.replace(/(<meta name="description" content=")[^"]+/, (_, a) => a + this.seoDescription);
  const body = addSeo(html, site, "1.2.3");
  await this.page.route("**/index.html", (r) => r.fulfill({ status: 200, contentType: "text/html", body }));
});
Given("security policy blocks are recorded", async function () {
  await this.page.addInitScript(() => {
    window.__blocked = [];
    document.addEventListener("securitypolicyviolation", (e) => window.__blocked.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
});
When("I open the folder dialog and cancel it", async function () {
  await this.page.evaluate(() => { window.showDirectoryPicker = async () => { throw new DOMException("The user aborted a request.", "AbortError"); }; });
  await this.page.click("#open");
});
When("the print dialog closes", async function () {
  await this.page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
});

Then("the start screen's heading is {string}", async function (h) {
  await this.eventually(async () => {
    const el = this.page.locator("#intro h1");
    assert.ok(await el.isVisible(), "no heading on the start screen");
    assert.equal(text(await el.innerText()), h);
  });
  assert.equal(await this.page.locator("h1:visible").count(), 1, "more than one top heading");
});
Then("the start screen explains {string}", async function (t) {
  const p = this.page.locator("#intro p");
  assert.ok(await p.isVisible());
  assert.ok(text(await p.innerText()).includes(t), await p.innerText());
});
Then("the start screen's explanation is gone", async function () {
  assert.equal(await this.page.locator("#intro").count(), 0);
});
Then("the tab's title names the requirement {string} while it prints", async function (id) {
  assert.match(await this.page.title(), new RegExp(` - ${id}$`));
});
Then("the tab's title is {string}", async function (t) {
  assert.equal(await this.page.title(), t);
});
Then("the page names its address {string}", async function (site) {
  assert.equal(await this.page.locator('link[rel="canonical"]').getAttribute("href"), site);
  assert.equal(await this.page.locator('meta[property="og:url"]').getAttribute("content"), site);
  const img = await this.page.locator('meta[property="og:image"]').getAttribute("content");
  assert.ok(img.startsWith(site), img);
});
Then("the page describes itself to search engines as a free web app at {string}", async function (site) {
  const data = JSON.parse(await this.page.locator('script[type="application/ld+json"]').textContent());
  assert.equal(data["@type"], "WebApplication");
  assert.equal(data.url, site);
  assert.equal(data.isAccessibleForFree, true);
  assert.equal(data.description, await this.page.locator('meta[name="description"]').getAttribute("content"));
});
Then("the page's own security policy blocked nothing", async function () {
  await this.page.waitForTimeout(200);
  assert.deepEqual(await this.page.evaluate(() => window.__blocked), []);
});
Then("no script error happened", function () { assert.deepEqual(this.errors, []); });

// WCAG contrast of the text against the first ancestor that paints a background
Then("the start screen's heading and sentence stand out from the background by at least {float} to {int}", async function (min, one) {
  const got = await this.page.evaluate(() => {
    const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const bg = (el) => { for (; el; el = el.parentElement) { const c = rgb(getComputedStyle(el).backgroundColor); if (c.length === 3 || (c.length === 4 && c[3] > 0)) return c.slice(0, 3); } return [255, 255, 255]; };
    const ratio = (el) => { const a = lum(rgb(getComputedStyle(el).color).slice(0, 3)), b = lum(bg(el)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    return { theme: document.documentElement.dataset.theme, h1: ratio(document.querySelector("#intro h1")), p: ratio(document.querySelector("#intro p")) };
  });
  for (const k of ["h1", "p"]) assert.ok(got[k] >= min / one, `${k} in the ${got.theme} theme: ${got[k].toFixed(2)} to 1`);
});
Then("no script from the description ran", async function () {
  await this.page.waitForTimeout(200);
  assert.equal(await this.page.evaluate(() => window.__ran), undefined);
  assert.equal(await this.page.locator('script[type="application/ld+json"]').count(), 1);
  assert.equal(await this.page.locator("head img, body > img").count(), 0);
});
Then("the page's app data keeps the description {string}", async function (d) {
  const data = JSON.parse(await this.page.locator('script[type="application/ld+json"]').textContent());
  assert.equal(data.description, d);
});
