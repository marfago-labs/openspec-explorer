const { When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// NV-01 Back and Forward return to where the page was
const scrollTo = (page, where) => page.evaluate((where) => {
  const m = document.getElementById("main"), most = m.scrollHeight - m.clientHeight;
  m.style.scrollBehavior = "auto";
  m.scrollTop = where === "bottom" ? most : Math.round(most / 2);
  m.style.scrollBehavior = "";
  return { y: m.scrollTop, most };
}, where);
const settle = (page) => page.waitForTimeout(300);   // the page keeps its place 150 ms after the scrolling stops
const at = (page) => page.evaluate(() => document.getElementById("main").scrollTop);
// until a smooth scroll under way has ended: the place stays the same for 200 ms
const still = async (page) => {
  let last = -1;
  for (let n = 0; n < 40; n++) { const y = await at(page); if (y === last) return; last = y; await page.waitForTimeout(200); }
};
When("I scroll the page halfway down", async function () {
  await this.page.waitForTimeout(150);
  const r = await scrollTo(this.page, "half");
  assert.ok(r.y > 80, `the page scrolls only ${r.most}px`);
  this.leftAt = r.y;
  await settle(this.page);
});
When("I scroll the page to the bottom, noting where", async function () {
  await this.page.waitForTimeout(150);
  const r = await scrollTo(this.page, "bottom");
  assert.ok(r.y > 40, `the page scrolls only ${r.most}px`);
  this.nextLeftAt = r.y;
  await settle(this.page);
});
When("I click {string} on the page", async function (text) {
  await this.page.locator("#content h3").filter({ hasText: new RegExp("^\\s*" + text + "\\s*$") }).first().click();   // a card, by its heading
  await this.page.waitForTimeout(150);
});
When("I click a requirement in the middle of the window", async function () {
  // one already in sight, so the click scrolls nothing: Back must return to where the page was scrolled to
  const i = await this.page.evaluate(() => {
    const m = document.getElementById("main").getBoundingClientRect(), mid = (m.top + m.bottom) / 2;
    const rows = [...document.querySelectorAll("#rqbody tr[data-go]")];
    return rows.findIndex((r) => { const b = r.getBoundingClientRect(); return b.top <= mid && b.bottom >= mid; });
  });
  assert.ok(i >= 0, "no requirement in the middle of the window");
  const row = this.page.locator("#rqbody tr[data-go]").nth(i);
  this.clickedReq = await row.getAttribute("data-go");
  const before = await at(this.page);
  await row.locator("td").first().click();
  assert.equal(before, this.leftAt, "the page moved before the click");
  await this.page.waitForTimeout(150);
});
When("I press Back", async function () { await this.page.evaluate(() => history.back()); await this.page.waitForTimeout(250); });
When("I press Forward", async function () { await this.page.evaluate(() => history.forward()); await this.page.waitForTimeout(250); });
Then("the page is at the top", async function () {
  await this.eventually(async () => { const y = await at(this.page); assert.ok(y <= 2, `the page is scrolled ${y}px`); });
});
Then("the page is back where I left it", async function () {
  await this.eventually(async () => { const y = await at(this.page); assert.ok(Math.abs(y - this.leftAt) <= 2, `the page is at ${y}px, left at ${this.leftAt}px`); });
});
Then("the page is back where I left the next page", async function () {
  await this.eventually(async () => { const y = await at(this.page); assert.ok(Math.abs(y - this.nextLeftAt) <= 2, `the page is at ${y}px, left at ${this.nextLeftAt}px`); });
});
async function requirementAtTop() {
  const i = new URLSearchParams(this.clickedReq.split("?")[1] || "").get("r");
  assert.ok(i != null, `the link ${this.clickedReq} names no requirement`);
  await still(this.page);
  await this.eventually(async () => {
    const r = await this.page.evaluate((i) => { const el = document.getElementById("r" + i), m = document.getElementById("main"); return el ? { top: el.getBoundingClientRect().top - m.getBoundingClientRect().top, y: m.scrollTop, most: m.scrollHeight - m.clientHeight } : null; }, i);
    assert.ok(r, "the requirement is not on the page");
    assert.ok(r.top < 140 || r.y >= r.most - 2, `the requirement is ${r.top}px down the page`);
  });
}
When("I scroll the page to the top", async function () {
  await this.page.evaluate(() => { const m = document.getElementById("main"); m.scrollTo({ top: 0, behavior: "instant" }); });
  await settle(this.page);
});
Then("the requirement I clicked is at the top of the page", requirementAtTop);
Then("the requirement I saved is at the top of the page", requirementAtTop);
When("I scroll the page halfway down and at once click {string} on the page", async function (text) {
  await this.page.waitForTimeout(150);
  const r = await scrollTo(this.page, "half");
  assert.ok(r.y > 80, `the page scrolls only ${r.most}px`);
  this.leftAt = r.y;
  const card = this.page.locator("#content h3").filter({ hasText: new RegExp("^\\s*" + text + "\\s*$") }).first();
  await card.evaluate((el) => el.click());   // at once, with no wait and no scroll of its own: sooner than the place is kept
  await this.page.waitForTimeout(150);
});
When("I jump to {string} from the search box", async function (text) {
  await this.page.keyboard.press("Control+k");
  await this.page.waitForSelector("#palette:not([hidden])");
  await this.page.fill("#pq", text);
  await this.page.waitForTimeout(100);
  await this.page.keyboard.press("Enter");
  await this.page.waitForTimeout(150);
});
When("I wait a moment", async function () { await this.page.waitForTimeout(700); });
Then("the address names the requirement I clicked", async function () {
  await this.eventually(async () => assert.equal(await this.page.evaluate(() => location.hash.slice(1)), this.clickedReq));
});
When("I edit the requirement in the middle of the window, add to its title and save it", async function () {
  const i = await this.page.evaluate(() => {
    const m = document.getElementById("main").getBoundingClientRect(), mid = (m.top + m.bottom) / 2;
    return [...document.querySelectorAll("section.req")].findIndex((r) => { const b = r.getBoundingClientRect(); return b.top <= mid && b.bottom >= mid; });
  });
  assert.ok(i >= 0, "no requirement in the middle of the window");
  this.clickedReq = "?r=" + await this.page.locator("section.req").nth(i).getAttribute("data-i");
  await this.page.locator("section.req").nth(i).locator("[data-edit]").evaluate((el) => el.click());   // its tools, without scrolling the page to them
  const title = this.page.locator(".editform .rt");
  await title.fill((await title.inputValue()) + " again");
  await this.page.locator(".editform .savereq").evaluate((el) => el.click());
  await this.eventually(async () => assert.equal(await this.page.locator(".editform").count(), 0, "the form is still open"));
  await this.page.waitForTimeout(200);
});
