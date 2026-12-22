const { Before, After, BeforeAll, AfterAll, setDefaultTimeout, Status } = require("@cucumber/cucumber");
const { chromium } = require("playwright-core");
const fs = require("node:fs"), path = require("node:path");
const { start } = require("./server.cjs");

setDefaultTimeout(30000);
let srv, browser;
const shots = path.resolve(__dirname, "..", "..", "..", "test-results");

BeforeAll(async function () {
  srv = await start();
  // use the Edge or Chrome that is already installed, so no browser has to be downloaded
  const tries = process.env.BROWSER ? [process.env.BROWSER] : ["msedge", "chrome"];
  let err;
  for (const channel of tries) {
    try { browser = await chromium.launch({ channel, headless: !process.env.HEADED }); err = null; break; } catch (e) { err = e; }
  }
  if (err) throw new Error("No Edge or Chrome found to run the scenarios (set BROWSER=msedge or BROWSER=chrome). " + err.message);
});
AfterAll(async function () { if (browser) await browser.close(); if (srv) srv.server.close(); });

Before(async function () {
  this.baseUrl = srv.url;
  this.context = await browser.newContext();   // fresh storage for every scenario
  this.page = await this.context.newPage();
  this.errors = [];
  this.page.on("pageerror", (e) => this.errors.push(e.message));
});
After(async function (scenario) {
  if (scenario.result && scenario.result.status === Status.FAILED && this.page) {
    fs.mkdirSync(shots, { recursive: true });
    await this.page.screenshot({ path: path.join(shots, scenario.pickle.name.replace(/[^\w-]+/g, "_") + ".png") }).catch(() => {});
  }
  if (scenario.result && scenario.result.status === Status.PASSED && this.errors.length) throw new Error("The page raised errors: " + this.errors.join("; "));
  await this.context.close();
});
