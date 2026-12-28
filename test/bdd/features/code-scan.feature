Feature: Code scan (requirement-scan)
  As someone reading a spec
  I want to see which local tests, code and docs mention each requirement ID
  So that I can tell, without leaving the viewer, where a requirement is tested and built

  Background:
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And the folder "app" has the file "tests/test_links.py" saying "def test_create():\n    \"\"\"LNK-01: a short link is created\"\"\"\n"
    And the folder "app" has the file "src/links.py" saying "# LNK-01 builds the code\n# LNK-02 refuses a bad address\n"
    And the folder "app" has the file "docs/plan.md" saying "LNK-03 is planned for later\n"

  Scenario: SC-09 Nothing is scanned until asked
    Given I have opened the viewer
    When I go to "/reqs"
    Then the Scan code button says "Scan code"
    And the All requirements table has no Test files column
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then no requirement card shows code mentions

  Scenario: SC-05 SC-10 A card lists the files that mention its ID, by kind, with path and line
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-01" says "Mentioned in 1 test file, 1 code file"
    And the mentions of "LNK-01" list "test tests/test_links.py:2" and "code src/links.py:1"
    And the card of "LNK-03" says "Mentioned in 1 doc"
    And the card of "LNK-04" says "No test, code file or doc mentions LNK-04."

  Scenario: SC-10 The All requirements table gets a Test files column after a scan
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    Then the All requirements table has a Test files column
    And the Test files column says "1" for "LNK-01" and "0" for "LNK-02"

  Scenario: SC-11 The Dashboard lists main-spec requirements with an ID that no test mentions
    Given I have opened the viewer
    When I go to "/dashboard"
    Then the Dashboard has no check "Requirements with an ID that no test mentions"
    When I scan the code
    Then the Dashboard check "Requirements with an ID that no test mentions" lists "LNK-02"
    And the Dashboard check "Requirements with an ID that no test mentions" does not list "LNK-01"
    And the Dashboard check "Requirements with an ID that no test mentions" does not list "AN-01"

  Scenario: SC-09 The scan bar says when the scan ran and how much it read
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    Then the scan bar says "Scanned just now"
    And the Scan code button says "Scan again"

  Scenario: SC-08 A scan that hits the file limit says so
    Given the scan may read only 2 files
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    Then the scan bar says "Stopped at 2 files: the rest of the folder was not read."

  Scenario: SC-08 A scan that hits the size limit says so
    Given the scan may read only 1 MB
    And the folder "app" has a file "src/big.js" of 900 KB
    And the folder "app" has a file "src/big2.js" of 900 KB
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    Then the scan bar says "Stopped at 1 MB read: the rest of the folder was not read."

  Scenario: SC-13 Picking the openspec folder itself leaves nothing to scan, and says so
    Given the example folder
    And the viewer is given the openspec folder itself
    And I have opened the viewer
    When I go to "/reqs"
    Then the scan bar says "pick the repository folder, or the folder above it"
    And the Scan code button is off

  Scenario: SC-02 SC-14 The scan writes nothing and never opens likely secrets
    Given the folder "app" has the file ".env" saying "TOKEN=LNK-01"
    And the folder "app" has the file "certs/server.pem" saying "LNK-01"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    Then the scan opened no file named ".env" or ending in ".pem"
    And nothing was written to the folder

  Scenario: SC-01 SC-04 Samples, dependencies and nested repositories add no mentions
    Given the folder "app" has the file "examples/openspec/config.yaml" saying "schema: spec-driven"
    And the folder "app" has the file "examples/openspec/specs/x/spec.md" saying "LNK-05"
    And the folder "app" has the file "node_modules/pkg/index.js" saying "LNK-05"
    And the folder "app" has the file "vendor/sub/.git" saying "gitdir: ../../.git/modules/sub"
    And the folder "app" has the file "vendor/sub/code.py" saying "LNK-05"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-05" says "No test, code file or doc mentions LNK-05."

  Scenario: SC-13 Each worktree is scanned in its own folder
    Given a worktree folder "app-next" of "app" on branch "spec/next" with the example specs
    And the folder "app-next" has the file "tests/test_codes.py" saying "# LNK-05 codes are never reused"
    And I have opened the viewer
    When I switch to the source "spec/next"
    And I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-05" says "Mentioned in 1 test file"
    And the card of "LNK-01" says "No test, code file or doc mentions LNK-01."
    When I switch to the source "main"
    And I go to "/reqs"
    Then the Scan code button says "Scan code"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then no requirement card shows code mentions

  Scenario: SC-12 Draft IDs in open changes are looked for too
    Given the folder "app" has the file "tests/test_analytics.py" saying "# AN-01 a redirect is counted"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/changes%2Fadd-analytics%2Fspecs%2Fanalytics%2Fspec.md"
    Then the card of "AN-01" says "Mentioned in 1 test file"

  Scenario: SC-09 SC-15 Reloading the folder keeps the last results, and says they are from before
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I reload the folder
    And I go to "/reqs"
    Then the Scan code button says "Scan again"
    And the scan bar says "kept from before the folder was last opened"

  Scenario: SC-10 A mention line cannot inject markup
    Given the folder "app" has the file "src/evil.js" saying "// LNK-02 <img src=x onerror=window.__pwned=1>"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    And I open the mentions of "LNK-02"
    Then the page was not taken over
    And the mentions of "LNK-02" show the text "<img src=x onerror=window.__pwned=1>"

  Scenario: SC-10 The code search link and the scan show together
    Given I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the ID "LNK-01" has a code search icon that opens "https://example.com/search?q=LNK-01" in a new tab
    And the card of "LNK-01" says "Mentioned in 1 test file, 1 code file"

  Scenario: SC-13 The header names the picked folder and the scan bar the scanned one
    Given I have opened the viewer
    Then the status line says "work › main: "
    When I go to "/reqs"
    Then the scan bar says "mention each requirement ID"
    And the scan bar names the folder "work/app"
    When I scan the code
    Then the scan bar names the folder "work/app"

  Scenario: SC-13 Each worktree's scan bar names its own folder
    Given a worktree folder "app-next" of "app" on branch "spec/next" with the example specs
    And I have opened the viewer
    When I switch to the source "spec/next"
    Then the status line says "work › spec/next: "
    When I go to "/reqs"
    Then the scan bar names the folder "work/app-next"
