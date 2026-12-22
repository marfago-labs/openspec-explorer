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
    And the tabs are "Next tasks 2, Specs 2, Overlap 1, Last edited"
    And I see "2.2 Ninety-day window"

  Scenario: Ticking a task on the focus page saves it
    When I go to "/focus"
    And I focus on "add-analytics"
    And I tick the task "2.2 Ninety-day window"
    Then only the file "changes/add-analytics/tasks.md" was written
    And the tabs are "Next tasks 1, Specs 2, Overlap 1, Last edited"

  Scenario: Scoping the viewer hides specs the change does not touch
    When I go to "/focus"
    And I focus on "add-analytics"
    And I scope the viewer to the focus
    Then the menu lists "links"
    And the menu does not list "accounts"

  Scenario: The overlap tab names the change that shares requirements
    When I go to "/focus"
    And I focus on "add-analytics"
    And I click the tab "Overlap"
    Then I see "expiring-links"
    And I see "1 requirement in common"
