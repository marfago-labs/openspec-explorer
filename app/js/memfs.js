// A folder held in memory, with the same calls the viewer makes on a folder the user picked:
// entries(), getDirectoryHandle(), getFileHandle(), getFile() and createWritable(). The demo opens one;
// nothing in it is read from or written to the computer, and it is gone when the page is reloaded.
(function (root) {
  "use strict";
  const DAY = 864e5;
  const notFound = (n) => new DOMException(`${n} was not found`, "NotFoundError");
  const granted = async () => "granted";

  // files: { "a/b.md": { text, age } }, age in days since the file last changed. Edits change files in place.
  function memFolder(files, rootName, now = Date.now()) {
    const isDir = (prefix) => Object.keys(files).some((p) => p.startsWith(prefix));
    const file = (p, name) => ({
      kind: "file", name,
      async getFile() {
        const f = files[p];
        if (!f) throw notFound(name);
        const text = f.text;
        return { name, lastModified: f.mtime || now - (f.age || 0) * DAY, size: new TextEncoder().encode(text).length, text: async () => text };
      },
      async createWritable() {
        let buf = "";
        return { write: async (t) => { buf += String(t); }, close: async () => { files[p] = { ...files[p], text: buf, mtime: Date.now() }; } };
      },
      queryPermission: granted, requestPermission: granted,
    });
    const dir = (name, prefix) => ({
      kind: "directory", name,
      async getDirectoryHandle(n) { if (isDir(prefix + n + "/")) return dir(n, prefix + n + "/"); throw notFound(n); },
      async getFileHandle(n) { if (files[prefix + n]) return file(prefix + n, n); throw notFound(n); },
      async *entries() {
        const seen = new Set();
        for (const p of Object.keys(files).sort()) {
          if (!p.startsWith(prefix)) continue;
          const rest = p.slice(prefix.length), i = rest.indexOf("/");
          if (i < 0) yield [rest, file(p, rest)];
          else if (!seen.has(rest.slice(0, i))) { const d = rest.slice(0, i); seen.add(d); yield [d, dir(d, prefix + d + "/")]; }
        }
      },
      queryPermission: granted, requestPermission: granted,
    });
    return dir(rootName, "");
  }

  const api = { memFolder };
  if (typeof module !== "undefined") module.exports = api; else root.MemFolder = api;
})(typeof window !== "undefined" ? window : globalThis);
