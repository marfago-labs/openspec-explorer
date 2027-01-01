# Changelog

Notable changes to OpenSpec Explorer, newest first. Versions follow [semantic versioning](https://semver.org/).

## Unreleased

### Added

- The start screen says what the viewer is for, in a heading and one sentence above "Try the demo". It goes away once a folder is open.
- Search engines and link previews get a real description. The page title now says "OpenSpec Explorer: browse and edit OpenSpec specs", and every copy has a description and preview text. The hosted copy also gets its address, a preview picture and a description of the app as structured data, plus a robots.txt and a sitemap.xml, all added when it is published. The npm package and local runs don't get these. The structured data is never run, and the page's security policy is unchanged.

### Fixed

- Tables written in Markdown are shown as tables, as on GitHub, in designs, proposals, requirements, ADR records and any Markdown file the viewer opens. Before, each row showed as a line of text with its pipes, and the `|---|` row under the header showed too. Cells keep their code, bold, links and IDs, `:---:` and `---:` in the row under the header centre or right-align a column, `\|` is a pipe inside a cell, and a row with fewer cells than the header gets empty ones. A table wider than the page scrolls sideways in its own box.
- `code` inside **bold** text is shown as code. Before, its backticks showed as text, so "**checked with `isValid()`**" read with the backticks. As on GitHub, `**` next to a space on the inside is no longer bold, so "** note **" stays as written.

## 0.3.0 - 2026-12-29

### Added

- When the openspec folder cites ADRs but no ID pattern reads ADR numbers, the Dashboard's Decision records tile says so ("The openspec folder cites ADR 0021 and 3 more, but ADR records are off") with an "Add the ADR pattern" link that turns ADR records on in one click and keeps that in Settings. Under the ADR folder, Settings says the same as you type, until the pattern is added. Before, an ADR folder set without the pattern showed nothing and did not say why. The ADR pattern stays off by default, and an empty ADR folder setting still means no ADR records and no hint.
- The hosted copy offers a demo on its start screen: "Try the demo" opens a made-up project held in the browser tab, so nothing on your computer is read or written. The project has two checkouts of one repository (main, and a worktree of a branch), with specs, active and archived changes, code, tests and ADRs, so every view has something to show: the Dashboard's test and ADR counts, Pipeline, Timeline, Compare, Matrix, Branches, the code scan and an ADR record. A short tour opens each view in turn and points at its menu entry; it starts once, and the demo bar and the help can start it again. Edits and settings in the demo last until the page is reloaded, a reload opens the demo again, and "Leave the demo" or opening your own folder goes back to your saved settings. The demo also works in browsers that cannot open folders. The npm package and local runs do not offer it.
- Two code scan settings on the Settings Code tab, on top of the built-in rules. "Also count as tests" takes folders (`e2e/` anywhere, `/qa/` or `src/it/` from the top) and file names (`*Tests.cs`). "Skip when scanning" takes folders to leave out, such as generated or vendored code. The tab shows what the scan counts as a test, with your additions, as you type. A line that cannot work is refused with the reason. After a change, the scan bar says the last scan is out of date until you scan again.
- For a team that keeps ADRs (the ADR pattern is on and the ADR folder exists), the Dashboard's Spec health lists "Decision records cited but not written": each ADR the openspec folder cites with no file yet, the active change that cites it, and a link to the record's page. It is info, so it never counts as a health finding. The ADR folder is read once each time the openspec folder is opened or reloaded. A Decision records tile beside the others counts the records in the ADR folder and the ones the openspec folder cites, and says "all written" or links to those not written.
- After a code scan, each bar of the Dashboard's "Requirements per capability" splits into the requirements a test mentions (green), those none mentions (amber) and those with no ID to look for (grey), the colours of the dots beside a spec. Its table gains the columns With a test, No test and No ID.
- The change you focus on has a ★ wherever a change is named: the menu, the Overview, Pipeline, Timeline, Compare, Matrix, Branches and Dashboard, a delta spec's "Delta spec of change" line and a card's "modified by" badge. Pointing at it says "Your focus".
- The menu on the left can be collapsed to a narrow rail of icons and counts, to give the page more width: the menu button at the top left, or the `[` key, collapses and expands it, and the choice is kept for the next visit. In the rail, a section's icon (Specs, Active changes, Archive) expands the menu at that section, and the section holding the open page is marked. On a narrow screen the button still slides the menu in.
- The start screen and the help dialog say whether this copy is a release (`0.2.0`), a build between releases (`0.2.0+3 (abc1234)`, marked "not a release"), or local files (`0.2.0 (local files)`).
- A narrow footer at the bottom of every screen, as in a web console: the version, "© 2026 Marco Fago" ("© 2026" on phones narrower than 420 pixels), the MIT licence of this copy, the source code and where to report a problem. On the hosted copy it also holds the notice that visits are counted, cut short when the window is narrow (pointing at it shows it whole). On a phone it shows the links only; the help dialog still has the version and the notice. The notice of a new version now sits just above it.
- The help dialog links to the source code, the README, the changelog of this copy (at its release tag, or its commit between releases) and the issue tracker.
- The start screen says that your files stay on this computer and are never sent anywhere.
- The Dashboard lists Markdown files that contain a carriage return on its own inside a line.
- The requirement list beside a spec marks the last requirements when the page is scrolled to the bottom, and the one picked in the list. `j` and `k` go on from the picked requirement.
- The hosted copy counts visits with Cloudflare Web Analytics: no cookies, and the address is sent without the part after `#` or `?`. Its start screen and help dialog say so. The npm package does not include it.
- When a new version is published, an open page says so and offers "Reload page" or "Later". It never reloads by itself, so an open folder and unsaved edits are not lost. It checks every half hour, and when the tab is shown again after ten minutes or more. After "Later", a New version button at the top brings the notice back, and the help dialog says which version is available, with its own Reload page button. The help dialog can also check at once ("Check for a new version"); offline it says it could not check. The `?` key opens the help before a folder is open too, so it can be reached on a narrow screen, where its button is hidden.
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

- The hosted copy moved to <https://specexplorer.dev/>. The old address redirects there.
- Pipeline keeps the board short. An archived change's card shows its name, its tasks and one line, such as "3 specs · 2 added, 6 modified, 2 removed", with a "Show details" button for the rest; the card itself still opens the change. The Archived column shows the 5 newest and a "Show N older" button, in place of a note pointing at the menu. A change in progress that touches more than 4 specs lists the first 3 and a "+N more specs" button. A button never hides a single card or spec. Each page visit starts folded.
- Settings shows one tab at a time: Requirement IDs, Code & AI agents, Changes & checks, and Sources when there are several. A mistake found when saving opens the tab where it can be fixed.
- Only IDs such as `REQ-12` are built in. `ADR 0021` is not part of OpenSpec: Settings offers an Add button for it. Other styles, such as `Matrix row 1-2`, can be typed in as patterns of your own. Patterns you have already saved in Settings are kept as they are.
- The Branches page is easier to read: each part is a panel, the summary of each source against the base comes first, each column of the summary says what it counts, and Changes and Main specs show how many rows they hold.
- The focus change and its scope switch are in the top bar, on every page, instead of in the menu. With no focus it says "No focus" and opens Focus to pick one; with every change archived it says "No change in progress". On a phone the switch stays and the name folds into the mark. The menu box and the "Scoped to the focus" line at the top of Requirements and Matrix are gone.

### Fixed

- The code scan counts a `.markdown` file as a doc, as it does a `.md` file. Before, it was counted as code, although its lines were shown as Markdown.
- Back and Forward return to where you were on the page. Before, following a link and going back always showed the previous page from the top, so on a long Overview, list or spec you had to find your place again. Each step of the browser history keeps its own position, also across a reload. A new link still opens at the top, or at the requirement it names; the same link clicked again opens at the top; a page drawn again in place, after a scan, Reload or the ADR folder being read, stays where it is. Saving a requirement still shows it at the top of the page. Leaving a page while it was still scrolling smoothly no longer carries that scroll onto the next page.
- The Focus count no longer runs past the edge of the collapsed menu when a change has many tasks ("30/34" was cut to "30/3"). The collapsed menu now shows the tasks left, such as `4`, or ✓ when every task is done; the full menu still shows `30/34`. Pointing at Focus says what the count is: "30 of 34 tasks done in" the change.
- Settings no longer says an AI-agent line is missing when you changed its examples to your own prefix, such as `ABC-14` for `LNK-04` and `abc_3` for `lnk_03`. Every other word must still match.
- Scan code moved to the top bar, next to Reload, the same on every page, instead of a button on the Dashboard and All requirements only. Before a scan it says "Scan code", while scanning "Scanning…", and after "Scan again", with when the scan ran and how many files it read in its tooltip. A dot on it says the scan settings changed since the last scan. When there is nothing to scan (the openspec folder itself is open, or no requirement has an ID) it stays in its place, faded, and says why, also in the status line when pressed. On a narrow screen it is an icon. So that the top bar stays one row whatever fonts the system draws, it uses shorter labels where it is tight: "Open folder" from 641 to 1440 pixels, and Reload as an icon, with no Ctrl K hint in the search box, from 641 to 1100. The scan bars on the Dashboard and All requirements keep what the scan found.
- In the list beside a spec, a row with no dot says why: "Scan code, at the top, shows which tests mention each requirement", "it has no ID, so the code scan cannot look for it", or, with the openspec folder itself open, to open the repository folder instead.
- Every scroll bar (the menu, the page, the list beside a spec, the settings, the dialogs) is thin, in the theme's colours, and drawn only while the pointer is over its area or the area holds the focus.
- After an update, the hosted copy no longer shows a new script with an older stylesheet kept by the browser, which could leave the list's state bars grey: its offline helper now asks the server again for each file.
- The demo's tour box no longer slides off the left edge when the window is made narrow and then wide again.
- In a short window, the Settings tabs were squeezed until their labels were cut off and the underline sat on them. Now only the settings themselves get shorter and scroll, so the tabs and the Save button stay whole.
- The menu button at the top left is a plain icon, with no box until you point at it, so it no longer looks like a second logo beside the app's. It sits over the menu's icons at every width, full or collapsed to a rail, and the top bar no longer squeezes it just above 900 pixels.

- The Dashboard's charts count in the same blue as links and highlights, so the page has one blue, and colour beyond it always means a state.
- In "Scenarios per requirement", the 0 column is amber, as "no test" is, when some requirements have no scenario, and its tooltip says each needs one. Before, it was red, the colour of a removed requirement.
- The Dashboard's "What each change did to the requirements" bars use the same colours as the ADDED, MODIFIED and REMOVED badges: green, amber and red. Before, they were blue, orange and green, so green meant added on a card and removed on the Dashboard.
- A requirement card's Copy link, Print and Edit buttons no longer stay on screen after a click on its test chip or on one of them. They show while the card is pointed at, or when the keyboard reaches them.
- On a screen 900 pixels wide or less, a requirement card's Copy link, Print and Edit buttons show without hovering. They wrap onto a line of their own there, and hidden until hover they left an empty band under the title.
- In the list beside a spec, the bar beside each requirement is green, amber or red when it is added, modified or removed, as the badges on the cards: on a change's delta spec, and on a main spec by what an active change does to it or, when none does, by the latest archived change that touched it, as the "ADDED by …" chip on the card. Grey when no change kept here touches it. The dot beside the ID still shows whether a test mentions it. Pointing at a row says what its bar and its dot mean, such as "Bar, green: added by 2026-12-03-add-links (archived)" and "Dot, green: 2 test files mention it, and 1 code file" (from the last code scan; before a scan, that scanning the code shows the tests).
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
