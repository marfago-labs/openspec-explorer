# OpenSpec Explorer

[![npm](https://img.shields.io/npm/v/openspec-explorer)](https://www.npmjs.com/package/openspec-explorer) [![CI](https://github.com/marfago-labs/openspec-explorer/actions/workflows/ci.yml/badge.svg)](https://github.com/marfago-labs/openspec-explorer/actions/workflows/ci.yml) [![MIT licence](https://img.shields.io/badge/licence-MIT-blue)](LICENSE) [![Node 22 or later](https://img.shields.io/node/v/openspec-explorer)](package.json) [![No runtime dependencies](https://img.shields.io/badge/runtime%20dependencies-none-brightgreen)](package.json) [![Try it online at specexplorer.dev](https://img.shields.io/badge/try%20it%20online-specexplorer.dev-blue)](https://specexplorer.dev/)

A browser viewer and editor for an OpenSpec folder. It traces each requirement to the tests and code that mention its ID, checks whether a change is ready to archive, and shows your specs, changes and branches side by side. It runs in your browser: no install, no account, and your files stay on your computer.

![A requirement after a code scan: the two test files, one code file and one doc that mention LNK-03](docs/screenshots/scan.png)

**Try it now:** open <https://specexplorer.dev/> and click **Try the demo**. There is nothing to install, and nothing on your computer is read.

It's for developers who write specs with [OpenSpec](https://github.com/Fission-AI/OpenSpec), usually with an AI coding agent, and want to check what was specified, what changed and what is tested.

OpenSpec Explorer is an independent project. It is not affiliated with or endorsed by Fission AI or the OpenSpec project.

## Where it fits in the OpenSpec workflow

- **Explore and propose:** read a change's proposal, design, tasks and spec deltas as pages, with every requirement ID a link. Matrix and Compare show which changes touch the same requirements.
- **Apply:** tick tasks, edit one requirement in a form, and press **Scan code** to see which requirements no test mentions yet.
- **Archive:** each active change shows a checklist to go through before `/openspec-archive-change`: tasks done, specs written, a scenario for every requirement, and spec deltas that match the main specs. The viewer only reports. It never archives.

## Quick start

- **In the browser:** open <https://specexplorer.dev/>, click **Open openspec folder**, pick your `openspec` folder (or its parent) and allow read and write access.
- **On your computer:** run `npx openspec-explorer` (Node 22 or later). It serves the viewer on <http://localhost:8765/index.html> and opens the browser.

To open your own folder you need **Chrome or Edge** on a desktop. The viewer uses the File System Access API, which Firefox, Safari and phone browsers don't have. They can still run the demo. Open the viewer in a browser window next to your editor: an editor's built-in preview browser may not show the folder dialog.

The viewer reads the folder when you open it. When your agent has changed files, press **Reload** in the top bar to read them again. Your own edits are safe while an agent works: before every save the viewer reads the file again and refuses to save if it changed on disk.

**Privacy:** the hosted copy counts visits with Cloudflare Web Analytics, without cookies and without the names in the address. The local copy counts nothing.

## Set up your agent to write requirement IDs

The code scan finds requirements by their ID, such as `LNK-03`. AI agents do not add IDs unless asked. Add these two rules to `openspec/config.yaml` (or add the lines to the `rules:` and `operations:` you already have). OpenSpec adds them to the instructions it gives your agent when it writes specs and when it applies a change.

```yaml
rules:
  specs:
    - Start the name of every new requirement with an ID, the next free number with the prefix its capability already uses (for example LNK-04), or a new short prefix in capitals for a new capability. Never reuse or renumber an ID.
operations:
  apply:
    guidance:
      - When a requirement has an ID, write that exact ID (for example LNK-03) in each test that covers it, in the test title where the language allows, otherwise in its docstring or a comment. Also put it in a comment at the code that implements it. Never change its form, such as writing lnk_03.
```

You can also put the second line in `CLAUDE.md` or `AGENTS.md`. Settings (⚙, **Code & AI agents** tab) shows both lines with Copy buttons and says where each one is already found.

After the agent applies a change, press **Scan code**. Each requirement card lists the test, code and doc files that mention its ID, and requirements that no test mentions are marked in amber. The scan is a plain text search: it uses no AI model, gives the same answer each time, and shows the file and line of every match. A mention is not proof that a scenario is covered. [docs/SCANNING.md](docs/SCANNING.md) explains how IDs are matched and which files are read.

## How it relates to the OpenSpec tools

OpenSpec has tools of its own. This viewer works alongside them and does not replace any of them.

- **`openspec validate`** checks the structure of specs and changes. Keep running it, in CI too. The viewer's own checks are on its Dashboard and in each change's archive checklist, and they are not a substitute for it.
- **`openspec view`** prints a one-screen summary in the terminal. The viewer has a page for every spec, change and requirement, with links between them.
- **The `openspec-verify-change` skill** asks your agent to review its own work against the change. The viewer's archive checklist and code scan use no model: they read the files and give the same result each time.
- **OpenSpec Desktop** (beta, macOS) is for exploring, drafting and reviewing changes with an agent. The viewer reads and checks a folder in desktop Chrome or Edge on any system, without signing in, and traces requirements to tests.

## What it does

- **Trace requirements to tests and code.** **Scan code** lists the tests, code and docs that mention each requirement ID, and points out the requirements no test mentions.
- **See the whole folder at once.** Overview, Dashboard, Pipeline, Timeline, Matrix and Compare show your specs and changes from different angles.
- **Know when a change is ready to archive.** Each active change shows a checklist, as above.
- **Check spec health.** The Dashboard lists problems such as requirements with no scenario, statements without SHALL and changes that are done but not archived.
- **Edit safely.** Change one requirement in a form, or any file as text. Nothing is saved until you press Save, and the viewer won't overwrite a file that changed on disk.
- **Compare branches.** If each change or agent works in its own git worktree, pick the folder that holds them: each worktree becomes a source, the Branches page flags the same requirement written differently in two of them, and you can compare any two.
- **Link decision records.** If your team keeps architecture decision records (ADRs) next to its specs, a reference such as `ADR 0021` opens the record, and the Dashboard lists records that are cited but not written. ADRs are not part of OpenSpec; see [Decision records](docs/FEATURES.md#decision-records-adrs).
- **Keep your files private.** The viewer reads and writes your folder in the browser and never sends it anywhere.

All of this works in the [demo](https://specexplorer.dev/): click **Try the demo**, and a short tour shows you around. Nothing on your computer is read.

The pages, checks and settings are described in [docs/FEATURES.md](docs/FEATURES.md).

## Gallery

The screenshots use the made-up folder in `examples/openspec`, with a little made-up code next to it for the code scan.

| | |
|---|---|
| ![Overview: capabilities, active changes and archived changes as cards](docs/screenshots/overview.png) | ![Dashboard: counts, charts and spec-health checks](docs/screenshots/dashboard.png) |
| **Overview.** Recently edited files, changes that have gone quiet, and a card per capability and active change. | **Dashboard.** Counts, charts (each with a table view) and spec-health checks. |
| ![A requirement card after a code scan: the files that mention LNK-03, each as test, code or doc with path, line and the matching text](docs/screenshots/scan.png) | ![The Focus page: the change you are working on, its next open tasks, its specs and requirements](docs/screenshots/focus.png) |
| **Code scan.** The tests, code and docs that mention each requirement ID. | **Focus.** The change you are working on: its next tasks (tick them to write `tasks.md`), its specs, and its overlap with other changes. |
| ![Matrix: requirements as rows, changes as columns, each cell showing added, modified or removed](docs/screenshots/matrix.png) | ![The edit form for one requirement: title, statement and scenarios, with a warning that this is a main spec](docs/screenshots/edit.png) |
| **Matrix.** Requirements × changes: who added, modified or removed what, and which requirements several changes touch. | **Edit.** One requirement as a form. Only that requirement is rewritten. |

<details>
<summary><b>More screenshots</b></summary>

| | |
|---|---|
| ![Pipeline: changes by stage, with the state of each spec they build](docs/screenshots/pipeline.png) | ![Timeline: changes as bars on a date axis, and a dated list](docs/screenshots/timeline.png) |
| **Pipeline.** Changes by stage, with the state of each spec they build. Archived changes fold to one line, and the newest 5 show. | **Timeline.** One bar per change, from start to archive. |
| ![Compare: two changes side by side](docs/screenshots/compare.png) | ![A change page: stage strip, specs in this change, and the requirements each adds or modifies](docs/screenshots/change.png) |
| **Compare.** Two changes side by side. | **A change.** Stage strip, archive-readiness checklist, and tabs for tasks, spec changes, design and files. |
| ![A spec page with requirement cards and scenarios as GIVEN, WHEN, THEN columns](docs/screenshots/spec.png) | ![Settings: ID patterns, the code search link, and the two agent instructions with Copy buttons and a note on where each is already found](docs/screenshots/settings.png) |
| **A spec.** Requirement cards; scenarios as a list or as GIVEN / WHEN / THEN columns. | **Settings.** ID patterns, code search link, and the two agent instructions. |
| ![Keyboard shortcuts overlay](docs/screenshots/shortcuts.png) | ![The dashboard in the dark theme](docs/screenshots/dark.png) |
| **Shortcuts.** Press `?` anywhere. | **Dark theme.** |

</details>

## Running it

- **npm:** `npx openspec-explorer`. Options: `--port <n>`, `--no-open`, `--version`, `--help`. If port 8765 is busy, it opens the viewer already running there or uses the next free port.
- **From a clone:** `node tools/serve.mjs` (Node 22+) or `python tools/serve.py` (Python 3), then open <http://localhost:8765/index.html>. On Windows, double-click `tools/serve.cmd`. Set `PORT` to use another port, for example `PORT=8780 node tools/serve.mjs`.
- **Any static web server** works: the `app/` folder is the whole viewer. See [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) for hosting your own copy.

The bundled servers listen on `127.0.0.1` only and send no-cache headers.

**Install as an app:** in Chrome or Edge, use the install icon in the address bar. The app then opens in its own window and works offline. Its service worker caches only the app's own files, never anything from your folder. Install it from the address you will keep using, because an installed app belongs to its address.

**The folder it reads:** the standard OpenSpec layout.

```
openspec/
  specs/<capability>/spec.md
  changes/<change>/{proposal,design,tasks}.md, .openspec.yaml, specs/<capability>/spec.md
  changes/archive/<date>-<change>/...
  config.yaml
```

To try it on an example, clone this repository and pick `examples/openspec`.

**It will not work:**

- when `index.html` is opened directly (a `file://` address), because the folder picker is blocked there;
- in an editor's built-in preview browser, which may replace the native folder dialog.

## Limits

- Opening your own folder needs Chrome or Edge on a desktop. The layout adapts to small windows and tablets, and the demo runs in any browser, but phone browsers lack the folder picker.
- The viewer does not watch the folder. Press **Reload** to read changes made outside it.
- OpenSpec does not store stages and states such as "drafting". The viewer works them out from tasks and files.
- Timeline dates come from `created:` in `.openspec.yaml` and from archived folder names.
- Requirements are matched by spec and title, so a renamed requirement looks like one removed and one added.
- A carriage return on its own inside a line counts as a line break, as in Markdown, so it can cut a requirement title in two. The Dashboard lists the files that have one, and saving an edit writes it back as the file's own line ending.

## More

- [docs/FEATURES.md](docs/FEATURES.md): the pages, Focus, archive readiness, editing, several folders, keyboard, settings and decision records (ADRs)
- [docs/SCANNING.md](docs/SCANNING.md): how the code scan matches IDs, which files count as tests, and what it skips
- [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md): running and hosting your own copy
- [CONTRIBUTING.md](CONTRIBUTING.md): development, tests, CI and the repository layout
- [CHANGELOG.md](CHANGELOG.md): what each version changed

## Reporting a problem

Open an issue at <https://github.com/marfago-labs/openspec-explorer/issues> and include:

- the version, shown in the footer of every page and in the help dialog (`?`), as it is written there (a copy built between releases says "not a release" and names its commit);
- your browser and its version;
- the steps you took, what you expected, and what happened;
- if you can, a small OpenSpec folder that shows the problem, with nothing private in it.

The viewer sends no error reports by itself. Only the hosted copy sends anything: a count of visits (see Quick start).

## Licence

MIT, copyright Marco Fago. See `LICENSE`.
