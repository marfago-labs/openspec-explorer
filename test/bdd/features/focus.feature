Feature: Focus on the change I am working on
  As someone with several changes in flight
  I want the viewer to centre on one
  So that I see only what matters for it

  Background:
    Given the example folder
    And I have opened the viewer

  Scenario: Pick a focus and see its next tasks
    When I go to "/focus"
    And I focus on "add-analytics"
    Then the focus page is about "add-analytics"
    And the tabs are "Next tasks 2, Specs 2, Overlap 1, Tests 4, Last edited"
    And I see "2.2 Ninety-day window"

  Scenario: Ticking a task on the focus page saves it
    When I go to "/focus"
    And I focus on "add-analytics"
    And I tick the task "2.2 Ninety-day window"
    Then only the file "changes/add-analytics/tasks.md" was written
    And the tabs are "Next tasks 1, Specs 2, Overlap 1, Tests 4, Last edited"

  Scenario: Scoping the viewer hides specs the change does not touch
    When I go to "/focus"
    And I focus on "add-analytics"
    And I scope the viewer to the focus
    Then the menu lists "links"
    And the menu does not list "accounts"

  Scenario: Scoped, the requirement count follows the specs that are shown
    Then the menu count of "All requirements" is "15"
    When I go to "/focus"
    And I focus on "add-analytics"
    And I scope the viewer to the focus
    Then the menu count of "All requirements" is "11"
    And the menu section "specs" counts "1"
    When I go to "/reqs"
    Then the menu count of "All requirements" matches the rows listed
    When I show everything again
    Then the menu count of "All requirements" is "15"
    And the menu section "specs" counts "2"

  Scenario: Scoped, a new spec of the change is named under Specs
    When I go to "/focus"
    And I focus on "add-analytics"
    And I scope the viewer to the focus
    Then I see the hint "Also new specs in add-analytics: analytics. They join the main specs when it is archived."
    When I click the scope hint's link
    Then the focus page is about "add-analytics"

  Scenario: The requirement count follows the Current, In progress and Archived boxes
    When I go to "/reqs"
    Then the menu count of "All requirements" is "15"
    And the menu count of "All requirements" matches the rows listed
    When I tick the requirement scope "archive"
    Then the menu count of "All requirements" is "24"
    And the menu count of "All requirements" matches the rows listed
    When I untick the requirement scope "current"
    Then the menu count of "All requirements" is "15"
    And the menu count of "All requirements" matches the rows listed

  Scenario: The Pipeline count is the active changes, and the page says so
    Then the menu count of "Pipeline" is "2"
    And the menu item "Pipeline" explains its count as "2 active changes, archived not counted"
    When I go to "/pipeline"
    Then I see "2 active changes, 2 archived."
    And the menu count of "Pipeline" matches the cards outside the archived lane

  Scenario: Without scope there is no hint
    When I go to "/focus"
    And I focus on "add-analytics"
    Then the menu has no scope hint

  Scenario: The overlap tab names the change that shares requirements
    When I go to "/focus"
    And I focus on "add-analytics"
    And I click the tab "Overlap"
    Then I see "expiring-links"
    And I see "1 requirement in common"
