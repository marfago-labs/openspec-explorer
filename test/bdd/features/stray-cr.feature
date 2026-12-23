Feature: A carriage return left inside a line
  As someone whose editor left a lone CR in a spec
  I want the requirements to stay visible and the file to be named
  So that a requirement never vanishes without a word

  Background:
    Given the example folder

  Scenario: A clean folder has no such check
    Given I have opened the viewer
    When I go to "/dashboard"
    Then the check "Files with a carriage return inside a line" lists nothing

  Scenario: The requirement is still listed, and the title ends at the CR
    Given the spec "specs/accounts/spec.md" has a lone carriage return in its first requirement title
    And I have opened the viewer
    When I go to "/f/specs%2Faccounts%2Fspec.md"
    Then the spec shows 4 requirements
    And the menu count of "accounts" is "4"
    And the first requirement is named "An account is identified by an email address"
    And the first requirement has the ID "ACC-01"

  Scenario: The Dashboard names the file
    Given the spec "specs/accounts/spec.md" has a lone carriage return in its first requirement title
    And I have opened the viewer
    When I go to "/dashboard"
    Then the check "Files with a carriage return inside a line" lists "specs/accounts/spec.md"

  Scenario: A task list with a lone CR is drawn with every task, as it is counted
    Given the task list "changes/expiring-links/tasks.md" reads "## 1. Work\n\n- [ ] 1.1 a\r- [x] 1.2 b\n"
    And I have opened the viewer
    When I go to "/f/changes%2Fexpiring-links%2Ftasks.md"
    Then the page shows 2 task boxes, 1 of them ticked
    And no task text holds another task
    When I go to "/c/expiring-links?tab=tasks"
    Then the page shows 2 task boxes, 1 of them ticked
