Feature: Scan settings (requirement-scan)
  As someone whose tests or generated code sit where the built-in rules do not look
  I want to add test folders and file names, and folders to skip, on the Settings Code tab
  So that the scan counts my tests and ignores code nobody writes by hand

  Background:
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And the folder "app" has the file "tests/test_links.py" saying "# LNK-01 is tested here\n"
    And the folder "app" has the file "src/links.py" saying "# LNK-01 builds the code\n# LNK-02 refuses a bad address\n"
    And the folder "app" has the file "e2e/check.js" saying "// LNK-02 end to end\n"
    And the folder "app" has the file "generated/client.py" saying "# LNK-03 generated\n"
    And the folder "app" has the file "docs/plan.md" saying "LNK-03 is planned for later\n"

  Scenario: SC-23 The Code tab offers both settings and shows the built-in rule
    Given I have opened the viewer
    When I open the settings
    And I open the settings tab "Code & AI agents"
    Then the Code tab has the fields "Also count as tests" and "Skip when scanning"
    And the scan rule shown in Settings names "tests/"
    And the scan rule shown in Settings names "*.test.*"
    And the scan rule shown in Settings does not name "e2e/"

  Scenario: SC-23 The rule shown follows what I type, before I save
    Given I have opened the viewer
    When I open the settings
    And I add the test folder "e2e/" in Settings
    Then the scan rule shown in Settings names "e2e/"

  Scenario: SC-23 Without additions a test in e2e/ counts as code
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-02" says "Mentioned in 2 code files"
    And the test chip of "LNK-02" says "No test · 2 code files" and is amber

  Scenario: SC-23 A folder added as tests makes its files count as tests
    Given I have opened the viewer
    When I save the scan settings with tests "e2e/" and skip ""
    And I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-02" says "Mentioned in 1 test file, 1 code file"
    And the test chip of "LNK-02" says "1 test file · 1 code file" and is green

  Scenario: SC-23 A file name added as tests counts wherever the file is
    Given the folder "app" has the file "App/LinkTests.cs" saying "// LNK-04 checked\n"
    And I have opened the viewer
    When I save the scan settings with tests "*Tests.cs" and skip ""
    And I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-04" says "Mentioned in 1 test file"

  Scenario: SC-23 A folder to skip is not read
    Given I have opened the viewer
    When I save the scan settings with tests "" and skip "generated"
    And I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-03" says "Mentioned in 1 doc"
    And the scan opened neither "app/generated/client.py" nor "app/generated/client.py"

  Scenario: SC-23 A folder from the top is skipped there only
    Given the folder "app" has the file "lib/generated/own.py" saying "# LNK-03 written by hand\n"
    And I have opened the viewer
    When I save the scan settings with tests "" and skip "/generated"
    And I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-03" says "Mentioned in 1 code file, 1 doc"

  Scenario: SC-23 Changing the settings marks the last scan as out of date until the next scan
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    Then the scan bar does not say "The scan settings changed after this scan"
    When I save the scan settings with tests "e2e/" and skip ""
    Then the scan bar says "The scan settings changed after this scan: scan again to count by them."
    When I scan the code again
    Then the scan bar does not say "The scan settings changed after this scan"

  Scenario: SC-23 Putting the settings back as they were makes the scan current again
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I save the scan settings with tests "e2e/" and skip ""
    And I save the scan settings with tests "" and skip ""
    Then the scan bar does not say "The scan settings changed after this scan"

  Scenario: SC-23 A scan kept from before is checked against the settings too
    Given I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I save the scan settings with tests "e2e/" and skip ""
    And I reload the page and pick the folder again
    And I go to "/reqs"
    Then the scan bar says "The scan settings changed after this scan"

  Scenario: SC-23 The hint on a card with no test names the additions
    Given I have opened the viewer
    When I save the scan settings with tests "qa/" and skip ""
    And I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-02" explains "qa/"
    And the test chip of "LNK-02" explains "qa/"

  Scenario: SC-23 The Dashboard check names the additions
    Given I have opened the viewer
    When I save the scan settings with tests "qa/" and skip ""
    And I go to "/dashboard"
    And I scan the code
    Then the Dashboard check "Requirements with an ID that no test mentions" explains "qa/"

  Scenario Outline: SC-23 A line that cannot work is refused on the Code tab, and nothing is saved
    Given I have opened the viewer
    When I open the settings
    And I enter the scan settings tests "<tests>" and skip "<skip>"
    And I save the settings
    Then the settings dialog is open
    And the settings tab "Code & AI agents" is shown
    And the settings dialog says "<error>"
    And the saved scan settings are empty

    Examples:
      | tests     | skip   | error                                  |
      | src/*/    |        | a folder takes no * or ?               |
      | src/x.cs  |        | end a folder with /                    |
      | ../up/    |        | is not a folder or file name inside    |
      |           | gen*   | a folder to skip takes no * or ?       |
      |           | ../out | is not a folder inside                 |

  Scenario: SC-23 The settings are remembered, written the same way each time
    Given I have opened the viewer
    When I save the scan settings with tests "./e2e/\n*Tests.cs" and skip "generated\nweb/vendor/"
    And I open the settings
    And I open the settings tab "Code & AI agents"
    Then the field "Also count as tests" says "/e2e/\n*Tests.cs"
    And the field "Skip when scanning" says "generated/\nweb/vendor/"

  Scenario: SC-23 Reset empties both fields
    Given I have opened the viewer
    When I save the scan settings with tests "e2e/" and skip "generated"
    And I open the settings
    And I press Reset to defaults
    And I open the settings tab "Code & AI agents"
    Then the field "Also count as tests" says ""
    And the field "Skip when scanning" says ""
    And the scan rule shown in Settings does not name "e2e/"

  Scenario Outline: SC-23 The scan settings fit a <width> pixel window
    Given a browser window <width> pixels wide
    And I have opened the viewer
    When I open the settings
    And I open the settings tab "Code & AI agents"
    Then both scan settings fields are visible when scrolled to and fill the dialog's width
    And the Settings dialog does not scroll sideways
    And the page does not scroll sideways

    Examples:
      | width |
      | 390   |
      | 640   |
      | 900   |
      | 1280  |
      | 1920  |

  Scenario Outline: SC-23 The out-of-date notice fits a <width> pixel window
    Given a browser window <width> pixels wide
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I save the scan settings with tests "e2e/" and skip ""
    Then the scan bar says "scan again to count by them"
    And the out-of-date notice sits on its own line inside the scan bar
    And the page does not scroll sideways

    Examples:
      | width |
      | 390   |
      | 900   |
      | 1440  |
