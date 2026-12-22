#!/usr/bin/env node
// The `openspec-explorer` command: serves the viewer on localhost and opens it in the browser.
// The browser gives a page folder access only on localhost or https, which is why a server is needed at all.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createServer, listen } from "./server.mjs";

const pkg = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "package.json"), "utf8"));
const DEFAULT_PORT = 8765;
const TRIES = 20;   // ports tried after the default one

const usage = `OpenSpec Explorer ${pkg.version}: a browser viewer and editor for an OpenSpec folder.

Usage: ${Object.keys(pkg.bin || { "openspec-explorer": 1 })[0]} [options]

Options:
  -p, --port <n>   port to serve on (default ${DEFAULT_PORT}; if it is busy, the next free one)
      --no-open    do not open the browser
  -v, --version    print the version
  -h, --help       print this help

The viewer runs in Chrome or Edge on the desktop. It reads and writes only the folder
you pick in the page, and sends nothing over the network. Ctrl+C stops the server.`;

function parseArgs(argv) {
  const opts = { port: null, open: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") opts.help = true;
    else if (a === "-v" || a === "--version") opts.version = true;
    else if (a === "--no-open") opts.open = false;
    else if (a === "-p" || a === "--port" || a.startsWith("--port=")) {
      const v = a.includes("=") ? a.slice(a.indexOf("=") + 1) : argv[++i];
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 65535) throw new Error(`not a port number: ${v ?? "(missing)"}`);
      opts.port = n;
    } else throw new Error(`unknown option: ${a}`);
  }
  return opts;
}

// Is an OpenSpec Explorer already answering on this port? Then we open it instead of starting a second one,
// so the browser keeps the same address and with it the saved settings.
function isViewer(port) {
  return new Promise((resolve) => {
    const req = http.get({ host: "127.0.0.1", port, path: "/js/version.js", timeout: 1500 }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (d) => { body += d; });
      res.on("end", () => resolve(res.statusCode === 200 && body.includes("APP_VERSION")));
    });
    req.on("timeout", () => req.destroy());
    req.on("error", () => resolve(false));
  });
}

function openBrowser(url) {
  const [cmd, args] = process.platform === "win32" ? ["cmd", ["/c", "start", "", url]]
    : process.platform === "darwin" ? ["open", [url]]
    : ["xdg-open", [url]];
  try {
    const child = spawn(cmd, args, { stdio: "ignore", detached: true, windowsHide: true });
    child.on("error", () => console.log(`Could not open a browser. Open ${url} in Chrome or Edge.`));
    child.unref();
  } catch { console.log(`Could not open a browser. Open ${url} in Chrome or Edge.`); }
}

async function main() {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); }
  catch (e) { console.error(`openspec-explorer: ${e.message}\n\n${usage}`); process.exit(2); }
  if (opts.help) { console.log(usage); return; }
  if (opts.version) { console.log(pkg.version); return; }

  const candidates = opts.port ? [opts.port] : Array.from({ length: TRIES + 1 }, (_, i) => DEFAULT_PORT + i);
  for (const port of candidates) {
    try {
      await listen(createServer(), port);
      const url = `http://localhost:${port}/index.html`;
      if (port !== DEFAULT_PORT && !opts.port) console.log(`Port ${DEFAULT_PORT} is busy, so this run uses ${port}. Settings are saved per address, so ones made on another port are not shown here.`);
      console.log(`OpenSpec Explorer ${pkg.version}: ${url}  (Ctrl+C to stop)`);
      if (opts.open) openBrowser(url);
      return;
    } catch (err) {
      if (err.code !== "EADDRINUSE") { console.error(`openspec-explorer: ${err.message}`); process.exit(1); }
      if (await isViewer(port)) {
        const url = `http://localhost:${port}/index.html`;
        console.log(`OpenSpec Explorer is already running: ${url}`);
        if (opts.open) openBrowser(url);
        return;
      }
      if (opts.port) { console.error(`openspec-explorer: port ${port} is in use. Pick another with --port.`); process.exit(1); }
    }
  }
  console.error(`openspec-explorer: ports ${DEFAULT_PORT} to ${DEFAULT_PORT + TRIES} are all in use. Pick one with --port.`);
  process.exit(1);
}

main();
