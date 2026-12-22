// Small builders for test folders. Everything is in memory: no disk, no browser.
const P = require("../app/js/parse.js");

const req = (title, { body = "The system SHALL do it.", scenarios = [["Works", ["GIVEN a", "WHEN b", "THEN c"]]] } = {}) =>
  [`### Requirement: ${title}`, body, ...scenarios.flatMap(([t, steps]) => ["", `#### Scenario: ${t}`, ...steps.map((s) => s.replace(/^(GIVEN|WHEN|THEN|AND) /, "- **$1** "))])].join("\n");

const spec = (name, reqs, purpose = "Purpose text.") => `# ${name} Specification\n\n## Purpose\n${purpose}\n\n## Requirements\n${reqs.join("\n\n")}\n`;
const delta = (kinds) => Object.entries(kinds).map(([k, rs]) => `## ${k} Requirements\n${rs.join("\n\n")}\n`).join("\n");
const proposal = ({ why = "Because.", declared = [], later = [] } = {}) =>
  `## Why\n${why}\n\n## Capabilities\n\n### New Capabilities\n\n${declared.map((n) => `- \`${n}\`: about ${n}`).join("\n")}\n` +
  (later.length ? `\nLater capabilities of this change (not written yet):\n\n${later.map((l) => `- ${l}`).join("\n")}\n` : "");
const tasks = (done, total) => `## 1. Work\n\n${Array.from({ length: total }, (_, i) => `- [${i < done ? "x" : " "}] 1.${i + 1} step ${i + 1}`).join("\n")}\n`;

// files: { path: text | { text, mtime } }  ->  Map path -> { text, mtime }
const folder = (obj) => new Map(Object.entries(obj).map(([p, v]) => [p, typeof v === "string" ? { text: v, mtime: 0 } : { mtime: 0, ...v }]));
const index = (obj) => P.buildIndex(folder(obj));

module.exports = { req, spec, delta, proposal, tasks, folder, index };
