# Tracing requirements to tests and code

How **Scan code** finds the tests, code and docs that mention each requirement ID. For setting up your agent to write the IDs, see [the README](../README.md#set-up-your-agent-to-write-requirement-ids).

**Scan code**, in the top bar of every page, lists, on each requirement card, the test files, code files and docs that mention its ID: a section each for tests, code and docs, with one row per file. Click a file to list every line that mentions the ID, with its number. The scan runs only when you press the button. It reads files only: it writes nothing, sends nothing and asks for no new permission.

After a scan:

- each card's header has a chip such as "2 test files · 1 code file", amber when no test mentions the requirement; a click opens the file list;
- the requirement list beside a spec has a green dot for each requirement a test mentions, and an amber one for the others;
- All requirements gets a Test files column (0 in amber, each count opens the card's file list) and a **No test** box;
- the Dashboard's **With a test** tile counts the main-spec requirements a test mentions and links to the list of the others;
- the Focus page's **Tests** tab lists each requirement the change adds or changes, with its test files;
- a card with no test says what the scan looks for, so you can see why a test you know of is not counted.

Each line in the list shows its words without the comment or string marks around them, and marks the ID. Hover over the line to see it as it is in the file. A line of code is shown as it is.

- The marks are known for Python, JavaScript and TypeScript, the C family (Java, Kotlin, Scala, Groovy and Gradle, C#, C, C++, Rust, Swift, Dart, PHP), Go, Ruby, shell and PowerShell, R, Perl, Terraform, YAML, TOML, Elixir, SQL, Lua, CSS, SCSS and Less, HTML, XML, SVG, Vue, Svelte, Markdown and Gherkin, by file extension.
- The scan follows block comments and docstrings down each file, so a line inside one is known to be text even with no mark on it, and a mark inside a string is not taken for one.
- A file of any other kind shows its lines as they are.
- In Markdown, a line also loses its list, task, heading or quote mark, and shows `**bold**` and `` `code` `` as such. Other Markdown stays as written.
- A line longer than 200 characters is cut, and ends in "…".

The last scan of each source is kept in the browser, so it is still there after a reload. The scan bar then says it is from before the folder was last opened: files changed since are not shown until you scan again.

- **Scope:** the folder that holds the source's `openspec` folder. For `repo/service/openspec`, that is `service/`. If you pick the `openspec` folder itself, there is nothing to scan, and Scan code is switched off and says why. It is also switched off when no requirement has an ID.
- **Matching:** the IDs from the main specs and the open changes, as exact text, or with `_` in place of `-` (a Python test name cannot hold `-`).
  - `LNK-03` matches `LNK_03` and `test_LNK_03_refuses`, credited to `LNK-03`.
  - It does not match `LNK-030`, `lnk-03` or `lnk_03`: the case must match.
  - It does match `LNK-03-b`.
  - Where a known ID is written exactly, it wins over another ID's `_` form. A `_` form that two IDs share counts for neither.
  - Where two known IDs match at one place, the longer one wins.
- **Docs and tests:**
  - A doc is a file under `docs/`, or named `*.md`, `*.markdown` or `*.rst`.
  - A test is a file under `test/`, `tests/`, `__tests__/` or `spec/`, or named `test_*.py`, `*_test.*`, `*.test.*`, `*.spec.*`, `*Test.java` or `*.feature`.
  - Every other file is code.
  - The docs rule comes first, so a Markdown file under `test/` counts as a doc.
  - **Also count as tests** (Settings, **Code & AI agents** tab) adds folders and file names, one per line: `e2e/` is a folder with that name anywhere, `/qa/` or `src/it/` a folder from the top only, and `*Tests.cs` a file name (`*` any text, `?` one character). These win over the docs rule.
- **Skipped:**
  - the folders `.git`, `node_modules`, `.venv`, `venv`, `.nox`, `.tox`, `dist`, `build`, `target`, `coverage`, `htmlcov`, `cdk.out` and caches;
  - other OpenSpec folders, and subfolders with their own `.git`, such as submodules;
  - files over 1 MB, and binary files;
  - entries in the root `.gitignore`, in the forms `name/`, `name`, `*.ext`, `/name/` and `/name` only;
  - the folders in **Skip when scanning** (Settings, **Code & AI agents** tab), one per line: `generated` anywhere, `/generated` or `web/vendor` from the top only.

  When either setting changes, the scan bar says the last scan is out of date, and a dot on Scan code says so too, until you scan again.
- **Never opened:** `.env`, `.env.*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.jks`, `*.keystore`.
- **Limits:** the scan stops after 20,000 files or 200 MB, and says which limit it hit.

Write the exact ID in each test, in its title where the language allows (`it("LNK-03 …")`, `Scenario: LNK-03 …`), otherwise in a docstring or comment. Write it in a comment at the code too. A search for `LNK-03` also finds `LNK-030`, so put quotes around `{id}` in the code search link, or use IDs that are not prefixes of each other. A mention is not proof that a scenario is covered.
