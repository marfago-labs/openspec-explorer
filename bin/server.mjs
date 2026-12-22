// A static server for app/, bound to 127.0.0.1 only. No dependencies.
// Used by the `openspec-explorer` command (bin/openspec-explorer.mjs) and by `npm start` (tools/serve.mjs).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "app");

const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json",
};

export function createServer(root = appRoot) {
  return http.createServer((req, res) => {
    let url;
    try { url = decodeURIComponent((req.url || "/").split("?")[0]); }
    catch { res.writeHead(400).end("Bad request"); return; }                         // a broken %-escape must not stop the server
    const file = path.join(root, url === "/" ? "index.html" : url);
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end("Forbidden"); return; }   // stay inside app/ (a sibling folder named app-old is outside)
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404).end("Not found"); return; }
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(data);
    });
  });
}

// Resolves with the server once it listens; rejects with the listen error (EADDRINUSE and so on).
export function listen(server, port, host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    const onError = (err) => { server.off("listening", onListening); reject(err); };
    const onListening = () => { server.off("error", onError); resolve(server); };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port, host);
  });
}
