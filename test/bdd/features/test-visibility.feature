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
    Then the Scan code button says "Scan code"
    When I reload the page and pick the folder again
    And I switch to the source "spec/shell"
    And I go to "/reqs"
    Then the Scan code button says "Scan code"
    When I switch to the source "main"
    Then the Scan code button says "Scan again"

  Scenario: SC-15 A saved scan that cannot be read is ignored
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And the saved scan is damaged
    And I reload the folder
    And I go to "/reqs"
    Then the Scan code button says "Scan code"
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
    Then the tile "With a test" says "–" and "Press Scan code at the top to see which requirements a test mentions."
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

  # ---- the bar beside each requirement says what the changes do to it; the dot stays about tests
  Scenario: In the list beside a spec, the bar shows added, modified or removed (active changes first, then the latest archived one), and the dot still shows tests
    Given the folder "app" has the file "openspec/changes/drop-links/proposal.md" saying "## Why\nLinks change.\n"
    And the folder "app" has the file "openspec/specs/notes/spec.md" saying "# Notes Specification\n\n## Purpose\n\nNotes.\n\n## Requirements\n\n### Requirement: NTE-01 A note is kept\nA note SHALL be kept.\n"
    And the folder "app" has the file "openspec/changes/drop-links/specs/links/spec.md" saying "# Spec Delta\n\n## ADDED Requirements\n\n### Requirement: LNK-09 Links have tags\nA link MAY have tags.\n\n## MODIFIED Requirements\n\n### Requirement: LNK-02 A bad address is refused\nRefused, with a reason.\n\n## REMOVED Requirements\n\n### Requirement: LNK-01 A short link is created\n**Reason**: links go.\n"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/changes%2Fdrop-links%2Fspecs%2Flinks%2Fspec.md"
    Then the side list bar of "LNK-09" is green and says "Bar, green: added by this change"
    And the side list bar of "LNK-02" is amber and says "Bar, amber: modified by this change"
    And the side list bar of "LNK-01" is red and says "Bar, red: removed by this change"
    And the side list item "LNK-01" has a green dot
    And the side list item "LNK-09" has an amber dot
    And the side list tooltip of "LNK-01" says "Bar, red: removed by this change\nDot, green: 1 test file mentions it, and 1 code file (last code scan)"
    And the card "LNK-01" is marked "REMOVED"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the side list bar of "LNK-01" is red and says "Bar, red: removed by drop-links"
    And the side list bar of "LNK-02" is amber and says "Bar, amber: modified by drop-links"
    And the side list bar of "LNK-03" is amber and says "Bar, amber: modified by add-analytics, expiring-links"
    And the side list bar of "LNK-04" is green and says "Bar, green: added by 2026-12-03-add-links (archived)"
    And the side list item "LNK-01" has a green dot
    And the side list item "LNK-04" has an amber dot
    When I go to "/f/specs%2Fnotes%2Fspec.md"
    Then the side list bar of "NTE-01" is grey
    And the side list tooltip of "NTE-01" says "Bar, grey: no change kept here adds, modifies or removes it\nDot, amber: no test file mentions it (last code scan)"

  # ---- the tooltip of a row in the list beside a spec spells out its bar and its dot
  Scenario: Before a code scan, a row's tooltip says what its bar means and that a scan shows the tests
    Given I have opened the viewer
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the side list tooltip of "LNK-04" says "Bar, green: added by 2026-12-03-add-links (archived)\nNo dot: Scan code, at the top, shows which tests mention each requirement"
    And the side list item "LNK-04" has no dot

  Scenario: After a code scan, a row's tooltip counts the test files that mention it, and the other files
    Given the folder "app" has the file "tests/test_more.py" saying "def test_again():\n    \"\"\"LNK-01 again\"\"\"\n"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the side list tooltip of "LNK-01" says "Bar, green: added by 2026-12-03-add-links (archived)\nDot, green: 2 test files mention it, and 1 code file (last code scan)"
    And the side list tooltip of "LNK-02" says "Bar, green: added by 2026-12-03-add-links (archived)\nDot, amber: no test file mentions it; 1 code file does (last code scan)"
    And the side list tooltip of "LNK-03" says "Bar, amber: modified by add-analytics, expiring-links\nDot, amber: no test file mentions it; 1 doc does (last code scan)"
    And the side list tooltip of "LNK-05" says "Bar, green: added by 2026-12-03-add-links (archived)\nDot, amber: no test file mentions it (last code scan)"

  Scenario: In a delta spec, a row's tooltip names this change and still counts the tests
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/changes%2Fexpiring-links%2Fspecs%2Flinks%2Fspec.md"
    Then the side list tooltip of "LNK-06" says "Bar, green: added by this change\nDot, amber: no test file mentions it (last code scan)"
    And the side list tooltip of "LNK-03" says "Bar, amber: modified by this change\nDot, amber: no test file mentions it; 1 doc does (last code scan)"

  Scenario Outline: The list beside a spec, with its bars and dots, shows only where a spec page has room for it
    Given I have opened the viewer
    And the window is <width> pixels wide
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the list beside the spec is <state>

    Examples:
      | width | state  |
      | 390   | hidden |
      | 900   | hidden |
      | 1100  | hidden |
      | 1101  | shown  |
      | 1440  | shown  |

  # ---- tests per capability on the Dashboard
  Scenario: Before a code scan, the bars of Requirements per capability are one blue, and the table has no test columns
    Given I have opened the viewer
    When I go to "/dashboard"
    Then the bar of "links" on the Dashboard is not split
    And the Requirements per capability table has the columns "Capability, Requirements, Scenarios"

  Scenario: After a code scan, each capability's bar splits into tested, untested and no ID, in the colours of the dots
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/dashboard"
    Then the bar of "links" on the Dashboard has 1 tested and 4 untested
    And the tested part of "links" explains "1 of 5 requirements" and "links: a test mentions it"
    And the untested part of "links" explains "4 of 5 requirements" and "links: no test mentions them"
    And the tested part is the colour of a green dot and the untested part the colour of an amber dot
    And the Dashboard legend for tests reads "a test mentions it, no test"
    And the Requirements per capability table has the columns "Capability, Requirements, Scenarios, With a test, No test, No ID"
    And the Requirements per capability table says "links, 5, 9, 1, 4, 0"

  Scenario: A capability whose requirements have no ID shows them in grey, and the legend names it
    Given the folder "app" has the file "openspec/specs/notes/spec.md" saying "# Notes Specification\n\n## Purpose\n\nNotes.\n\n## Requirements\n\n### Requirement: A note is kept\nA note SHALL be kept.\n\n#### Scenario: Kept\n- **GIVEN** a note\n- **WHEN** it is saved\n- **THEN** it is kept\n"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/dashboard"
    Then the bar of "notes" on the Dashboard has 1 with no ID
    And the Dashboard legend for tests reads "a test mentions it, no test, no ID"
