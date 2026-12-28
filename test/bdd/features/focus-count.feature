Feature: The Focus count in the menu
  As someone who works on one change at a time
  I want the Focus entry of the menu to count that change's tasks, in a form that fits the collapsed menu
  So that I see how much is left without opening the change

  Background:
    Given the example folder

  Scenario: FR-01 A long task list: the full menu shows done of all, the rail the tasks left, inside the rail
    Given the change "add-analytics" has 34 tasks, 30 of them done
    When I open the viewer and pick the folder
    And I go to "/focus"
    And I focus on "add-analytics"
    Then the "Focus" icon in the rail has the badge "30/34"
    And the menu item "Focus" says "Focus: 30 of 34 tasks done in add-analytics (g f)" when pointed at
    When I press the key "["
    Then the "Focus" icon in the rail has the badge "4"
    And every badge in the rail stays inside it

  Scenario: FR-01 Every task done: the rail shows a tick
    Given the change "add-analytics" has 120 tasks, 120 of them done
    When I open the viewer and pick the folder
    And I go to "/focus"
    And I focus on "add-analytics"
    And I press the key "["
    Then the "Focus" icon in the rail has the badge "✓"
    And every badge in the rail stays inside it
    When I press the key "["
    Then the "Focus" icon in the rail has the badge "120/120"

  Scenario: FR-01 With no focus, the Focus entry has no count
    When I open the viewer and pick the folder
    And I press the key "["
    Then the "Focus" icon in the rail has no badge
