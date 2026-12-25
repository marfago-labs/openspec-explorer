// Retakes the README screenshots from examples/openspec, through the same pretend folder the browser tests use.
// Run the viewer first (npm start), then:  node tools/screenshots.cjs   (URL=... to use another address, BROWSER=chrome for Chrome)
const path = require("node:path");
const { chromium } = require("playwright-core");
const { loadExample, installFolder } = require("../test/bdd/support/fakefolder.cjs");

const URL = process.env.URL || "http://127.0.0.1:8765/index.html";
const OUT = path.join(__dirname, "..", "docs", "screenshots");
const spec = "/f/specs%2Flinks%2Fspec.md";

// The picked folder is a small made-up repository: examples/openspec as its openspec folder, next to a little code,
// so the code scan has something to find. File dates like a real folder: open changes edited lately, the rest weeks ago.
const REPO = "shortlinks";
const files = Object.fromEntries(Object.entries(loadExample()).map(([p, text], i) => {
  const open = p.startsWith("changes/") && !p.startsWith("changes/archive/");
  return ["openspec/" + p, { text, age: open ? 1 + (i % 5) : 10 + (i % 20) }];
}));
const code = {
  "src/links.js": "// LNK-01 create a short link from a web address\nexport function createLink(url) { /* ... */ }\n\n// LNK-03 redirect a short link to its address\nexport function redirect(code) { /* ... */ }\n",
  "src/validate.js": "// LNK-02 refuse an address that is not a web address\nexport const isWebAddress = (s) => /^https?:\\/\\//.test(s);\n",
  "test/links.test.js": "test(\"LNK-01 a short link is created from a web address\", () => {});\ntest(\"LNK-02 an invalid address is refused\", () => {});\ntest(\"LNK-03 a short link redirects\", () => {});\n",
  "test/redirect.test.js": "test(\"LNK-03 an unknown code answers 404\", () => {});\n",
  "docs/TEST-PLAN.md": "# Test plan\n\n- LNK-01, LNK-02, LNK-03: unit tests in test/links.test.js\n",
  "README.md": "# shortlinks\n",
};
for (const [p, text] of Object.entries(code)) files[p] = { text, age: 3 };
const SETTINGS = { codeSearch: "https://github.com/example/shortlinks/search?q={id}" };

const shots = [
  ["overview", "/"],
  ["dashboard", "/dashboard"],
  ["focus", "/focus", { focus: "add-analytics" }],
  ["pipeline", "/pipeline"],
  ["timeline", "/timeline"],
  ["compare", "/compare?a=add-analytics&b=expiring-links"],
  ["change", "/c/add-analytics?tab=overview"],
  ["matrix", "/matrix"],
  ["spec", spec],
  ["shortcuts", "/", { keys: "?" }],
  ["edit", spec, { edit: "A short link redirects" }],
  ["dark", "/dashboard", { dark: true }],
  ["scan", "/dashboard", { scan: spec, mentions: "LNK-03" }],   // scan from the Dashboard, then show a spec
  ["settings", "/", { settings: true }],
];

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER || "msedge" });
  for (const [name, route, o = {}] of shots) {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    await page.addInitScript(installFolder, { files, rootName: REPO });
    await page.addInitScript(([focus, dark, settings]) => {
      if (focus) localStorage.setItem("sv-focus", focus);
      if (dark) localStorage.setItem("sv-theme", "dark");
      localStorage.setItem("sv-settings", JSON.stringify(settings));
    }, [o.focus || "", !!o.dark, SETTINGS]);
    await page.goto(URL);
    await page.click("#open");
    await page.waitForSelector("#tree .nviews");
    await page.evaluate((r) => { location.hash = "#" + r; }, route);
    await page.waitForTimeout(400);
    if (o.edit) await page.locator(".req", { hasText: o.edit }).first().locator("[data-edit]").click({ force: true });
    if (o.keys) await page.keyboard.press(o.keys);
    if (o.scan) {
      await page.locator("[data-scan]").first().click();
      await page.locator(".scanbar", { hasText: "Scanned" }).first().waitFor();
      await page.evaluate((r) => { location.hash = "#" + r; }, o.scan);
      await page.waitForTimeout(400);
    }
    if (o.mentions) {
      const req = page.locator("#content section.req", { has: page.locator(".ids .id", { hasText: o.mentions }) }).first();
      await req.locator("details.mentions > summary").click();
      await req.scrollIntoViewIfNeeded();
    }
    if (o.settings) { await page.click("#setbtn"); await page.click('#settabs [data-settab="code"]'); await page.locator(".rulecheck").first().waitFor(); }
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, name + ".png") });
    await page.context().close();
    console.log("wrote", name + ".png");
  }
  await browser.close();
})();
