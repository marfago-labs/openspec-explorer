# OpenSpec Explorer

A viewer and editor for an [OpenSpec](https://github.com/Fission-AI/OpenSpec) folder that runs entirely in the browser: plain HTML, CSS and JavaScript, with no build step and no runtime dependencies. It traces requirements to the tests and code that mention them, checks spec health, and compares branches.

**Your files never leave your computer:** the viewer reads and writes them in the browser and never sends them anywhere.

OpenSpec Explorer is an independent project, not affiliated with or endorsed by Fission AI or the OpenSpec project.

It reads the standard OpenSpec layout:

```
openspec/
  specs/<capability>/spec.md
  changes/<change>/{proposal,design,tasks}.md, .openspec.yaml, specs/<capability>/spec.md
  changes/archive/<date>-<change>/...
  config.yaml
```

## Quick start

Open the hosted copy at <https://specexplorer.dev/>, with nothing to install. To look around first, click **Try the demo** on its start screen: a made-up project opens in the tab, with a short tour of every view, and nothing on your computer is read. The hosted copy counts visits with Cloudflare Web Analytics, without cookies and without the names in the address; the local copy counts nothing. Or run it locally:

```
npx openspec-explorer
```

This serves the viewer on <http://localhost:8765/index.html> and opens the browser. Click **Open openspec folder**, pick your `openspec` directory (or its parent), and allow read and write access. To try it without a project, clone this repository and pick `examples/openspec`.

You need **Chrome or Edge** on a desktop. The viewer uses the File System Access API, which Firefox and Safari do not have.

## Gallery

The screenshots use the made-up folder in `examples/openspec`.

| | |
|---|---|
| ![Overview: capabilities, active changes and archived changes as cards](docs/screenshots/overview.png) | ![Dashboard: counts, charts and spec-health checks](docs/screenshots/dashboard.png) |
| **Overview.** Recently edited files, changes that have gone quiet, and a card per capability and active change. | **Dashboard.** Counts, charts (each with a table view) and spec-health checks. |
| ![The Focus page: the change you are working on, its next open tasks, its specs and requirements](docs/screenshots/focus.png) | ![Matrix: requirements as rows, changes as columns, each cell showing added, modified or removed](docs/screenshots/matrix.png) |
| **Focus.** The change you are working on: next tasks (tick them to write `tasks.md`), its specs, overlap with other changes. The focus stays in the top bar on every page: its name opens Focus, and its switch narrows the sidebar, Requirements and Matrix to the change's specs. With no focus it says "No focus"; a click opens Focus to pick one. The focus has a ★ wherever a change is named. | **Matrix.** Requirements × changes: who added, modified or removed what, and which requirements several changes touch. |
| ![Pipeline: changes by stage, with the state of each spec they build](docs/screenshots/pipeline.png) | ![Timeline: changes as bars on a date axis, and a dated list](docs/screenshots/timeline.png) |
| **Pipeline.** Changes by stage, with the state of each spec they build. Archived changes fold to one line, and the newest 5 show. | **Timeline.** One bar per change, from start to archive. |
| ![Compare: two changes side by side](docs/screenshots/compare.png) | ![A change page: stage strip, specs in this change, and the requirements each adds or modifies](docs/screenshots/change.png) |
| **Compare.** Two changes side by side. | **A change.** Stage strip, archive-readiness checklist, and tabs for tasks, spec changes, design and files. |
| ![A spec page with requirement cards and scenarios as GIVEN, WHEN, THEN columns](docs/screenshots/spec.png) | ![The edit form for one requirement: title, statement and scenarios, with a warning that this is a main spec](docs/screenshots/edit.png) |
| **A spec.** Requirement cards; scenarios as a list or as GIVEN / WHEN / THEN columns. | **Edit.** One requirement as a form. Only that requirement is rewritten. |
| ![A requirement card after a code scan: the files that mention LNK-03, each as test, code or doc with path, line and the matching text](docs/screenshots/scan.png) | ![Settings: ID patterns, the code search link, and the two agent instructions with Copy buttons and a note on where each is already found](docs/screenshots/settings.png) |
| **Code scan.** The tests, code and docs that mention each requirement ID. | **Settings.** ID patterns, code search link, and the two agent instructions. |
| ![Keyboard shortcuts overlay](docs/screenshots/shortcuts.png) | ![The dashboard in the dark theme](docs/screenshots/dark.png) |
| **Shortcuts.** Press `?` anywhere. | **Dark theme.** |

## Running it

- **npm:** `npx openspec-explorer`. Options: `--port <n>`, `--no-open`, `--version`, `--help`. If port 8765 is busy, it opens the viewer already running there or uses the next free port.
- **From a clone:** `node tools/serve.mjs` (Node 22+) or `python tools/serve.py` (Python 3), then open <http://localhost:8765/index.html>. On Windows, double-click `tools/serve.cmd`. Set `PORT` to use another port, for example `PORT=8780 node tools/serve.mjs`.
- **Any static web server** works: the `app/` folder is the whole viewer. See `docs/DISTRIBUTION.md` for hosting your own copy.

The bundled servers listen on `127.0.0.1` only and send no-cache headers.

**Install as an app:** in Chrome or Edge, use the install icon in the address bar. The app then opens in its own window and works offline. Its service worker caches only the app's own files, never anything from your folder. Install it from the address you will keep using, because an installed app belongs to its address.

**It will not work:**

- when `index.html` is opened directly (a `file://` address), because the folder picker is blocked there;
- in an editor's built-in preview browser, which may replace the native folder dialog.

## Features

**Pages:** Overview, Dashboard, Focus, Pipeline, Timeline, Compare, Matrix, All requirements, a page per spec and per change, and Branches when you have several sources. Requirement IDs are links. **Print** on a spec or a requirement gives a clean sheet with every scenario written out.

**Archive readiness:** each in-progress change shows a checklist:

- every task is done;
- nothing is left to write;
- every named spec is written;
- every requirement has a scenario;
- what the change modifies or removes exists in the main specs, and what it adds is not already there;
- a note appears when another change touches the same requirements.

The viewer only reports. It never archives.

**Editing:** nothing is saved until you press Save.

- **Edit** on a requirement card rewrites only that requirement and leaves the rest of the file byte for byte as it was.
- **Edit raw file** edits any file as text.
- Ticking a task writes that one line to `tasks.md`. Archived changes are read-only.
- Before every write, the viewer re-reads the file and refuses to save if it changed on disk. Your typed text stays in the form.
- Reloading and closing the tab ask first when there is unsaved text.

Keep the folder under version control and review the diff.

**Several folders (sources):** if you keep each branch in its own git worktree, pick the folder that holds them. Every sub-folder (up to two levels down) that has an `openspec` folder becomes a source, and a switcher appears in the header.

- Each source is labelled with its git branch, or with its folder name when there is no git. You can rename it, hide it or choose the **base** in Settings.
- A source shows its working copy, including uncommitted edits.
- The **Branches** page, which is read-only, does three things:
  - flags possible overlap: the same change or requirement written differently in two sources;
  - compares each source with the base, or any two sources down to the requirement;
  - lists git branches that are not checked out in a folder.
- The viewer reads folders, not git history, and never commits or merges.

**Keyboard:** `Ctrl+K` jumps to anything, `/` searches, and `g` followed by a letter goes to a page. `j` / `k` move between requirements, `e` edits, `p` prints, `y` copies a link, `[` collapses the menu on the left to icons and counts, or expands it (also the button at the top left; the choice is kept). Press `?` for the full list.

**Settings** (⚙) are stored in this browser only, on one tab per topic:

- **Requirement IDs**
  - **Requirement ID patterns:** one regular expression per line. Built in: IDs such as `REQ-12` or `LNK-03` (a capital-letter prefix, a dash and a number). An **Add** button puts in another style some teams use: `ADR 0021` (architecture decision records). Any other style can be typed in as a pattern, such as `Matrix rows? \d+` for `Matrix row 3`.
  - **ADR folder:** with the ADR pattern on, a link such as `ADR 0021` that no requirement carries opens the record from this folder of the repository, read only (a file such as `0021-title.md`). Default `docs/adr`; empty opens nothing. When the record has no file yet, the page lists the openspec files that mention it, such as the change that plans it. The Dashboard counts the records and the cited ones in a Decision records tile, and its Spec health lists every record cited but not written. When the openspec folder cites ADRs but the ADR pattern is not in the list, the tile and this setting say so, and the tile's **Add the ADR pattern** link adds it. ADRs are not part of OpenSpec.
- **Code & AI agents**
  - **Code search link:** an `http:` or `https:` address with `{id}` in it, for example `https://example.com/search?q={id}`. It adds a search icon next to each ID. The viewer makes no request itself.
  - **Agent instructions:** the two lines that ask AI agents to give requirements IDs and to write them in tests and code, with Copy buttons (see [Tracing requirements to tests and code](#tracing-requirements-to-tests-and-code)).
- **Changes & checks**
  - **"Not written yet" line:** the proposal line that introduces items still to write.
  - **Quiet days** (default 7): when an in-progress change's files have had no edit for this long, it shows in "Gone quiet". This is hidden when file dates look like a fresh clone.
  - **Checks:** a warning before editing a main spec directly, and a Dashboard list of requirements that no change explains.
- **Sources**, with several sources: rename, hide or choose the base.

## Tracing requirements to tests and code

**Scan code**, in the top bar of every page, lists, on each requirement card, the test files, code files and docs that mention its ID: a section each for tests, code and docs, with one row per file. Click a file to list every line that mentions the ID, with its number. The scan runs only when you press the button. It reads files only: it writes nothing, sends nothing and asks for no new permission.

After a scan:

- each card's header has a chip such as "2 test files · 1 code file", amber when no test mentions the requirement; a click opens the file list;
- the requirement list beside a spec has a green dot for each requirement a test mentions, and an amber one for the others;
- All requirements gets a Test files column (0 in amber, each count opens the card's file list) and a **No test** box;
- the Dashboard's **With a test** tile counts the main-spec requirements a test mentions and links to the list of the others;
- the Focus page's **Tests** tab lists each requirement the change adds or changes, with its test files.
- a card with no test says what the scan looks for, so you can see why a test you know of is not counted.

Each line in the list shows its words without the comment or string marks around them, and marks the ID. Hover over the line to see it as it is in the file. A line of code is shown as it is.

- The marks are known for Python, JavaScript and TypeScript, the C family (Java, Kotlin, C#, C, C++, Rust, Swift, Dart, PHP), Go, Ruby, shell, YAML, TOML, Elixir, SQL, Lua, CSS, HTML, XML, Markdown and Gherkin, by file extension.
- The scan follows block comments and docstrings down each file, so a line inside one is known to be text even with no mark on it, and a mark inside a string is not taken for one.
- A file of any other kind shows its lines as they are.
- In Markdown, a line also loses its list, task, heading or quote mark, and shows `**bold**` and `` `code` `` as such. Other Markdown stays as written.
- A line longer than 200 characters is cut, and ends in "…".

The last scan of each source is kept in the browser, so it is still there after a reload. The scan bar then says it is from before the folder was last opened: files changed since are not shown until you scan again.

- **Scope:** the folder that holds the source's `openspec` folder. For `repo/service/openspec`, that is `service/`. If you pick the `openspec` folder itself, there is nothing to scan.
- **Matching:** the IDs from the main specs and the open changes, as exact text, or with `_` in place of `-` (a Python test name cannot hold `-`).
  - `LNK-03` matches `LNK_03` and `test_LNK_03_refuses`, credited to `LNK-03`.
  - It does not match `LNK-030`, `lnk-03` or `lnk_03`: the case must match.
  - It does match `LNK-03-b`.
  - Where a known ID is written exactly, it wins over another ID's `_` form. A `_` form that two IDs share counts for neither.
  - Where two known IDs match at one place, the longer one wins.
- **Docs and tests:**
  - A doc is a file under `docs/`, or named `*.md` or `*.rst`.
  - A test is a file under `test/`, `tests/`, `__tests__/` or `spec/`, or named `test_*.py`, `*_test.*`, `*.test.*`, `*.spec.*`, `*Test.java` or `*.feature`.
  - Every other file is code.
  - **Also count as tests** (Settings, Code tab) adds folders and file names, one per line: `e2e/` is a folder with that name anywhere, `/qa/` or `src/it/` a folder from the top only, and `*Tests.cs` a file name (`*` any text, `?` one character). These win over the docs rule.
- **Skipped:**
  - the folders `.git`, `node_modules`, `.venv`, `venv`, `.nox`, `.tox`, `dist`, `build`, `target`, `coverage`, `htmlcov`, `cdk.out` and caches;
  - other OpenSpec folders, and subfolders with their own `.git`, such as submodules;
  - files over 1 MB, and binary files;
  - entries in the root `.gitignore`, in the forms `name/`, `name`, `*.ext`, `/name/` and `/name` only;
  - the folders in **Skip when scanning** (Settings, Code tab), one per line: `generated` anywhere, `/generated` or `web/vendor` from the top only.

  When either setting changes, the scan bar says the last scan is out of date, and a dot on Scan code says so too, until you scan again.
- **Never opened:** `.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.jks`, `*.keystore`.
- **Limits:** the scan stops after 20,000 files or 200 MB, and says which limit it hit.

Write the exact ID in each test, in its title where the language allows (`it("LNK-03 …")`, `Scenario: LNK-03 …`), otherwise in a docstring or comment. Write it in a comment at the code too. A search for `LNK-03` also finds `LNK-030`, so put quotes around `{id}` in the code search link, or use IDs that are not prefixes of each other. A mention is not proof that a scenario is covered.

AI agents do not add IDs unless asked. Settings shows these two lines with Copy buttons, and says where each one is already found. It looks for the exact line, except its examples: `LNK-03` may be one of your own IDs, and `lnk_03` the same ID in that wrong form.

1. In `openspec/config.yaml` under `rules:` `specs:`:

```text
Start the name of every new requirement with an ID, the next free number with the prefix its capability already uses (for example LNK-04), or a new short prefix in capitals for a new capability. Never reuse or renumber an ID.
```

2. In `openspec/config.yaml` under `operations:` `apply:` `guidance:`, and in `CLAUDE.md` or `AGENTS.md`:

```text
When a requirement has an ID, write that exact ID (for example LNK-03) in each test that covers it, in the test title where the language allows, otherwise in its docstring or a comment. Also put it in a comment at the code that implements it. Never change its form, such as writing lnk_03.
```

## Limits

- Chrome and Edge on desktop only. The layout adapts to small windows and tablets, but phone browsers lack the folder picker.
- OpenSpec does not store stages and states such as "drafting". The viewer works them out from tasks and files.
- Timeline dates come from `created:` in `.openspec.yaml` and from archived folder names.
- Requirements are matched by spec and title, so a renamed requirement looks like one removed and one added.
- A carriage return on its own inside a line counts as a line break, as in Markdown, so it can cut a requirement title in two. The Dashboard lists the files that have one, and saving an edit writes it back as the file's own line ending.

## Development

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
| `tools/` | Local servers, the version sync, the build stamp, the changelog step of a release, icon rendering and `screenshots.cjs` (retakes `docs/screenshots/`) |
| `CHANGELOG.md` | What each version changed; each GitHub release takes its text from it |
| `test/unit/`, `test/bdd/`, `test/roundtrip.cjs` | Unit tests, browser scenarios, the round-trip check |
| `examples/openspec/` | A made-up OpenSpec folder for trying the viewer and for the tests |
| `docs/` | `DISTRIBUTION.md` (running and hosting), `RELEASING.md` (for maintainers) and the screenshots |

## Reporting a problem

Open an issue at <https://github.com/marfago-labs/openspec-explorer/issues> and include:

- the version, shown in the help dialog (`?`) and on the start screen, as it is written there (a copy built between releases says "not a release" and names its commit);
- your browser and its version;
- the steps you took, what you expected, and what happened;
- if you can, a small OpenSpec folder that shows the problem, with nothing private in it.

The viewer sends no error reports by itself. Only the hosted copy sends anything: a count of visits (see Quick start).

## Licence

MIT, copyright Marco Fago. See `LICENSE`.
