const { setWorldConstructor, World } = require("@cucumber/cucumber");
const assert = require("node:assert/strict");
const { loadExample, installFolder } = require("./fakefolder.cjs");

// the example folder with dates like a real one: in-progress changes edited lately, everything else weeks ago
function withAges(files) {
  return Object.fromEntries(Object.entries(files).map(([p, text], i) => {
    const inProgress = /(^|\/)changes\//.test(p) && !/changes\/archive\//.test(p);
    return [p, { text, age: inProgress ? 1 + (i % 5) : 10 + (i % 20) }];
  }));
}

class ViewerWorld extends World {
  constructor(opts) {
    super(opts);
    this.files = {};                       // path -> { text, age }
    // realistic file dates: in-progress changes edited in the last few days, everything else weeks ago
    Object.entries(loadExample()).forEach(([p, text], i) => {
      const inProgress = p.startsWith("changes/") && !p.startsWith("changes/archive/");
      this.files[p] = { text, age: inProgress ? 1 + (i % 5) : 10 + (i % 20) };
    });
    this.width = 1280;
    this.rootName = "openspec";            // the name of the folder the pretend dialog hands over
  }

  // retries an assertion until the page has caught up (the viewer renders asynchronously)
  async eventually(fn, ms = 4000) {
    const end = Date.now() + ms; let last;
    for (;;) {
      try { return await fn(); } catch (e) { last = e; }
      if (Date.now() > end) throw last;
      await new Promise((r) => setTimeout(r, 60));
    }
  }

  // adds the example OpenSpec folder under "<folder>/openspec/"
  addExampleIn(folder) {
    const ex = loadExample();
    Object.assign(this.files, withAges(Object.fromEntries(Object.entries(ex).map(([p, t]) => [`${folder}/openspec/${p}`, t]))));
  }
  addFile(path, text, age = 3) { this.files[path] = { text, age }; }
  // the Settings dialog shows one tab at a time: opens the one that holds a field before a step uses it
  async settingsTab(name) { await this.page.click(`#settabs [data-settab="${name}"]`); }

  async openViewer({ pick = true } = {}) {
    await this.page.setViewportSize({ width: this.width, height: this.height || 800 });
    await this.page.addInitScript(installFolder, { files: this.files, rootName: this.rootName });
    await this.page.goto(this.baseUrl + "/index.html");
    if (pick) {
      await this.page.click("#open");
      await this.page.waitForSelector("#tree .nviews");
    }
  }

  async go(route) {
    await this.page.evaluate((r) => { location.hash = "#" + r; }, route);
    await this.page.waitForTimeout(120);
  }

  content() { return this.page.locator("#content").innerText(); }
  async expectContent(text) { await this.eventually(async () => assert.ok((await this.content()).toLowerCase().includes(text.toLowerCase()), `Expected the page to show "${text}", but it shows:\n${(await this.content()).slice(0, 600)}`)); }
  async expectNoContent(text) { await this.eventually(async () => assert.ok(!(await this.content()).toLowerCase().includes(text.toLowerCase()), `Expected the page not to show "${text}"`)); }
  writes() { return this.page.evaluate(() => window.__writes); }
  fileText(p) { return this.page.evaluate((x) => window.__folder[x].text, p); }
}
setWorldConstructor(ViewerWorld);
module.exports = { ViewerWorld };
