// The menu button: a plain icon over the menu's icon column, so it reads as the menu's own control
const { When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

const btn = (w) => w.page.locator("#menu");
const look = (w) => btn(w).evaluate((b) => {
  const cs = getComputedStyle(b), alpha = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); const p = m ? m[1].split(",").map(Number) : [0, 0, 0, 0]; return p.length > 3 ? p[3] : 1; };
  return { fill: alpha(cs.backgroundColor), border: alpha(cs.borderTopColor) * parseFloat(cs.borderTopWidth), outline: cs.outlineStyle !== "none" ? parseFloat(cs.outlineWidth) : 0 };
});

When("I point at the menu button", async function () { await btn(this).hover(); });
When("I move the mouse away from the menu button", async function () { await this.page.mouse.move(600, 500); });
When("I press Tab until the menu button has the focus", async function () {
  await this.page.locator("body").click({ position: { x: 600, y: 500 } }).catch(() => {});
  for (let i = 0; i < 30; i++) {
    if (await btn(this).evaluate((b) => b === document.activeElement)) return;
    await this.page.keyboard.press("Tab");
  }
  assert.fail("Tab never reached the menu button");
});

Then("the menu button has no border and no fill", async function () {
  await this.eventually(async () => { const l = await look(this); assert.equal(l.fill, 0, "a fill"); assert.equal(l.border, 0, "a border"); });
});
Then("the menu button has a fill and still no border", async function () {
  await this.eventually(async () => { const l = await look(this); assert.ok(l.fill > 0, "no fill"); assert.equal(l.border, 0, "a border"); });
});
Then("the menu button shows a focus ring", async function () {
  const l = await look(this);
  assert.ok(l.outline >= 2, `the ring is ${l.outline}px`);
});
Then("the menu button's icon is {int} pixels wide", async function (n) {
  assert.equal(Math.round((await btn(this).locator(".ic").boundingBox()).width), n);
});
Then("the menu button has no fill while the app's icon has one", async function () {
  assert.equal((await look(this)).fill, 0);
  assert.ok(await this.page.locator("header .logo").isVisible(), "the app's icon shows beside it");
});

// the centre of the button against the centre of the menu's first icon, within a pixel; after any slide or resize settles
Then("the menu button is centred over the menu's icons", async function () {
  await this.eventually(async () => {
    const d = await this.page.evaluate(() => {
      const mid = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
      const icons = [...document.querySelectorAll("#tree .nviews a .ic")].filter((e) => e.getBoundingClientRect().width > 0);
      return { btn: mid(document.querySelector("#menu")), icon: mid(document.querySelector("#menu .ic")), tree: icons.map(mid) };
    });
    assert.ok(d.tree.length >= 5, "the menu's icons show");
    const col = d.tree[0];
    assert.ok(d.tree.every((x) => Math.abs(x - col) <= 1), `the menu's icons are one column: ${d.tree.join(", ")}`);
    assert.ok(Math.abs(d.btn - col) <= 1, `the button's centre ${d.btn} is not over the icons at ${col}`);
    assert.ok(Math.abs(d.icon - col) <= 1, `the button's icon ${d.icon} is not over the icons at ${col}`);
  });
});
Then("the menu button is {int} pixels wide", async function (n) {
  assert.equal(Math.round((await btn(this).boundingBox()).width), n);
});
Then("the menu button's icon has a contrast of at least {float} against the top bar", async function (min) {
  const c = await this.page.evaluate(() => {
    const rgb = (s) => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
    const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const a = lum(rgb(getComputedStyle(document.querySelector("#menu")).color)), b = lum(rgb(getComputedStyle(document.querySelector("header")).backgroundColor));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  assert.ok(c >= min, `contrast ${c.toFixed(2)}`);
});
