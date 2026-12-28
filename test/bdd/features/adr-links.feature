Feature: ADR references, for teams that keep decision records
  As someone whose changes cite architecture decision records (not part of OpenSpec)
  I want to turn ADR numbers on in Settings and have a click on "ADR 0021" show that record
  So that the viewer assumes nothing beyond OpenSpec, yet fits a team that writes ADRs

  Background:
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And the folder "app" has the file "openspec/changes/expiring-links/design.md" saying "## Decisions\n\n- **Replaces:** [ADR 0021](0021-keep-codes-short.md), and later ADR 0099.\n"

  Scenario: ADR numbers are plain text until the ADR pattern is added
    Given I have opened the viewer
    When I go to "/c/expiring-links?tab=design"
    Then I see "ADR 0021"
    And "ADR 0021" is not a link

  Scenario: Adding the ADR pattern in Settings makes ADR numbers links that open the record, read only
    Given the folder "app" has the file "docs/adr/0021-keep-codes-short.md" saying "# ADR 0021: Keep codes short\n\nCodes stay at seven characters.\n"
    And the folder "app" has the file "docs/adr/0002-other.md" saying "# ADR 0002: Something else\n"
    And I have opened the viewer
    When I open the settings
    And I add the suggested ID pattern "ADR 0021"
    And I save the settings
    And I go to "/c/expiring-links?tab=design"
    And I click the reference "ADR 0021"
    Then I see "Codes stay at seven characters."
    And I see "docs/adr/0021-keep-codes-short.md"
    And I do not see "Something else"
    When I click the link or button "Requirements that mention ADR 0021"
    Then the page heading is "Requirements"

  Scenario: An ADR with no file says where it looked, and still offers the requirement search
    Given the ADR pattern is on
    And I have opened the viewer
    When I go to "/c/expiring-links?tab=design"
    And I click the reference "ADR 0099"
    Then I see "no file for it was found in docs/adr/"
    When I click the link or button "Requirements that mention ADR 0099"
    Then the page heading is "Requirements"

  Scenario: An ADR with no file lists the change that mentions it, as one not written yet
    Given the folder "app" has the file "openspec/changes/expiring-links/tasks.md" saying "## 1. Records\n\n- [ ] 1.1 Write ADR 0099 on link lifetimes in `docs/adr/`\n"
    And the folder "app" has the file "openspec/changes/expiring-links/proposal.md" saying "## What changes\n\n- **New ADR 0099:** links expire.\n"
    And the ADR pattern is on
    And I have opened the viewer
    When I go to "/c/expiring-links?tab=design"
    And I click the reference "ADR 0099"
    Then I see "It may not be written yet: expiring-links is a change that mentions it."
    And I see "1.1 Write ADR 0099 on link lifetimes in docs/adr/"
    And I see "New ADR 0099: links expire."
    And I do not see "- [ ]"
    And I do not see "**New"
    When I click the link or button "changes/expiring-links/tasks.md"
    Then I see "0 / 1 tasks done"

  Scenario: The ADR folder is a setting
    Given the folder "app" has the file "docs/decisions/0021-keep-codes-short.md" saying "# ADR 0021\n\nRecorded in decisions.\n"
    And the ADR pattern is on, with the ADR folder "docs/decisions"
    And I have opened the viewer
    When I go to "/c/expiring-links?tab=design"
    And I click the reference "ADR 0021"
    Then I see "Recorded in decisions."

  Scenario: An ADR folder outside the repository is refused
    Given I have opened the viewer
    When I open the settings
    And I set the ADR folder to "../elsewhere"
    And I save the settings
    Then the settings dialog is open
    And the settings dialog says "inside the repository"

  Scenario: Given only the openspec folder, an ADR reference searches the requirements
    Given the ADR pattern is on
    And the viewer is given the openspec folder itself
    And I have opened the viewer
    When I go to "/c/expiring-links?tab=design"
    And I click the reference "ADR 0021"
    Then the page heading is "Requirements"

  # ---- the Dashboard lists records cited but not written
  Scenario: With ADR records off, the Dashboard says nothing about them
    Given the folder "app" has the file "docs/adr/0021-keep-codes-short.md" saying "# ADR 0021\n"
    And I have opened the viewer
    When I go to "/dashboard"
    Then the Dashboard has no entry "Decision records cited but not written"

  Scenario: With ADR records on but no ADR folder, the Dashboard says nothing about them
    Given the ADR pattern is on
    And I have opened the viewer
    When I go to "/dashboard"
    Then the Dashboard has no entry "Decision records cited but not written"

  Scenario: The Dashboard lists a cited record with no file, as info, and names the change that cites it
    Given the folder "app" has the file "docs/adr/0021-keep-codes-short.md" saying "# ADR 0021: Keep codes short\n"
    And the ADR pattern is on
    And I have opened the viewer
    When I go to "/dashboard"
    Then the Dashboard entry "Decision records cited but not written" is info and counts 1
    And the entry lists "ADR 0099" with "cited by expiring-links · 1 file"
    And the entry does not list "ADR 0021"
    And the Health findings tile says "0"
    When I click "ADR 0099" in the entry
    Then I see "It may not be written yet: expiring-links is a change that mentions it."

  Scenario: With every cited record written, the entry says none
    Given the folder "app" has the file "docs/adr/0021-keep-codes-short.md" saying "# ADR 0021\n"
    And the folder "app" has the file "docs/adr/0099-later.md" saying "# ADR 0099\n"
    And the ADR pattern is on
    And I have opened the viewer
    When I go to "/dashboard"
    Then the Dashboard entry "Decision records cited but not written" says none

  Scenario: Writing the record and reloading the folder takes it off the list
    Given the folder "app" has the file "docs/adr/0021-keep-codes-short.md" saying "# ADR 0021\n"
    And the ADR pattern is on
    And I have opened the viewer
    When I go to "/dashboard"
    Then the entry lists "ADR 0099" with "cited by expiring-links · 1 file"
    When a new file "app/docs/adr/0099-later.md" says "# ADR 0099\n"
    And I reload the folder
    And I go to "/dashboard"
    Then the Dashboard entry "Decision records cited but not written" says none

  Scenario: The ADR folder setting decides where the records are looked for
    Given the folder "app" has the file "decisions/0021-keep-codes-short.md" saying "# ADR 0021\n"
    And the folder "app" has the file "decisions/0099-later.md" saying "# ADR 0099\n"
    And the ADR pattern is on, with the ADR folder "decisions"
    And I have opened the viewer
    When I go to "/dashboard"
    Then the Dashboard entry "Decision records cited but not written" says none

  Scenario Outline: The entry fits a phone, a tablet and a laptop
    Given the folder "app" has the file "docs/adr/0021-keep-codes-short.md" saying "# ADR 0021\n"
    And the ADR pattern is on
    And I have opened the viewer
    And the window is <width> pixels wide
    When I go to "/dashboard"
    And I open the Dashboard entry "Decision records cited but not written"
    Then the entry lists "ADR 0099" with "cited by expiring-links · 1 file"
    And the Dashboard entry "Decision records cited but not written" fits the window
    And the page does not scroll sideways

    Examples:
      | width |
      | 390   |
      | 768   |
      | 1440  |

  # ---- the Decision records tile
  Scenario: With ADR records off and the ADR folder setting empty, there is no Decision records tile
    Given the folder "app" has the file "docs/adr/0021-keep-codes-short.md" saying "# ADR 0021\n"
    And the ADR folder setting is empty
    And I have opened the viewer
    When I go to "/dashboard"
    Then the Dashboard has no tile "Decision records"

  Scenario: The tile counts the records in the folder and the cited ones, and links to those not written
    Given the folder "app" has the file "docs/adr/0021-keep-codes-short.md" saying "# ADR 0021\n"
    And the folder "app" has the file "docs/adr/0002-older.md" saying "# ADR 0002\n"
    And the folder "app" has the file "docs/adr/README.md" saying "# Decision records\n"
    And the ADR pattern is on
    And I have opened the viewer
    When I go to "/dashboard"
    Then the tile "Decision records" says "2" and "2 cited · 1 not written"
    When I click "1 not written" on the tile "Decision records"
    Then the Dashboard entry "Decision records cited but not written" is open
    And the entry lists "ADR 0099" with "cited by expiring-links · 1 file"

  Scenario: With every cited record written, the tile says so
    Given the folder "app" has the file "docs/adr/0021-keep-codes-short.md" saying "# ADR 0021\n"
    And the folder "app" has the file "docs/adr/0099-later.md" saying "# ADR 0099\n"
    And the ADR pattern is on
    And I have opened the viewer
    When I go to "/dashboard"
    Then the tile "Decision records" says "2" and "2 cited · all written"

  Scenario Outline: The six tiles fit a phone, a tablet and a laptop
    Given the folder "app" has the file "docs/adr/0021-keep-codes-short.md" saying "# ADR 0021\n"
    And the ADR pattern is on
    And I have opened the viewer
    And the window is <width> pixels wide
    When I go to "/dashboard"
    Then the tile "Decision records" says "1" and "2 cited · 1 not written"
    And every Dashboard tile fits the window and shows its whole text
    And the Dashboard tiles sit in <rows> rows
    And the page does not scroll sideways

    Examples:
      | width | rows |
      | 390   | 3    |
      | 768   | 2    |
      | 1440  | 1    |
