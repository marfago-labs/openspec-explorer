Feature: The requirement list beside a spec marks the one being read
  As someone reading a long spec
  I want the list beside it to mark where I am, down to the last requirement
  So that the last requirements are never left unmarked

  Background:
    Given the example folder
    And the spec "specs/accounts/spec.md" has 6 more requirements
    And I have opened the viewer
    When I go to "/f/specs%2Faccounts%2Fspec.md"

  Scenario: At the top the first requirement is marked
    Then the side list marks "ACC-01"

  Scenario: Scrolled to the very bottom, the last requirement is marked
    When I scroll the spec to the bottom
    Then the side list marks "ACC-10"

  Scenario: A requirement near the end picked in the list stays marked
    When I pick "ACC-09" in the side list
    Then the side list marks "ACC-09"
    And the requirement "ACC-09" is on screen

  Scenario: After a pick, scrolling by hand moves the mark again
    When I pick "ACC-09" in the side list
    And I scroll the spec to the top by hand
    Then the side list marks "ACC-01"

  Scenario: After a pick, a key that moves on clears the pick
    When I pick "ACC-09" in the side list
    And I press the key "j" to move on
    Then the side list marks "ACC-10"

  Scenario: The keys walk through the last requirements too
    When I press the key "j" to move on
    And I press the key "j" to move on
    Then the side list marks "ACC-02"
    When I pick "ACC-08" in the side list
    And I press the key "j" to move on
    Then the side list marks "ACC-09"
    When I press the key "j" to move on
    Then the side list marks "ACC-10"
    When I press the key "k" to move on
    Then the side list marks "ACC-09"
