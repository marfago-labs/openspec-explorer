# Changelog

Notable changes to OpenSpec Explorer, newest first. Versions follow [semantic versioning](https://semver.org/).

## Unreleased

### Added

- The start screen and the help dialog say whether this copy is a release (`0.2.0`), a build between releases (`0.2.0+3 (abc1234)`, marked "not a release"), or local files (`0.2.0 (local files)`).
- The help dialog links to the source code, the README, the changelog of this copy (at its release tag, or its commit between releases) and the issue tracker.
- The start screen says that your files stay on this computer and are never sent anywhere.
- The Dashboard lists Markdown files that contain a carriage return on its own inside a line.
- The requirement list beside a spec marks the last requirements when the page is scrolled to the bottom, and the one picked in the list. `j` and `k` go on from the picked requirement.
- The hosted copy counts visits with Cloudflare Web Analytics: no cookies, and the address is sent without the part after `#` or `?`. Its start screen and help dialog say so. The npm package does not include it.
- When a new version is published, an open page says so and offers "Reload page" or "Later". It never reloads by itself, so an open folder and unsaved edits are not lost. It checks every half hour, and when the tab is shown again after ten minutes or more.
- On a change's Spec changes tab, each spec's name links to that spec as it is now. A spec the change adds, which does not exist yet, says it will be created when the change is archived.
- On a change's Tasks tab, a green bar marks each task that is done and a red bar each one that is not. The bar changes as soon as a box is ticked.
- What the code scan found shows where you already look:
  - each requirement card's header has a chip such as "2 test files · 1 code file", amber when no test mentions it; a click opens the file list;
  - the requirement list beside a spec has a green dot for each requirement a test mentions and an amber one for the others;
  - All requirements names its column "Test files", shows 0 in amber, links each count to the card's file list, and has a "No test" box;
  - the Dashboard has a "With a test" tile, which before a scan says how to find out and after it links to the requirements with no test;
  - the Focus page has a Tests tab: each requirement the change adds or changes, and its test files.
- The code scan also finds an ID written with `_` in place of `-`, as in a Python test name (`test_LNK_03_refuses`). The case must still match.
- The file list on a requirement card has a section each for tests, code and docs ("Tests (0)" when none), one row per file; a click lists every line. Each line shows its words without the comment or string marks of its language, with the ID marked; hovering it shows the line as it is. A Markdown line shows its bold and code, and a line cut at 200 characters ends in "…".
- A requirement card with no test says what the scan counts as a test, so you can see why a test you know of is not counted.
- The last code scan of each source is kept between visits and when the folder is reloaded. The scan bar says it is from before the folder was last opened until you scan again.
- With the ADR pattern on, a link such as `ADR 0021` that no requirement carries opens the decision record, read only, from the ADR folder set in Settings (default `docs/adr`), with a link to the requirements that mention it. Before, it opened an empty requirement search.

### Changed

- Settings shows one tab at a time: Requirement IDs, Code & AI agents, Changes & checks, and Sources when there are several. A mistake found when saving opens the tab where it can be fixed.
- Only IDs such as `REQ-12` are built in. `ADR 0021` and `Matrix row 1-2` are not part of OpenSpec: Settings offers an Add button for each. Patterns you have already saved in Settings are kept as they are.
- The Branches page is easier to read: each part is a panel, the summary of each source against the base comes first, each column of the summary says what it counts, and Changes and Main specs show how many rows they hold.
- The focus change and its scope switch are in the top bar, on every page, instead of in the menu. With no focus it says "No focus" and opens Focus to pick one; with every change archived it says "No change in progress". On a phone the switch stays and the name folds into the mark. The menu box and the "Scoped to the focus" line at the top of Requirements and Matrix are gone.

### Fixed

- An ADR with no file in the ADR folder now lists the openspec files that mention it, with the lines, and names the active change that plans it, so a record not written yet reads as such. Before, it said only that no file was found.
- The archive checklist states the fact for a check that is open, such as "14 of 20 tasks still open" or "No tasks yet" (with whether `tasks.md` is missing or has no tasks written as `- [ ] …`), and shows the goal, such as "Every task is done", once it is met. Before, an open check showed its goal, and a change without tasks read "Every task is done" next to "Open".
- A Markdown link, `[text](target)`, shows only its text: as the ID's own link when the text is an ID such as `ADR 0021`, as a link in a new tab for a web address, and otherwise as text with the target on hover. Before, the brackets and the target were shown.
- A carriage return on its own inside a line counts as a line break, as in Markdown, both in the parser and on the page. A requirement title that holds one is no longer lost, and a task list shows every task it counts.
- The All requirements count in the menu is the number of requirements the page lists: it follows the Current, In progress and Archived boxes and, scoped to a focus change, the specs that are shown, and the Specs section names the change's new specs, or says that the change names none.
- The Branches count in the menu leaves out the base, so it matches the rows of the summary on the Branches page. The Pipeline count stays the number of active changes: the page now says how many are active and how many archived, and hovering the menu item says the same.

## 0.2.0 - 2026-12-23

First public release.

### Added

- Pages: Overview, Focus, Dashboard, Pipeline, Timeline, Compare, Matrix, All requirements, and a page per spec and per change.
- Several sources at once, one folder per git worktree, with a Branches page that flags possible overlap and compares any two sources.
- Editing one requirement at a time, editing any file as text, and ticking tasks. A save is refused when the file changed on disk.
- Archive readiness: a checklist on each change in progress.
- Requirement IDs link to code: an optional code search link for each ID, and a read-only scan that lists the tests, code and docs that mention each ID.
- Two agent instructions in Settings, with Copy buttons and a note on where each one is already found.
- The `openspec-explorer` command (`npx openspec-explorer`), and an app that can be installed from the browser and works offline.
- A strict content security policy: only the site's own scripts run.
