const { Given, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

Given("the theme is {word}", async function (t) {
  await this.page.evaluate((t) => { if (document.documentElement.dataset.theme !== t) document.getElementById("theme").click(); }, t);
  await this.eventually(async () => assert.equal(await this.page.evaluate(() => document.documentElement.dataset.theme), t));
});

// a badge's colour is its text colour (.kind.added and the others); a probe badge is made when the page has none of that kind
const badgeColour = (page, kind) => page.evaluate((k) => {
  const b = document.createElement("span"); b.className = `kind ${k}`; b.textContent = k; document.body.appendChild(b);
  const c = getComputedStyle(b).color; b.remove(); return c;
}, kind);
const segs = (page, kind) => page.locator(`.dcard .seg.k-${kind}`);

Then("the {string} bars and the {word} badge share one colour", async function (kind, _badge) {
  await this.eventually(async () => assert.ok(await segs(this.page, kind).count() > 0, `no ${kind} bars`));
  const want = await badgeColour(this.page, kind);
  const got = await segs(this.page, kind).evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).backgroundColor))]);
  assert.deepEqual(got, [want]);
});
Then("the legend shows the same three colours", async function () {
  for (const kind of ["added", "modified", "removed"]) {
    const sw = await this.page.locator(`.dcard .legend .sw.k-${kind}`).first().evaluate((e) => getComputedStyle(e).backgroundColor);
    assert.equal(sw, await badgeColour(this.page, kind), kind);
  }
});
// WCAG contrast of the number on each bar against the bar: at least 4.5 to 1, as for body text
Then("the numbers on the bars are readable", async function () {
  const worst = await this.page.evaluate(() => {
    const rgb = (s) => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
    const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    return Math.min(...[...document.querySelectorAll(".dcard .seg[class*='k-']")].map((e) => {
      const a = lum(rgb(getComputedStyle(e).color)), b = lum(rgb(getComputedStyle(e).backgroundColor));
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    }));
  });
  assert.ok(worst >= 4.5, `a number on a bar has contrast ${worst.toFixed(2)}`);
});
Then("the {string} bar beside a requirement and the {word} badge share one colour", async function (kind, _badge) {
  const bar = this.page.locator(`.toc a.st-${kind}`).first();
  await this.eventually(async () => assert.ok(await bar.count(), `no ${kind} row`));
  assert.equal(await bar.evaluate((e) => getComputedStyle(e).borderLeftColor), await badgeColour(this.page, kind));
});
const probe = (page, cssValue) => page.evaluate((v) => { const b = document.createElement("i"); b.style.background = v; document.body.appendChild(b); const c = getComputedStyle(b).backgroundColor; b.remove(); return c; }, cssValue);
const card = (page, title) => page.locator("#content .dcard", { has: page.locator("h2", { hasText: title }) });
Then("the bars of {string} are the accent blue", async function (title) {
  const want = await probe(this.page, "var(--accent)");
  const bars = card(this.page, title).locator(".hbar, .cbar:not(.zero)");
  await this.eventually(async () => assert.ok(await bars.count() > 0, "no bars"));
  const got = await bars.evaluateAll((els) => [...new Set(els.filter((e) => e.offsetHeight > 0).map((e) => getComputedStyle(e).backgroundColor))]);
  assert.deepEqual(got, [want]);
});
const zeroCol = (page) => card(page, "Scenarios per requirement").locator(".col").first();
Then("the 0 column of the Scenarios chart counts {string} and is not marked", async function (n) {
  await this.eventually(async () => assert.equal((await zeroCol(this.page).locator(".cv").innerText()).trim(), n));
  assert.equal(await zeroCol(this.page).locator(".cbar.zero").count(), 0);
  const cv = await zeroCol(this.page).locator(".cv").evaluate((e) => getComputedStyle(e).color);
  assert.notEqual(cv, await probe(this.page, "var(--mod-ink)"), "the count is not amber");
});
Then("the 0 column of the Scenarios chart counts {string} and is amber", async function (n) {
  await this.eventually(async () => assert.equal((await zeroCol(this.page).locator(".cv").innerText()).trim(), n));
  const amber = await probe(this.page, "var(--mod-ink)");
  assert.equal(await zeroCol(this.page).locator(".cbar").evaluate((e) => getComputedStyle(e).backgroundColor), amber, "the bar");
  assert.equal(await zeroCol(this.page).locator(".cv").evaluate((e) => getComputedStyle(e).color), amber, "the count");
});
Then("the 0 column of the Scenarios chart explains {string}", async function (t) {
  assert.equal(await zeroCol(this.page).locator(".cbar").getAttribute("data-tl"), t);
});
// ---- the Dashboard at every width
Then("every legend on the Dashboard fits its card", async function () {
  const bad = await this.page.evaluate(() => [...document.querySelectorAll("#content .dcard .legend")].filter((l) => {
    const c = l.closest(".dcard").getBoundingClientRect(), r = l.getBoundingClientRect();
    return l.scrollWidth > l.clientWidth + 1 || r.right > c.right + 1 || [...l.children].some((s) => s.getBoundingClientRect().right > c.right + 1);
  }).length);
  assert.equal(bad, 0, `${bad} legends stick out`);
});
Then("every number on a Dashboard bar fits inside its bar", async function () {
  const bad = await this.page.evaluate(() => [...document.querySelectorAll("#content .dcard .seg")].filter((s) => s.textContent.trim() && s.scrollWidth > s.clientWidth + 1).map((s) => s.textContent.trim()));
  assert.deepEqual(bad, [], "numbers cut off");
});
Then("every capability bar stays inside its card", async function () {
  const bad = await this.page.evaluate(() => [...document.querySelectorAll("#content .dcard .hrow .htrack")].filter((t) => t.getBoundingClientRect().right > t.closest(".dcard").getBoundingClientRect().right + 1).length);
  assert.equal(bad, 0);
});
Then("the Dashboard charts are {}", async function (layout) {
  const tops = await this.page.locator("#content .dgrid > .dcard").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  assert.equal(tops.length, 2);
  assert.equal(tops[0] === tops[1], layout === "side by side", `tops ${tops}`);
});
