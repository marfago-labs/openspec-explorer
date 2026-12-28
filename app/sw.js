// Service worker: lets the viewer open offline and be installed as an app.
// Network first: online, every request goes to the server as usual (so an update shows on the next reload,
// and development with `npm start` is never served stale files); the cache is only the offline fallback.
// It never touches the user's folder; that is read through the folder picker, not fetched.
"use strict";
importScripts("js/version.js", "js/build.js");

const CACHE = `openspec-explorer-${APP_VERSION}${APP_BUILD && APP_BUILD.commit ? "-" + APP_BUILD.commit : ""}`;   // a new build gets its own cache
// Every file of the app. test/unit/pwa.test.cjs fails if a file in app/ is missing here.
const FILES = [
  "./", "index.html", "style.css", "manifest.webmanifest",
  "js/version.js", "js/build.js", "js/theme.js", "js/parse.js", "js/sources.js", "js/branches.js", "js/scan.js", "js/logic.js", "js/dashboard.js", "js/memfs.js", "js/tour.js", "js/app.js",
  "icons/icon.svg", "icons/icon-maskable.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("openspec-explorer-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  // ?fresh: the page's check for a new version. Offline, the cached copy would say "no new version", so it fails instead.
  const fresh = new URL(req.url).searchParams.has("fresh");
  // The page's files are asked again of the server (an unchanged file costs a short "not modified"), so a stylesheet
  // kept by the browser's own cache can never be older than the script beside it. A page load is left as it is.
  const ask = req.mode === "navigate" ? req : new Request(req, { cache: "no-cache" });
  e.respondWith(fetch(ask).then((res) => {
    if (res.ok && !fresh) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => (fresh ? Response.error() : caches.match(req, { ignoreSearch: true }).then((hit) => hit || Response.error()))));
});
