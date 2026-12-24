// Adds Cloudflare Web Analytics to app/index.html of the hosted copy, so it can count visits.
// Run by the hosted-copy workflow just before it publishes app/; never commit the result.
// The npm package and local runs never get it. Usage: node tools/add-analytics.mjs <token>
//
// Cloudflare's script sends one page view per page load, with no cookies. It reports the address
// without the part after "#" and "?", so the names of specs and changes in the address are not sent.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const BEACON = "https://static.cloudflareinsights.com/beacon.min.js";
export const REPORT = "https://cloudflareinsights.com";
export const ABOUT = "https://www.cloudflare.com/web-analytics/";

// What visitors are told, at the foot of the start screen and of the help dialog.
export const NOTICE = `Visits to this hosted copy are counted with <a href="${ABOUT}" target="_blank" rel="noopener noreferrer">Cloudflare Web Analytics</a>: no cookies, and nothing from your folder is sent.`;
const START = '<p class="hint startver" id="startver"></p>';
const HELP = '<p class="help appver applinks" id="applinks"></p>';

// Allows the script and where it reports, loads it at the end of <head>, and says so on the page.
// spa: false counts page loads only, not moves between pages of the viewer.
export function addAnalytics(html, token) {
  if (!/^[0-9a-f]{32}$/.test(token || "")) throw new Error("the token must be 32 hex characters");
  if (html.includes(BEACON)) throw new Error("index.html already loads the analytics script");
  const csp = /(<meta http-equiv="Content-Security-Policy" content=")([^"]+)(">)/;
  if (!csp.test(html)) throw new Error("index.html has no Content-Security-Policy meta tag");
  if (!html.includes("</head>")) throw new Error("index.html has no </head>");
  for (const at of [START, HELP]) if (!html.includes(at)) throw new Error(`index.html has no ${at}`);
  return html
    .replace(csp, (_, a, policy, b) => a + policy
      .replace(/(script-src [^;]+)/, `$1 ${BEACON}`)
      .replace(/(connect-src [^;]+)/, `$1 ${REPORT}`) + b)
    .replace("</head>", `<script defer src="${BEACON}" data-cf-beacon='{"token":"${token}","spa":false}'></script>\n</head>`)
    .replace(START, `${START}<p class="hint visits" id="visits">${NOTICE}</p>`)
    .replace(HELP, `${HELP}\n  <p class="help appver visits" id="helpvisits">${NOTICE}</p>`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "app", "index.html");
  try {
    fs.writeFileSync(file, addAnalytics(fs.readFileSync(file, "utf8"), process.argv[2]));
  } catch (e) { console.error(`add-analytics: ${e.message}`); process.exit(1); }
  console.log("app/index.html: Cloudflare Web Analytics added");
}
