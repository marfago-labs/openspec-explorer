Feature: Seeing which requirements have tests
  As someone reading or changing specs
  I want what the code scan found to show where I already look
  So that I notice untested requirements without hunting for them

  Background:
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And the folder "app" has the file "tests/test_links.py" saying "def test_create():\n    \"\"\"LNK-01: a short link is created\"\"\"\n"
    And the folder "app" has the file "src/links.py" saying "# LNK-01 builds the code\n# LNK-02 refuses a bad address\n"
    And the folder "app" has the file "docs/plan.md" saying "LNK-03 is planned for later\n"

  # ---- SC-15 the scan is kept between visits
  Scenario: SC-15 The last scan is still there after the page is reloaded
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I reload the page and pick the folder again
    And I go to "/reqs"
    Then the All requirements table has a Test files column
    And the Test files column says "1" for "LNK-01" and "0" for "LNK-02"
    And the scan bar says "kept from before the folder was last opened"

  Scenario: SC-15 Scanning again replaces the kept results and drops the note
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I reload the folder
    And a new file "app/tests/test_refuse.py" says "# LNK-02 a bad address is refused"
    And I go to "/reqs"
    Then the Test files column says "1" for "LNK-01" and "0" for "LNK-02"
    When I scan the code again
    Then the Test files column says "1" for "LNK-01" and "1" for "LNK-02"
    And the scan bar does not say "kept from before"

  Scenario: SC-15 Each source keeps its own scan
    Given a worktree folder "app-shell" of "app" on branch "spec/shell" with the example specs
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I switch to the source "spec/shell"
    Then the scan bar offers "Scan code"
    When I reload the page and pick the folder again
    And I switch to the source "spec/shell"
    And I go to "/reqs"
    Then the scan bar offers "Scan code"
    When I switch to the source "main"
    Then the scan bar offers "Scan again"

  Scenario: SC-15 A saved scan that cannot be read is ignored
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And the saved scan is damaged
    And I reload the folder
    And I go to "/reqs"
    Then the scan bar offers "Scan code"
    And the All requirements table has no Test files column

  # ---- SC-16 the chip on the card
  Scenario: SC-16 Each card's header says what the scan found
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the test chip of "LNK-01" says "1 test file · 1 code file" and is green
    And the test chip of "LNK-02" says "No test · 1 code file" and is amber
    And the test chip of "LNK-03" says "No test · 1 doc" and is amber
    And the test chip of "LNK-04" says "No test" and is amber

  Scenario: SC-16 Clicking the chip opens the file list
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the mentions of "LNK-01" are closed
    When I click the test chip of "LNK-01"
    Then the mentions of "LNK-01" are open
    And the mentions of "LNK-01" list "test tests/test_links.py:2" and "code src/links.py:1"

  Scenario: SC-16 SC-17 Nothing is shown before a scan
    Given I have opened the viewer
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then no card has a test chip
    And the side list has no test dots

  # ---- SC-17 the dots in the side list
  Scenario: SC-17 The side list marks each requirement as tested or not
    Given the requirement "LNK-05 Codes are never reused" of "app/openspec/specs/links/spec.md" is renamed to "Codes are never reused"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the side list item "LNK-01" has a green dot
    And the side list item "LNK-02" has an amber dot
    And the side list item "Codes are never reused" has no dot

  # ---- SC-18 the table
  Scenario: SC-18 A zero in the Test files column stands out, and a count opens the card's file list
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    Then the Test files cell of "LNK-02" is amber
    And the Test files cell of "LNK-01" is not amber
    When I click the Test files count of "LNK-01"
    Then the page shows the file "specs/links/spec.md"
    And the mentions of "LNK-01" are open

  Scenario: SC-18 The No test box lists only requirements with an ID that no test mentions
    Given the requirement "LNK-05 Codes are never reused" of "app/openspec/specs/links/spec.md" is renamed to "Codes are never reused"
    And I have opened the viewer
    When I go to "/reqs"
    Then there is no No test box
    When I scan the code
    And I tick the No test box
    Then the table lists "LNK-02"
    And the table does not list "LNK-01"
    And the table does not list "Codes are never reused"
    When I untick the No test box
    Then the table lists "LNK-01"

  # ---- SC-19 the Dashboard tile
  Scenario: SC-19 The Dashboard tile says how to find out, then how many have a test
    Given I have opened the viewer
    When I go to "/dashboard"
    Then the tile "With a test" says "–" and "Press Scan code above to see which requirements a test mentions."
    When I scan the code
    Then the tile "With a test" says "1 of 9" and "8 with no test"
    When I click "8 with no test" in the tile "With a test"
    Then the Dashboard check "Requirements with an ID that no test mentions" is open

  # ---- SC-20 the Focus page
  Scenario: SC-20 The Focus page lists the change's requirements and their test files
    Given the folder "app" has the file "tests/test_analytics.py" saying "# AN-01 a redirect is counted"
    And I have opened the viewer
    When I go to "/focus"
    And I focus on "add-analytics"
    And I click the tab "Tests"
    Then the focus tests list "AN-01, AN-02, AN-03, LNK-03"
    And the focus tests have no Test files column
    When I scan the code
    Then the focus test files of "AN-01" are "tests/test_analytics.py"
    And the focus test files of "AN-02" say "No test"
    When I click the focus test row "AN-01"
    Then the page shows the file "changes/add-analytics/specs/analytics/spec.md"
    And the mentions of "AN-01" are open

  # ---- SC-06 a Python test name with "_" for "-"; SC-21 the card says why a requirement shows no test
  Scenario: SC-06 A Python test named after the ID with "_" for "-" counts as a test
    Given the folder "app" has the file "tests/test_refuse.py" saying "def test_LNK_02_refuses_a_bad_address():\n    pass\n"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    Then the Test files column says "1" for "LNK-01" and "1" for "LNK-02"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the test chip of "LNK-02" says "1 test file · 1 code file" and is green
    And the card of "LNK-02" gives no test hint
    And the card of "LNK-01" gives no test hint

  Scenario: SC-21 A test that writes the ID in lower case is not counted, and the card says why
    Given the folder "app" has the file "tests/test_refuse.py" saying "def test_lnk_02_refuses_a_bad_address():\n    pass\n"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the test chip of "LNK-02" says "No test · 1 code file" and is amber
    And the card of "LNK-02" explains "Write LNK-02 or LNK_02 in the test, in that case (as in test_LNK_02_…)."
    And the test chip of "LNK-02" explains "No test file mentions LNK-02 or LNK_02."

  Scenario: SC-21 A test kept outside the test folders counts as code, and the card says where tests go
    Given the folder "app" has the file "checks/verify_links.py" saying "# LNK-02 a bad address is refused\n"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the test chip of "LNK-02" says "No test · 2 code files" and is amber
    And the card of "LNK-02" explains "Keep the test under test/, tests/, __tests__/ or spec/"
    And the card of "LNK-04" says "No test, code file or doc mentions LNK-04."
    And the card of "LNK-04" explains "Write LNK-04 or LNK_04 in the test"

  # ---- SC-22 the file list: one row per file, the words of each line, the IDs marked
  Scenario: SC-22 A section per kind, each file one row, and a click lists its lines
    Given the folder "app" has the file "tests/test_many.py" saying "# LNK-02 one\n# LNK-02 two\n# LNK-02 three\n# LNK-02 four\n# LNK-02 five\n"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    And I open the mentions of "LNK-02"
    Then the mentions of "LNK-02" have the sections "Tests (1), Code (1), Docs (0)"
    And the mentions of "LNK-02" have the file rows "tests/test_many.py, src/links.py"
    And the section "Docs" of "LNK-02" says "None"
    And the file row "tests/test_many.py" of "LNK-02" says "5 lines"
    And the file row "tests/test_many.py" of "LNK-02" shows no lines
    And the file row "src/links.py" of "LNK-02" says "1 line"
    When I open the file row "tests/test_many.py" of "LNK-02"
    Then the file row "tests/test_many.py" of "LNK-02" lists the lines "1, 2, 3, 4, 5"

  Scenario: SC-22 A line shows its words without the comment or string marks, the ID marked, and the line itself on hover
    Given the folder "app" has the file "tests/test_refuse.py" saying "def test_LNK_02_refuses():\n    \"\"\"LNK-02: a bad address is refused.\"\"\"\n"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    And I open the mentions of "LNK-02"
    And I open the file row "tests/test_refuse.py" of "LNK-02"
    And I open the file row "src/links.py" of "LNK-02"
    Then line 2 of "tests/test_refuse.py" in the mentions of "LNK-02" reads "LNK-02: a bad address is refused."
    And line 2 of "tests/test_refuse.py" in the mentions of "LNK-02" marks "LNK-02"
    And line 2 of "tests/test_refuse.py" in the mentions of "LNK-02" shows '"""LNK-02: a bad address is refused."""' on hover
    And line 1 of "tests/test_refuse.py" in the mentions of "LNK-02" reads "def test_LNK_02_refuses():"
    And line 1 of "tests/test_refuse.py" in the mentions of "LNK-02" marks "LNK_02"
    And line 1 of "tests/test_refuse.py" in the mentions of "LNK-02" has no hover text
    And line 2 of "src/links.py" in the mentions of "LNK-02" reads "LNK-02 refuses a bad address"

  Scenario: SC-22 A requirement no test mentions says so in its Tests section
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    And I open the mentions of "LNK-02"
    Then the mentions of "LNK-02" have the sections "Tests (0), Code (1), Docs (0)"
    And the section "Tests" of "LNK-02" says "None"

  Scenario: SC-22 A Markdown line shows its bold and code, and a line cut short ends in "…"
    Given the folder "app" has the file "docs/debt.md" saying "- LNK-02 runs in `nox -s verify`\n**What to do:** add a test for LNK-02 wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww\n"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    And I open the mentions of "LNK-02"
    And I open the file row "docs/debt.md" of "LNK-02"
    Then line 1 of "docs/debt.md" in the mentions of "LNK-02" reads "LNK-02 runs in nox -s verify"
    And line 1 of "docs/debt.md" in the mentions of "LNK-02" shows "nox -s verify" as code
    And line 1 of "docs/debt.md" in the mentions of "LNK-02" marks "LNK-02"
    And line 2 of "docs/debt.md" in the mentions of "LNK-02" shows "What to do:" as bold
    And line 2 of "docs/debt.md" in the mentions of "LNK-02" ends with "w…"

  Scenario: SC-22 Markup in a Markdown line stays text, also in bold and code
    Given the folder "app" has the file "docs/evil.md" saying "- LNK-02 **<img src=x onerror=window.__pwned=1>** `<img src=y onerror=window.__pwned=2>`\n"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    And I open the mentions of "LNK-02"
    And I open the file row "docs/evil.md" of "LNK-02"
    Then the page was not taken over
    And the mentions of "LNK-02" show the text "<img src=x onerror=window.__pwned=1>"
