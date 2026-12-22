// The `openspec-explorer` command: options, serving app/, and reusing a viewer that is already running.
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const bin = path.join(__dirname, "..", "..", "bin", "openspec-explorer.mjs");
const pkg = require("../../package.json");
const run = (...args) => spawnSync(process.execPath, [bin, ...args], { encoding: "utf8" });
const freePort = () => new Promise((res) => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
const get = (port, p) => new Promise((res, rej) => {
  http.get({ host: "127.0.0.1", port, path: p }, (x) => { let b = ""; x.on("data", (d) => { b += d; }); x.on("end", () => res({ status: x.statusCode, type: x.headers["content-type"], body: b })); }).on("error", rej);
});
// starts the command and waits for its first line
function start(t, ...args) {
  const child = spawn(process.execPath, [bin, ...args], { stdio: ["ignore", "pipe", "pipe"] });
  t.after(() => child.kill());
  return new Promise((res, rej) => {
    let out = "";
    child.stdout.on("data", (d) => { out += d; if (out.includes("\n")) res({ child, out }); });
    child.on("exit", (code) => rej(new Error(`exited ${code}: ${out}`)));
  });
}

test("--version prints the package version; --help prints usage", () => {
  const v = run("--version");
  assert.equal(v.status, 0);
  assert.equal(v.stdout.trim(), pkg.version);
  const h = run("--help");
  assert.equal(h.status, 0);
  assert.match(h.stdout, /--port/);
  assert.match(h.stdout, /--no-open/);
});

test("an unknown option or a bad port is refused with exit code 2", () => {
  assert.equal(run("--nope").status, 2);
  assert.equal(run("--port", "abc").status, 2);
  assert.equal(run("--port").status, 2);
  assert.equal(run("--port=70000").status, 2);
});

test("serves app/ on the given port, including the manifest with its content type", async (t) => {
  const port = await freePort();
  const { out } = await start(t, "--port", String(port), "--no-open");
  assert.match(out, new RegExp(`http://localhost:${port}/index.html`));
  assert.equal((await get(port, "/index.html")).status, 200);
  const m = await get(port, "/manifest.webmanifest");
  assert.equal(m.status, 200);
  assert.match(m.type, /application\/manifest\+json/);
  assert.equal((await get(port, "/../package.json")).status, 403);
});

test("a second run on the same port finds the running viewer and exits without starting another", async (t) => {
  const port = await freePort();
  await start(t, "--port", String(port), "--no-open");
  const second = run("--port", String(port), "--no-open");
  assert.equal(second.status, 0);
  assert.match(second.stdout, /already running/);
});

test("an explicit port held by something else is an error, not a silent switch", async (t) => {
  const port = await freePort();
  const other = http.createServer((_, res) => res.end("not the viewer")).listen(port, "127.0.0.1");
  t.after(() => other.close());
  await new Promise((r) => other.once("listening", r));
  const r = run("--port", String(port), "--no-open");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /in use/);
});
