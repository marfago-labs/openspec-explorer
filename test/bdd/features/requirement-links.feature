Feature: Requirement links to code (requirement-links)
  As someone reading a spec
  I want each requirement ID to open a search in our code host
  So that I can find the tests and code that carry the same ID

  Background:
    Given the example folder

  Scenario: RL-01 No icons anywhere by default
    Given I have opened the viewer
    When I go to "/reqs"
    Then no ID tag has a code search icon
    When I go to "/matrix"
    Then no ID tag has a code search icon

  Scenario: RL-01 Reset to defaults empties the field
    Given I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}"
    When I open the settings
    And I press Reset to defaults
    Then the code search link field says ""

  Scenario: RL-02 A refused template does not replace the saved one
    Given I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}"
    When I open the settings
    And I enter the code search link "javascript:alert({id})"
    And I save the settings
    Then the settings dialog says "must start with http"
    When I cancel the settings
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the ID "LNK-01" has a code search icon that opens "https://example.com/search?q=LNK-01" in a new tab

  Scenario: RL-02 A template typed with blanks around it is saved trimmed
    Given I have opened the viewer
    When I open the settings
    And I enter the code search link "   https://example.com/search?q={id}   "
    And I save the settings
    And I open the settings
    Then the code search link field says "https://example.com/search?q={id}"

  Scenario: RL-02 A script template put straight into storage gives no link
    Given the browser already holds the code search link "javascript:alert({id})"
    And I have opened the viewer
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then no ID tag has a code search icon

  Scenario: RL-03 Every placeholder gets the ID
    Given I have opened the viewer
    And I have saved the code search link "https://example.com/{id}/find?q={id}"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the ID "LNK-01" has a code search icon that opens "https://example.com/LNK-01/find?q=LNK-01" in a new tab

  Scenario: RL-03 An ID with a space is encoded
    Given the requirement "LNK-01 A short link" of "specs/links/spec.md" is renamed to "ADR 0021 A short link"
    And I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the ID "ADR 0021" has a code search icon that opens "https://example.com/search?q=ADR%200021" in a new tab

  Scenario: RL-03 A hostile ID from a custom pattern cannot break out of the link
    Given the requirement "LNK-01 A short link" of "specs/links/spec.md" is renamed to "X-\"onmouseover=window.__pwned=1 A short link"
    And I have opened the viewer
    When I open the settings
    And I enter the requirement ID pattern "X-\S+"
    And I enter the code search link "https://example.com/search?q={id}"
    And I save the settings
    And I go to "/f/specs%2Flinks%2Fspec.md"
    And I hover over every code search icon
    Then the page was not taken over
    And every code search icon points to "https://example.com/search" with the ID only in "q"

  Scenario: RL-04 Every ID tag in the All requirements table has its own icon
    Given I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/reqs"
    Then every ID tag in "#rqbody" has a code search icon
    And every code search icon opens in a new tab with rel "noopener noreferrer"

  Scenario: RL-04 A requirement with two IDs gets two icons
    Given the requirement "LNK-01 A short link" of "specs/links/spec.md" is renamed to "LNK-01 FR-9 A short link"
    And I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the ID "LNK-01" has a code search icon that opens "https://example.com/search?q=LNK-01" in a new tab
    And the ID "FR-9" has a code search icon that opens "https://example.com/search?q=FR-9" in a new tab

  Scenario: RL-04 The icons in the Matrix carry the right address
    Given I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/matrix"
    Then every ID tag in "#content th.mr" has a code search icon
    And every code search icon opens in a new tab with rel "noopener noreferrer"

  Scenario: RL-04 The icon has a name for screen readers
    Given I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the icon of "LNK-01" is named "Search the code for LNK-01"

  Scenario: RL-04 The icons follow the ID patterns in Settings
    Given I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}"
    When I open the settings
    And I clear the requirement ID patterns
    And I save the settings
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then no code search icon is shown

  Scenario: RL-05 The icon in the Matrix does not open the row
    Given I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/matrix"
    And I click the first code search icon in "#content th.mr"
    Then a new tab opens at a search address
    And the page is still "#/matrix"

  Scenario: RL-05 Enter on a focused icon opens the search, not the row
    Given I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/reqs"
    And I press Enter on the first code search icon in "#rqbody"
    Then a new tab opens at a search address
    And the page is still "#/reqs"

  Scenario: RL-06 Saving the link writes nothing to the folder and makes no request
    Given I have opened the viewer
    And I watch the network
    And I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/reqs"
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then nothing was written to the folder
    And no request went to "example.com"

  Scenario: RL-06 The link is kept per browser, not per folder
    Given I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}"
    Then the browser storage holds the code search link "https://example.com/search?q={id}"

  Scenario: RL-07 Copy says so when the clipboard refuses
    Given I have opened the viewer
    When I open the settings
    And the clipboard refuses to be written
    And I press Copy next to the agent instruction
    Then the copy button says "Select and copy"
    And the copy button says "Copy" again after a moment

  Scenario: RL-07 Reset to defaults leaves the agent instruction shown
    Given I have opened the viewer
    When I open the settings
    And I press Reset to defaults
    Then the settings show the agent instruction

  Scenario: RL-04 A quote in the template cannot break out of the link
    Given I have opened the viewer
    And I have saved the code search link "https://example.com/search?q={id}&x=\"onmouseover=window.__pwned=1"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    And I hover over every code search icon
    Then the page was not taken over
    And every code search icon has only its own attributes

  Scenario: RL-08 The test instruction in CLAUDE.md only, read only
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And the file "app/CLAUDE.md" holds the agent instruction
    And I have opened the viewer
    When I open the settings
    Then the ID instruction check shows "missing Not found in config.yaml."
    And the agent instruction check shows "missing Not found in config.yaml. | found Found in CLAUDE.md."
    And each note has its icon
    And no file was written

  Scenario: RL-08 Both instructions in config.yaml
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And the file "app/openspec/config.yaml" holds the ID instruction
    And the file "app/openspec/config.yaml" holds the test instruction
    And I have opened the viewer
    When I open the settings
    Then the ID instruction check shows "found Found in config.yaml."
    And the agent instruction check shows "found Found in config.yaml. | missing Not found in AGENTS.md or CLAUDE.md."

  Scenario: RL-08 Everything in place
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And the file "app/openspec/config.yaml" holds the ID instruction
    And the file "app/openspec/config.yaml" holds the test instruction
    And the file "app/AGENTS.md" holds the agent instruction
    And the file "app/CLAUDE.md" holds the agent instruction
    And I have opened the viewer
    When I open the settings
    Then the ID instruction check shows "found Found in config.yaml."
    And the agent instruction check shows "found Found in config.yaml. | found Found in AGENTS.md and CLAUDE.md."
    And each note has its icon

  Scenario: RL-08 One line does not count for the other
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And the file "app/openspec/config.yaml" holds the test instruction
    And the file "app/CLAUDE.md" holds the ID instruction
    And I have opened the viewer
    When I open the settings
    Then the ID instruction check shows "missing Not found in config.yaml."
    And the agent instruction check shows "found Found in config.yaml. | missing Not found in AGENTS.md or CLAUDE.md."

  Scenario: RL-08 A reworded instruction is not the instruction
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And the file "app/AGENTS.md" holds a reworded agent instruction
    And I have opened the viewer
    When I open the settings
    Then the agent instruction check shows "missing Not found in config.yaml. | missing Not found in AGENTS.md or CLAUDE.md."

  Scenario: RL-08 Only the openspec folder was picked
    Given I have opened the viewer
    When I open the settings
    Then the ID instruction check shows "missing Not found in config.yaml."
    And the agent instruction check shows "missing Not found in config.yaml. | outside AGENTS.md and CLAUDE.md are outside the picked folder."
    And each note has its icon

  Scenario: RL-08 The check follows the source on screen
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And a repository "lib" with tests, code and docs that mention IDs
    And the folder "lib" has the file ".git/HEAD" saying "ref: refs/heads/lib-work\n"
    And the file "lib/CLAUDE.md" holds the agent instruction
    And I have opened the viewer
    When I open the settings
    Then the agent instruction check shows "missing Not found in config.yaml. | missing Not found in AGENTS.md or CLAUDE.md."
    When I cancel the settings
    And I switch to the source "lib-work"
    And I open the settings
    Then the agent instruction check shows "missing Not found in config.yaml. | found Found in CLAUDE.md."
