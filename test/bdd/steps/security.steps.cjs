const { Given, When, Then } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");

// every page reachable from the menu with the example folder (Branches needs several sources, so it is left out)
const PAGES = ["/", "/focus", "/dashboard", "/pipeline", "/timeline", "/compare", "/matrix", "/reqs",
  "/f/specs%2Flinks%2Fspec.md", "/focus?tab=specs", "/focus?tab=overlap", "/focus?tab=recent",
  ...["overview", "tasks", "specs", "design", "files"].map((t) => `/c/add-analytics?tab=${t}`)];

Given("the browser records content security policy violations", async function () {
  await this.page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(`${e.violatedDirective} blocked ${e.blockedURI || "inline"}`));
  });
});
When("I visit every page", async function () {
  let overview = "";   // an unknown route falls back to the Overview, which would make this step pass without visiting the page
  for (const p of PAGES) {
    await this.go(p);
    await this.page.waitForSelector("#content *");
    const h1 = (await this.page.locator("#content h1").first().innerText()).trim();
    if (p === "/") overview = h1;
    else assert.notEqual(h1, overview, `${p} fell back to the Overview`);
  }
});
When("a script tries to run inline and from another site", async function () {
  await this.page.evaluate(() => {
    const inline = document.createElement("script");
    inline.textContent = "window.__inlineRan = true;";
    document.head.appendChild(inline);
    const outside = document.createElement("script");
    outside.src = "https://example.com/evil.js";
    outside.onload = () => { window.__outsideRan = true; };
    document.head.appendChild(outside);
  });
});
Then("neither script ran", async function () {
  assert.deepEqual(await this.page.evaluate(() => [!!window.__inlineRan, !!window.__outsideRan]), [false, false]);
});
const violations = (world) => world.page.evaluate(() => window.__csp || []);
Then("the browser reported no content security policy violation", async function () {
  await this.page.waitForTimeout(200);   // the event is queued; give it a moment
  assert.deepEqual(await violations(this), []);
});
Then("the browser reported {int} content security policy violations", async function (n) {
  await this.eventually(async () => assert.equal((await violations(this)).length, n, JSON.stringify(await violations(this))));
});
