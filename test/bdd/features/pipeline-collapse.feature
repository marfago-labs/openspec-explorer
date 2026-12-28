Feature: PL-01 PL-02 PL-03 Pipeline cards that keep the board short
  As someone with many archived changes and some big active ones
  I want finished changes folded to one line and long lists cut, each one press from the rest
  So that the board stays short and the changes in progress stay in sight

  Background:
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs

  Scenario: PL-01 An archived card shows its name, its tasks and one line; its details are one press away
    Given the folder "app" has 1 more archived change
    And I have opened the viewer
    When I go to "/pipeline"
    Then the card "2026-11-01-old-work-1" says "1 spec · 1 added"
    And the card "2026-11-01-old-work-1" does not show "Old work number 1."
    And the card "2026-11-01-old-work-1" has the button "Show details", closed
    When I press "Show details" on the card "2026-11-01-old-work-1"
    Then the card "2026-11-01-old-work-1" shows "Old work number 1."
    And the card "2026-11-01-old-work-1" shows "old-spec-1"
    And the card "2026-11-01-old-work-1" has the button "Hide details", open
    And the address is "/pipeline"
    When I press "Hide details" on the card "2026-11-01-old-work-1"
    Then the card "2026-11-01-old-work-1" does not show "Old work number 1."

  Scenario: PL-01 The rest of an archived card still opens the change
    Given the folder "app" has 1 more archived change
    And I have opened the viewer
    When I go to "/pipeline"
    And I click the name on the card "2026-11-01-old-work-1"
    Then the address is "/c/2026-11-01-old-work-1"

  Scenario: PL-01 A card of a change in progress is not folded
    Given I have opened the viewer
    When I go to "/pipeline"
    Then the card "add-analytics" shows "analytics"
    And the card "add-analytics" has no button

  Scenario: PL-02 The archive lane shows its 5 newest, and the older ones on a press
    Given the folder "app" has 7 more archived changes
    And I have opened the viewer
    When I go to "/pipeline"
    Then the column "Archived" counts 9 and shows 5 cards, newest first from "2026-12-08-add-accounts"
    When I press "Show 4 older" in the column "Archived"
    Then the column "Archived" shows 9 cards
    And the column "Archived" has the button "Show fewer", open
    When I press "Show fewer" in the column "Archived"
    Then the column "Archived" shows 5 cards

  Scenario: PL-02 A button never stands in for a single card
    Given the folder "app" has 4 more archived changes
    And I have opened the viewer
    When I go to "/pipeline"
    Then the column "Archived" counts 6 and shows 6 cards, newest first from "2026-12-08-add-accounts"
    And the column "Archived" has no lane button

  Scenario: PL-03 A change in progress that touches many specs lists 3, and the rest on a press
    Given the folder "app" also has the change "big-change" that drafts 5 specs
    And I have opened the viewer
    When I go to "/pipeline"
    Then the card "big-change" lists 3 specs
    And the card "big-change" has the button "+2 more specs", closed
    When I press "+2 more specs" on the card "big-change"
    Then the card "big-change" lists 5 specs, in order
    When I press "Fewer specs" on the card "big-change"
    Then the card "big-change" lists 3 specs

  Scenario: PL-03 Four specs are listed whole
    Given the folder "app" also has the change "big-change" that drafts 4 specs
    And I have opened the viewer
    When I go to "/pipeline"
    Then the card "big-change" lists 4 specs
    And the card "big-change" has no button

  Scenario: PL-01 PL-02 The buttons work from the keyboard and never open the change
    Given the folder "app" has 1 more archived change
    And I have opened the viewer
    When I go to "/pipeline"
    And I move the keyboard focus to "Show details" on the card "2026-11-01-old-work-1"
    And I press "Enter" on the keyboard
    Then the card "2026-11-01-old-work-1" shows "Old work number 1."
    When I press "Space" on the keyboard
    Then the card "2026-11-01-old-work-1" does not show "Old work number 1."
    And the address is "/pipeline"

  Scenario Outline: PL-01 PL-02 PL-03 Open or closed, the board fits a phone, a tablet and a laptop
    Given a browser window <width> pixels wide
    And the folder "app" has 7 more archived changes
    And the folder "app" also has the change "big-change" that drafts 5 specs
    And I have opened the viewer
    When I go to "/pipeline"
    Then every Pipeline button sits inside its card or column
    When I open every Pipeline button
    Then every Pipeline button sits inside its card or column
    And the page does not scroll sideways
    Examples:
      | width |
      | 320   |
      | 375   |
      | 768   |
      | 1280  |
