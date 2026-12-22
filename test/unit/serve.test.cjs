// The local server must survive any request and stay inside app/.
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const freePort = () => new Promise((res) => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });
// raw request, so odd paths reach the server exactly as written
const get = (port, p) => new Promise((res, rej) => {
  const r = http.request({ host: "127.0.0.1", port, path: p, method: "GET" }, (x) => { x.resume(); x.on("end", () => res(x.statusCode)); });
  r.on("error", rej); r.end();
});

test("the server answers a broken %-escape with 400 and keeps running; paths outside app/ are refused", async (t) => {
  const port = await freePort();
  const child = spawn(process.execPath, [path.join(__dirname, "..", "..", "tools", "serve.mjs")], { env: { ...process.env, PORT: String(port) }, stdio: ["ignore", "pipe", "inherit"] });
  t.after(() => child.kill());
  await new Promise((res, rej) => { child.stdout.on("data", (d) => String(d).includes("OpenSpec Explorer") && res()); child.on("exit", () => rej(new Error("server exited at start"))); });
  assert.equal(await get(port, "/index.html"), 200);
  assert.equal(await get(port, "/%E0"), 400);
  assert.equal(await get(port, "/index.html"), 200, "the server must still be running");
  assert.equal(await get(port, "/../package.json"), 403);
  assert.equal(await get(port, "/../app-old/index.html"), 403, "a sibling folder whose name starts with app is outside");
  assert.equal(await get(port, "/nope.html"), 404);
});

test("npm start on a busy port says so and exits with 1, without a stack trace", async (t) => {
  const port = await freePort();
  const busy = net.createServer().listen(port, "127.0.0.1");
  t.after(() => busy.close());
  await new Promise((res) => busy.on("listening", res));
  const { spawnSync } = require("node:child_process");
  const r = spawnSync(process.execPath, [path.join(__dirname, "..", "..", "tools", "serve.mjs")], { env: { ...process.env, PORT: String(port) }, encoding: "utf8", timeout: 10000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, new RegExp(`Port ${port} is in use\\.`));
  assert.match(r.stderr, /PORT=8780 npm start/);
  assert.doesNotMatch(r.stderr, /\n\s+at /, "no stack trace");
});
