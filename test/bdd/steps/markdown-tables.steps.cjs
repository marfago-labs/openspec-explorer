const { Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// MD-TABLE tables written in Markdown, and code inside bold text
const tables = (world) => world.page.locator("#content .mdtable table");
const cells = async (row) => (await row.locator("th, td").allInnerTexts()).map((t) => t.trim()).join(" · ");

Then("the page shows {int} table(s)", async function (n) {
  await this.eventually(async () => assert.equal(await tables(this).count(), n));
});
Then("table {int} has the header {string}", async function (i, want) {
  await this.eventually(async () => assert.equal(await cells(tables(this).nth(i - 1).locator("thead tr")), want));
});
Then("row {int} of table {int} reads {string}", async function (r, i, want) {
  await this.eventually(async () => assert.equal(await cells(tables(this).nth(i - 1).locator("tbody tr").nth(r - 1)), want));
});
Then("row {int} of table {int} shows the code {string}", async function (r, i, list) {
  const got = await tables(this).nth(i - 1).locator("tbody tr").nth(r - 1).locator("td code").allInnerTexts();
  assert.deepEqual(got, list.split(", "));
});
Then("row {int} of table {int} shows {string} in bold", async function (r, i, text) {
  assert.deepEqual(await tables(this).nth(i - 1).locator("tbody tr").nth(r - 1).locator("td b").allInnerTexts(), [text]);
});
Then("column {int} of table {int} is aligned {string}", async function (c, i, align) {
  const t = tables(this).nth(i - 1);
  for (const cell of [t.locator("thead th").nth(c - 1), t.locator("tbody tr").first().locator("td").nth(c - 1)]) {
    assert.equal(await cell.evaluate((el) => getComputedStyle(el).textAlign), align);
  }
});
Then("the bold text {string} shows the code {string}", async function (text, code) {
  const b = this.page.locator("#content b", { hasText: text });
  assert.equal(await b.count(), 1, `one bold text holds "${text}"`);
  assert.deepEqual(await b.locator("code").allInnerTexts(), [code]);
});
Then("table {int} scrolls sideways inside its box", async function (i) {
  const box = this.page.locator("#content .mdtable").nth(i - 1);
  await this.eventually(async () => {
    const { sw, cw, ow } = await box.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth, ow: getComputedStyle(el).overflowX }));
    assert.ok(sw > cw, `the table (${sw}px) is wider than its box (${cw}px)`);
    assert.equal(ow, "auto");
  });
});
// only the elements the viewer itself builds, with none of the attributes a file could try to bring in
Then("the table cells hold no HTML from the file", async function () {
  const bad = await this.page.evaluate(() => {
    const ok = new Set(["TABLE", "THEAD", "TBODY", "TR", "TH", "TD", "CODE", "B", "A", "SPAN"]);
    const out = [];
    for (const el of document.querySelectorAll("#content .mdtable *")) {
      if (!ok.has(el.tagName)) out.push(el.tagName);
      for (const a of el.attributes) if (/^on|^style$|^src$/i.test(a.name) || (a.name === "href" && !/^https?:/i.test(a.value))) out.push(`${el.tagName}[${a.name}]`);
    }
    return out;
  });
  assert.deepEqual(bad, []);
});
