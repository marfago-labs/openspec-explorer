// Gets the hosted copy ready for search engines and link previews: adds its address, a preview picture and a
// description of the app as structured data to app/index.html, and writes app/robots.txt and app/sitemap.xml.
// Run by the hosted-copy workflow just before it publishes app/; never commit the result.
// The npm package and local runs never get it: a copy on localhost has no address to give.
// Usage: node tools/add-seo.mjs <address of the hosted copy, e.g. https://specexplorer.dev/>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PICTURE = "og.png";                       // the preview picture, copied from the README's screenshots
export const PICTURE_FROM = "docs/screenshots/overview.png";
export const PICTURE_SIZE = [1280, 800];
export const PICTURE_ALT = "OpenSpec Explorer showing the overview of a project's specs and changes";
export const REPO = "https://github.com/marfago-labs/openspec-explorer";
const AFTER = /<meta name="twitter:card"[^>]*>/;

// the address as https://host/path/, with the one trailing slash; anything else is refused
export function siteUrl(s) {
  let u;
  try { u = new URL(String(s || "")); } catch { throw new Error("the address must be a full https:// URL"); }
  if (u.protocol !== "https:" || u.username || u.password || u.search || u.hash) throw new Error("the address must be a plain https:// URL");
  if (/["'<>\s&\\]/.test(u.href)) throw new Error("the address holds a character that is not allowed");
  return u.origin + u.pathname.replace(/\/*$/, "/");
}

const attr = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const description = (html) => {
  const m = html.match(/<meta name="description" content="([^"]+)">/);
  if (!m) throw new Error("index.html has no description meta tag");
  return m[1];
};

// schema.org: what Google shows for a web app. Kept inside the page as data: the browser never runs it.
export function appData(site, desc, version) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "OpenSpec Explorer",
    url: site,
    description: desc,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
    browserRequirements: "Chrome or Edge on a desktop to open a folder; any modern browser for the demo",
    softwareVersion: version,
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    license: "https://opensource.org/licenses/MIT",
    codeRepository: REPO,
    image: site + PICTURE,
  };
}

export function addSeo(html, site, version) {
  site = siteUrl(site);
  if (!/^\d+\.\d+\.\d+/.test(version || "")) throw new Error("the version must look like 1.2.3");
  if (html.includes('rel="canonical"')) throw new Error("index.html already has its address");
  if (!AFTER.test(html)) throw new Error("index.html has no twitter:card meta tag");
  // "<" is written as \u003c, so no text in the data can end the script element early
  const data = JSON.stringify(appData(site, description(html), version)).replace(/</g, "\\u003c");
  const tags = [
    `<link rel="canonical" href="${attr(site)}">`,
    `<meta property="og:url" content="${attr(site)}">`,
    `<meta property="og:image" content="${attr(site + PICTURE)}">`,
    `<meta property="og:image:width" content="${PICTURE_SIZE[0]}">`,
    `<meta property="og:image:height" content="${PICTURE_SIZE[1]}">`,
    `<meta property="og:image:alt" content="${attr(PICTURE_ALT)}">`,
  ];
  if (!html.includes("</head>")) throw new Error("index.html has no </head>");
  // the app data goes last in <head>, after the security policy, like every other script
  return html.replace(AFTER, (m) => `${m}\n${tags.join("\n")}`)
    .replace("</head>", `<script type="application/ld+json">${data}</script>\n</head>`);
}

export function robots(site) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl(site)}sitemap.xml\n`;
}

export function sitemap(site) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${attr(siteUrl(site))}</loc></url>\n</urlset>\n`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
  const app = path.join(root, "app"), page = path.join(app, "index.html");
  try {
    const site = siteUrl(process.argv[2]);
    const { version } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    fs.writeFileSync(page, addSeo(fs.readFileSync(page, "utf8"), site, version));
    fs.writeFileSync(path.join(app, "robots.txt"), robots(site));
    fs.writeFileSync(path.join(app, "sitemap.xml"), sitemap(site));
    fs.copyFileSync(path.join(root, PICTURE_FROM), path.join(app, PICTURE));
    console.log(`app/index.html: address ${site}, preview picture and app data added; app/robots.txt and app/sitemap.xml written`);
  } catch (e) { console.error(`add-seo: ${e.message}`); process.exit(1); }
}
