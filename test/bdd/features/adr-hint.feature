Feature: AD-HINT An ADR folder that does nothing yet says so
  As someone whose specs cite architecture decision records
  I want to be told when ADR records are off although the specs cite ADRs, and to turn them on in one click
  So that a folder set in Settings with no ADR pattern does not silently show nothing

  The ADR pattern stays off by default: ADRs are not part of OpenSpec. The hint shows only when the openspec
  folder cites an ADR and the ADR folder setting is not empty.

  Background:
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And the folder "app" has the file "openspec/changes/expiring-links/design.md" saying "## Decisions\n\n- **Replaces:** [ADR 0021](0021-keep-codes-short.md), and later ADR 0099.\n"
    And the folder "app" has the file "docs/adr/0021-keep-codes-short.md" saying "# ADR 0021\n"

  Scenario: With ADR records off, the tile names what is cited and turns them on in one click
    Given I have opened the viewer
    When I go to "/dashboard"
    Then the tile "Decision records" says "–" and "The openspec folder cites ADR 0021 and 1 more, but ADR records are off: no ID pattern reads ADR numbers. Add the ADR pattern"
    When I click "Add the ADR pattern" on the tile "Decision records"
    Then the tile "Decision records" says "1" and "2 cited · 1 not written"
    And the status line says "ADR pattern added"
    And the saved ID patterns hold the ADR pattern
    And "ADR 0021" on "/c/expiring-links?tab=design" is a link
    When I reload the page and pick the folder again
    And I go to "/dashboard"
    Then the tile "Decision records" says "1" and "2 cited · 1 not written"

  Scenario: One cited record is named on its own
    Given the folder "app" has the file "openspec/changes/expiring-links/design.md" saying "Per ADR 0021.\n"
    And I have opened the viewer
    When I go to "/dashboard"
    Then the tile "Decision records" says "–" and "The openspec folder cites ADR 0021, but ADR records are off: no ID pattern reads ADR numbers. Add the ADR pattern"

  Scenario: With the ADR folder setting empty, nothing is said about ADRs
    Given the ADR folder setting is empty
    And I have opened the viewer
    When I go to "/dashboard"
    Then the Dashboard has no tile "Decision records"
    When I open the settings
    Then the Settings say nothing about ADR records being off

  Scenario: When nothing cites an ADR, there is no tile
    Given the folder "app" has the file "openspec/changes/expiring-links/design.md" saying "## Decisions\n\nNone yet.\n"
    And no file in the example specs cites an ADR
    And I have opened the viewer
    When I go to "/dashboard"
    Then the Dashboard has no tile "Decision records"

  Scenario: In Settings, the ADR folder says it is off until the pattern is added, as the form is typed
    Given I have opened the viewer
    When I open the settings
    Then the Settings say "The openspec folder cites ADR 0021 and 1 more, but ADR records are off: no ID pattern reads ADR numbers. Press + ADR 0021 above to turn them on."
    When I add the suggested ID pattern "ADR 0021"
    Then the Settings say nothing about ADR records being off
    When I take the ADR pattern out of the ID patterns
    Then the Settings say "The openspec folder cites ADR 0021 and 1 more, but ADR records are off"
    When I set the ADR folder to ""
    Then the Settings say nothing about ADR records being off

  Scenario: With ADR records on, the tile counts the records and Settings say nothing
    Given the ADR pattern is on
    And I have opened the viewer
    When I go to "/dashboard"
    Then the tile "Decision records" says "1" and "2 cited · 1 not written"
    When I open the settings
    Then the Settings say nothing about ADR records being off

  Scenario Outline: The hint fits a phone, a tablet and a laptop
    Given a browser window <width> pixels wide
    And I have opened the viewer
    When I go to "/dashboard"
    Then the tile "Decision records" says "–" and "The openspec folder cites ADR 0021 and 1 more, but ADR records are off: no ID pattern reads ADR numbers. Add the ADR pattern"
    And every Dashboard tile fits the window and shows its whole text
    And the page does not scroll sideways
    When I open the settings
    Then the ADR note fits the Settings
    Examples:
      | width |
      | 320   |
      | 375   |
      | 768   |
      | 1280  |

  Scenario: ADR is the only ID style Settings offers to add
    Given I have opened the viewer
    When I open the settings
    Then the ID styles offered to add are "ADR 0021 architecture decision records"
    When I add the suggested ID pattern "ADR 0021"
    Then no ID style is offered to add
