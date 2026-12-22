Feature: The menu
  As someone with many specs and changes
  I want to filter the menu and keep it tidy
  So that I can reach things quickly

  Background:
    Given the example folder
    And I have opened the viewer

  Scenario: Typing in the filter narrows the menu
    When I type "analytics" in the menu filter
    Then the menu lists "add-analytics"
    And the menu does not list "accounts"
    And the menu does not list "Dashboard"

  Scenario: A filter with no match says so
    When I type "zzzz" in the menu filter
    Then the menu says "Nothing matches"

  Scenario: Collapsing a section is remembered while I move around
    When I close the menu section "specs"
    And I go to "/dashboard"
    Then the menu section "specs" is closed

  Scenario: The archive starts closed and opens while filtering
    Then the menu section "archive" is closed
    When I type "add-links" in the menu filter
    Then the menu lists an item containing "add-links"
