Feature: Comparing two changes
  As someone planning which change goes first
  I want two changes side by side
  So that I can see where they overlap

  Background:
    Given the example folder
    And I have opened the viewer

  Scenario: Two different changes give a comparison
    When I go to "/compare?a=expiring-links&b=add-analytics"
    Then the comparison table is shown

  Scenario: The same change on both sides can be corrected from the pickers
    When I go to "/compare?a=expiring-links&b=expiring-links"
    Then I see "Pick two different changes"
    When I choose "add-analytics" as change B
    Then the comparison table is shown
    And change A is "expiring-links" and change B is "add-analytics"

  Scenario: The swap button exchanges the two sides
    When I go to "/compare?a=expiring-links&b=add-analytics"
    And I click the link or button "⇄"
    Then change A is "add-analytics" and change B is "expiring-links"
