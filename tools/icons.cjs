// Renders the PNG app icons from the SVGs in app/icons, using the installed Chrome or Edge.
// Run after changing an SVG: `node tools/icons.cjs`. The PNGs are committed, so users never run this.
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright-core");

const dir = path.join(__dirname, "..", "app", "icons");
const jobs = [
  ["icon.svg", "icon-192.png", 192],
  ["icon.svg", "icon-512.png", 512],
  ["icon-maskable.svg", "icon-maskable-512.png", 512],
];

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER || "msedge" });
  const page = await browser.newPage();
  for (const [src, out, size] of jobs) {
    const svg = fs.readFileSync(path.join(dir, src), "utf8");
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    await page.screenshot({ path: path.join(dir, out), omitBackground: true });
    console.log(`app/icons/${out}`);
  }
  await browser.close();
})();
