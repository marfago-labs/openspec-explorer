// A pretend "pick a folder" dialog. The real dialog is native to the browser and cannot be automated,
// so the page gets a fake showDirectoryPicker that serves an in-memory folder and records every write.
const fs = require("node:fs"), path = require("node:path");

const EXAMPLE = path.resolve(__dirname, "..", "..", "..", "examples", "openspec");

// every .md / .yaml file of the example folder: { "specs/links/spec.md": "..." }
function loadExample() {
  const out = {};
  (function walk(dir, pre) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(path.join(dir, e.name), pre + e.name + "/");
      else if (/\.(md|ya?ml)$/.test(e.name)) out[pre + e.name] = fs.readFileSync(path.join(dir, e.name), "utf8").replace(/\r\n/g, "\n");
    }
  })(EXAMPLE, "");
  return out;
}

// runs inside the page before the viewer starts. arg: { files: {path: {text, age}}, rootName } (age in days since last edit)
function installFolder(arg) {
  const folder = arg.files;
  window.__folder = folder;
  window.__writes = [];
  window.__reads = [];
  const day = 864e5, now = Date.now();
  const fileHandle = (p, name) => ({
    kind: "file", name,
    async getFile() { if (window.__readFail) throw new DOMException(window.__readFail, "NotReadableError"); if ((window.__failPaths || []).includes(p)) throw new DOMException(p + " cannot be read", "NotReadableError"); if (window.__readDelay) await new Promise((r) => setTimeout(r, window.__readDelay)); const f = folder[p]; window.__reads.push(p); return { lastModified: now - f.age * day, size: new TextEncoder().encode(f.text).length, text: async () => f.text }; },
    async createWritable() {
      return { write: async (t) => { window.__writes.push({ path: p, text: String(t) }); folder[p].text = String(t); folder[p].age = 0; }, close: async () => {} };
    },
  });
  const notFound = (n) => new DOMException(n + " was not found", "NotFoundError");
  const dir = (name, prefix) => ({
    kind: "directory", name,
    async getDirectoryHandle(n) { if (Object.keys(folder).some((p) => p.startsWith(prefix + n + "/"))) return dir(n, prefix + n + "/"); throw notFound(n); },
    async getFileHandle(n) { if (folder[prefix + n]) return fileHandle(prefix + n, n); throw notFound(n); },
    async *entries() {
      if (window.__listFail) throw new DOMException(window.__listFail, "NotReadableError");
      if ((window.__listFailPaths || []).includes(prefix)) throw new DOMException(prefix + " cannot be listed", "NotReadableError");
      const seen = new Set();
      for (const p of Object.keys(folder)) {
        if (!p.startsWith(prefix)) continue;
        const rest = p.slice(prefix.length), i = rest.indexOf("/");
        if (i < 0) yield [rest, fileHandle(p, rest)];
        else if (!seen.has(rest.slice(0, i))) { const d = rest.slice(0, i); seen.add(d); yield [d, dir(d, prefix + d + "/")]; }
      }
    },
    requestPermission: async () => "granted", queryPermission: async () => "granted",
  });
  window.showDirectoryPicker = async () => dir(arg.rootName || "openspec", "");
}

module.exports = { loadExample, installFolder };
