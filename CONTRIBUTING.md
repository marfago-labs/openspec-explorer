# Contributing

Issues and pull requests are welcome. To report a problem, see [the README](README.md#reporting-a-problem).

## Development

The viewer is plain HTML, CSS and JavaScript in `app/`, with no build step and no runtime dependencies.

```
npm install      # dev tools for the browser tests only
npm test         # unit tests, round-trip check, browser scenarios
```

- `npm run test:unit` runs the unit tests with Node's built-in runner.
- `npm run test:roundtrip` parses and rewrites every spec in `examples/openspec`, and fails on any difference. Run `node test/roundtrip.cjs path/to/openspec` to check another folder.
- `npm run test:bdd` runs the Given / When / Then scenarios in `test/bdd/features/` in your installed Chrome or Edge.
  - Set `BROWSER=chrome` or `BROWSER=msedge` to choose the browser, and `HEADED=1` to watch.
  - A failed scenario saves a screenshot to `test-results/`.
  - A pretend folder dialog replaces the native one, which can't be automated. So the tests don't prove the real dialog or real writes to disk.

CI (`.github/workflows/`):

- `ci.yml` runs the tests on Node 22 and 24.
- `gitleaks.yml` scans the full history for secrets. Its rules are in `.gitleaks.toml`.
- On a version tag, after the tests pass, `release.yml` stages the npm package for a maintainer to approve, and `pages.yml` publishes the hosted copy. See `docs/RELEASING.md`.

| Path | Purpose |
|---|---|
| `app/` | The whole viewer, served as is. `index.html`, `style.css`, `manifest.webmanifest`, `sw.js`, `icons/` |
| `app/js/parse.js`, `logic.js`, `branches.js`, `scan.js`, `sources.js`, `dashboard.js`, `memfs.js`, `tour.js` | Parsing and rules. Pure code with no DOM, tested in Node. `memfs.js` is the demo's folder held in memory, `tour.js` the steps of its tour |
| `app/js/app.js`, `theme.js`, `version.js`, `build.js` | The interface, the theme set before the first paint, the version (set by `npm version`), and where this copy was built from (stamped by the publishing workflows) |
| `demo/` | The made-up project of the hosted copy's demo: two checkouts with specs, changes, code, tests and ADRs. `tools/add-demo.mjs` packs it into `app/demo.json` when the hosted copy is published (`dot-git` becomes `.git`, as git cannot keep a folder of that name) |
| `bin/` | The `openspec-explorer` command and its local server |
| `tools/` | Local servers, the version sync, the build stamp, the changelog step of a release, the demo and analytics steps of the hosted copy (`add-demo.mjs`, `add-analytics.mjs`), icon rendering and `screenshots.cjs` (retakes `docs/screenshots/`) |
| `CHANGELOG.md` | What each version changed; each GitHub release takes its text from it |
| `test/unit/`, `test/bdd/`, `test/roundtrip.cjs` | Unit tests, browser scenarios, the round-trip check |
| `examples/openspec/` | A made-up OpenSpec folder for trying the viewer and for the tests |
| `docs/` | `DISTRIBUTION.md` (running and hosting), `RELEASING.md` (for maintainers) and the screenshots |
