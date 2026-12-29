# Features in detail

The pages, checks and settings of OpenSpec Explorer. For tracing requirements to tests, see [SCANNING.md](SCANNING.md).

## Pages

Overview, Dashboard, Focus, Pipeline, Timeline, Compare, Matrix, All requirements, a page per spec and per change, a page per decision record when ADRs are on, and Branches when you have several sources. Requirement IDs are links. **Print** on a spec or a requirement gives a clean sheet with every scenario written out.

## Focus

Pick the change you are working on. It stays in the top bar on every page: its name opens Focus, and its switch narrows the menu, All requirements and Matrix to the change's specs. With no focus the top bar says "No focus"; a click opens Focus to pick one. The focused change has a ★ wherever it is named.

## Archive readiness

Each in-progress change shows a checklist:

- every task is done;
- nothing is left to write;
- every spec named in the proposal is written;
- every requirement has a scenario;
- what the change modifies or removes exists in the main specs, and what it adds is not already there;
- a note appears when another active change touches the same requirements, so you can agree which is archived first.

The viewer only reports. It never archives.

## Editing

Nothing is saved until you press Save.

- **Edit** on a requirement card rewrites only that requirement and leaves the rest of the file byte for byte as it was.
- **Edit raw file** edits any file as text.
- Ticking a task writes that one line to `tasks.md`. Archived changes are read-only.
- Before every write, the viewer re-reads the file and refuses to save if it changed on disk. Your typed text stays in the form.
- Reloading and closing the tab ask first when there is unsaved text.

Keep the folder under version control and review the diff.

## Several folders (sources)

If you keep each branch in its own git worktree, pick the folder that holds them. Every sub-folder (up to two levels down, and up to 40 of them) that has an `openspec` folder becomes a source, and a switcher appears in the header.

- Each source is labelled with its git branch, or with its folder name when there is no git. You can rename it, hide it or choose the **base** in Settings.
- A source shows its working copy, including uncommitted edits.
- The **Branches** page, which is read-only, does three things:
  - flags possible overlap: the same change or requirement written differently in two sources;
  - compares each source with the base, or any two sources down to the requirement;
  - lists git branches that are not checked out in a folder.
- The viewer reads folders, not git history, and never commits or merges.

## Keyboard

`Ctrl+K` jumps to anything, `/` searches, and `g` followed by a letter goes to a page. `j` / `k` move between requirements, `e` edits, `p` prints, `y` copies a link, `[` collapses the menu on the left to icons and counts, or expands it (also the button at the top left; the choice is kept). Press `?` for the full list.

## Settings

Settings (⚙) are stored in this browser only, on one tab per topic:

- **Requirement IDs**
  - **Requirement ID patterns:** one regular expression per line. Built in: IDs such as `REQ-12` or `LNK-03` (a capital-letter prefix, a dash and a number). An **Add** button puts in another style some teams use: `ADR 0021` (architecture decision records). Any other style can be typed in as a pattern, such as `Matrix rows? \d+` for `Matrix row 3`.
  - **ADR folder:** where the decision records are read from, `docs/adr` by default. See [Decision records (ADRs)](#decision-records-adrs).
- **Code & AI agents**
  - **Code search link:** an `http:` or `https:` address with `{id}` in it, for example `https://example.com/search?q={id}`. It adds a search icon next to each ID. The viewer makes no request itself.
  - **Agent instructions:** the two lines that ask AI agents to give requirements IDs and to write them in tests and code, with Copy buttons (see [Set up your agent to write requirement IDs](../README.md#set-up-your-agent-to-write-requirement-ids)).
  - **Scanning the code:** **Also count as tests** adds test folders and file names, and **Skip when scanning** adds folders the scan leaves out. See [SCANNING.md](SCANNING.md).
- **Changes & checks**
  - **"Not written yet" line:** the proposal line that introduces items still to write.
  - **Quiet after** (default 7 days): when an in-progress change's files have had no edit for this long, it shows in "Gone quiet" on the Overview. This is hidden when file dates look like a fresh clone.
  - **Checks:** a warning before editing a main spec directly, and a Dashboard list of requirements that no change explains.
- **Sources**, with several sources: rename, hide or choose the base.

## Decision records (ADRs)

If your team keeps architecture decision records next to its specs, the viewer links them too. ADRs are not part of OpenSpec.

- **Turn it on:** in Settings, press **Add** next to the ID patterns to add the `ADR 0021` style. When the openspec folder cites ADRs but the pattern is off, the Decision records tile on the Dashboard and the setting say so, and the tile's **Add the ADR pattern** link adds it for you.
- **Links:** a reference such as `ADR 0021` that no requirement carries opens the record read only, from the ADR folder of the repository (`docs/adr` by default, a file such as `0021-title.md`). An empty ADR folder setting opens nothing.
- **A record not written yet:** its page lists the openspec files that mention it, such as the change that plans it.
- **Dashboard:** a Decision records tile counts the records and the cited ones, and Spec health lists every record cited but not written.
