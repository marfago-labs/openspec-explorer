// Quiet scroll bars: one rule for every area that scrolls
const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

const AREA = { menu: "#tree", page: "#main", "side list": ".toc", settings: "#settings .setbody" };
const clear = /^(transparent|rgba\(0, 0, 0, 0\))$/;
const bar = (w, area) => w.page.locator(AREA[area]).evaluate((el) => { const s = getComputedStyle(el); return { width: s.scrollbarWidth, thumb: (/^(rgba?\([^)]*\)|\S+)/.exec(s.scrollbarColor) || [""])[0] }; });

Given("the folder {string} has {int} specs of {int} requirements each", function (folder, n, m) {
  for (let k = 1; k <= n; k++) {
    const cap = `notes-${String(k).padStart(2, "0")}`;
    const reqs = Array.from({ length: m }, (_, i) => `### Requirement: N${k}-${i + 1} Note rule ${i + 1}\nA note SHALL follow rule ${i + 1}.\n`).join("\n");
    this.addFile(`${folder}/openspec/specs/${cap}/spec.md`, `# ${cap} Specification\n\n## Purpose\n\nMade up.\n\n## Requirements\n\n${reqs}`);
  }
});
Then(/^the (menu|page|side list|settings) scrolls?$/, async function (area) {
  await this.eventually(async () => { const b = await this.page.locator(AREA[area]).evaluate((el) => [el.scrollHeight, el.clientHeight]); assert.ok(b[0] > b[1], `the ${area} does not overflow: ${b}`); });
});
When("I point at nothing that scrolls", async function () { await this.page.mouse.move(2, 2); });
When(/^I point at the (menu|page|side list|settings)$/, async function (area) {
  const box = await this.page.locator(AREA[area]).boundingBox();
  await this.page.mouse.move(box.x + box.width / 2, box.y + Math.min(box.height / 2, 120));
});
When("I move the focus to the settings tabs", async function () { await this.page.focus("#settabs button"); });
Then("the scroll bar of the settings is thin and shown, as the focus is in a field there", async function () {
  assert.ok(await this.page.evaluate(() => document.querySelector("#settings .setbody").contains(document.activeElement)), "the focus is elsewhere");
  await this.eventually(async () => { const b = await bar(this, "settings"); assert.equal(b.width, "thin"); assert.doesNotMatch(b.thumb, clear); });
});
When("I open the slide-in menu", async function () { await this.page.click("#menu"); await this.page.waitForFunction(() => document.body.classList.contains("navopen")); await this.page.waitForTimeout(300); });
When("I put the focus in the menu's filter", async function () { await this.page.focus("#tq"); });
Then(/^the scroll bar of the (menu|page|side list|settings) is thin and (hidden|shown)$/, async function (area, state) {
  await this.eventually(async () => {
    const b = await bar(this, area);
    assert.equal(b.width, "thin", `${area}: ${b.width}`);
    if (state === "hidden") assert.match(b.thumb, clear, `${area} shows ${b.thumb}`);
    else assert.doesNotMatch(b.thumb, clear, `${area} is hidden`);
  });
});
Then("the scroll bar of the menu is drawn in the theme's axis colour", async function () {
  await this.eventually(async () => {
    const got = await this.page.locator("#tree").evaluate((el) => { const p = document.createElement("i"); p.style.color = "var(--axis)"; document.body.appendChild(p); const want = getComputedStyle(p).color; p.remove(); return { thumb: getComputedStyle(el).scrollbarColor, want }; });
    assert.ok(got.thumb.startsWith(got.want), `${got.thumb} is not ${got.want}`);
  });
});
