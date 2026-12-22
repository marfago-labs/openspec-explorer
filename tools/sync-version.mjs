// Copies the version from package.json into app/js/version.js.
// `npm version <patch|minor|major>` runs this (the "version" script), so the tag, the package and the page agree.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { version } = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const file = path.join(root, "app", "js", "version.js");
const before = fs.readFileSync(file, "utf8");
const after = before.replace(/const APP_VERSION = "[^"]*";/, `const APP_VERSION = "${version}";`);
if (after === before && !before.includes(`"${version}"`)) { console.error("sync-version: APP_VERSION line not found in app/js/version.js"); process.exit(1); }
fs.writeFileSync(file, after);
console.log(`app/js/version.js: ${version}`);
