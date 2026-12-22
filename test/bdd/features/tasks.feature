Feature: Ticking tasks
  As someone working through a change
  I want to tick a task in the viewer
  So that tasks.md is updated without opening an editor

  Background:
    Given the example folder
    And I have opened the viewer

  Scenario: Ticking a task writes only tasks.md
    When I go to "/c/add-analytics?tab=tasks"
    And I tick the task "2.2 Ninety-day window"
    Then only the file "changes/add-analytics/tasks.md" was written
    And the file "changes/add-analytics/tasks.md" contains "- [x] 2.2 Ninety-day window"
    And the task "2.2 Ninety-day window" is ticked
    And the active tab is "Tasks 4/5"

  Scenario: Ticking a task leaves every other line of the file alone
    When I go to "/c/add-analytics?tab=tasks"
    And I tick the task "2.2 Ninety-day window"
    Then the file "changes/add-analytics/tasks.md" contains "- [x] 1.1 Record a visit on redirect"
    And the file "changes/add-analytics/tasks.md" contains "## 2. Reading"

  Scenario: Archived changes are read only
    When I go to "/c/2026-12-03-add-links?tab=tasks"
    Then the task "1.1" cannot be ticked
    And nothing was written
