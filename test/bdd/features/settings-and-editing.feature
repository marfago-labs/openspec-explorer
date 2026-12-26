Feature: Settings and editing
  As a team with its own way of writing specs
  I want to tell the viewer how we write IDs, and to edit one requirement safely
  So that the viewer fits our habits and never damages a spec

  Background:
    Given the example folder
    And I have opened the viewer

  Scenario: IDs at the start of a title become tags by default
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then requirements show the ID tag "LNK-01"

  Scenario: Clearing the ID patterns turns the tags off
    When I open the settings
    And I clear the requirement ID patterns
    And I save the settings
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then requirements show no ID tags

  Scenario: An invalid pattern is refused and nothing is saved
    When I open the settings
    And I enter the requirement ID pattern "([unclosed"
    And I save the settings
    Then the settings dialog is open
    And the settings dialog says "not a valid"

  Scenario: Editing one requirement rewrites only that requirement
    When I go to "/f/specs%2Flinks%2Fspec.md"
    And I edit the requirement "A short link redirects"
    And I change the requirement title to "LNK-01 A short link opens its target"
    And I save the requirement
    Then only the file "specs/links/spec.md" was written
    And the requirement "A short link opens its target" is listed
    And the written file keeps its other requirements unchanged

  Scenario: RL-04 A code search link adds a search icon next to each ID tag on a requirement card
    Given I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the ID "LNK-01" has a code search icon that opens "https://example.com/search?q=LNK-01" in a new tab
    And the icon is safe to open: it has rel "noopener noreferrer"

  Scenario: RL-04 RL-05 The search icon in the All requirements table opens the search and not the requirement
    Given I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/reqs"
    And I click the code search icon of "LNK-01"
    Then a new tab opens at "https://example.com/search?q=LNK-01"
    And the page is still "#/reqs"

  Scenario Outline: RL-02 A template that could be unsafe or useless is refused
    When I open the settings
    And I enter the code search link "<template>"
    And I save the settings
    Then the settings dialog is open
    And the settings dialog says "<message>"

    Examples:
      | template                      | message                  |
      | javascript:alert({id})        | must start with http     |

  Scenario: RL-06 The code search link is remembered by the browser
    Given I have saved the code search link "https://example.com/search?q={id}"
    When I press the browser's reload button
    And I open the settings
    Then the code search link field says "https://example.com/search?q={id}"

  Scenario: RL-01 Emptying the code search link turns the icons off
    Given I have saved the code search link "https://example.com/search?q={id}"
    When I open the settings
    And I enter the code search link ""
    And I save the settings
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then no ID tag has a code search icon

  Scenario: RL-05 The search icon on a card does not open the edit form or navigate away
    Given I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    And I click the code search icon on the card of "LNK-01"
    Then a new tab opens at "https://example.com/search?q=LNK-01"
    And the page is still "#/f/specs%2Flinks%2Fspec.md"

  Scenario: RL-04 The printed sheet shows the ID but no search icon
    Given I have saved the code search link "https://example.com/search?q={id}"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    And I print the requirement "LNK-01"
    Then the printed sheet shows the ID "LNK-01" without a search icon

  Scenario: RL-07 Settings shows the agent instruction and copies it
    When I open the settings
    Then the settings show the agent instruction
    When I copy the agent instruction
    Then the clipboard holds the agent instruction

  Scenario: RL-07 Settings shows the ID instruction and copies it
    When I open the settings
    Then the settings show the ID instruction
    When I copy the ID instruction
    Then the clipboard holds the ID instruction

  Scenario: Settings shows one tab at a time, starting with the requirement IDs
    When I open the settings
    Then the settings tabs are "Requirement IDs, Code & AI agents, Changes & checks"
    And the settings tab "Requirement IDs" is shown
    And the settings tabs fit without a scroll bar
    When I open the settings tab "Changes & checks"
    Then the settings tab "Changes & checks" is shown
    And the field "ID patterns" is not visible

  Scenario: A mistake on another tab opens that tab when saving
    When I open the settings
    And I set the quiet days to "0"
    And I open the settings tab "Requirement IDs"
    And I save the settings
    Then the settings tab "Changes & checks" is shown
    And the settings dialog says "quiet days"

  Scenario Outline: A short window does not cut the settings tabs off
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-feature" of "app" on branch "feature" with the example specs
    And a browser window <width> by <height> pixels
    When I open the viewer and pick the folder
    And I open the settings
    Then every settings tab is drawn whole
    When I open the settings tab "Sources"
    Then every settings tab is drawn whole

    Examples:
      | width | height |
      | 1280  | 800    |
      | 1280  | 660    |
      | 1280  | 640    |
      | 1280  | 420    |
      | 740   | 360    |
      | 390   | 600    |
      | 390   | 420    |
