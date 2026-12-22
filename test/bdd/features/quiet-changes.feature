Feature: Changes that have gone quiet
  As someone who lets changes slip
  I want the overview to point at changes nobody has touched for a while
  So that nothing is forgotten

  Background:
    Given the example folder

  Scenario: A change untouched for 12 days is flagged
    Given every file of "expiring-links" was last edited 12 days ago
    And I have opened the viewer
    Then the quiet row names "expiring-links"
    And the quiet row says "no edit for 12 days"

  Scenario: Recently edited changes are not flagged
    Given I have opened the viewer
    Then there is no quiet row

  Scenario: The number of quiet days is a setting
    Given every file of "expiring-links" was last edited 12 days ago
    And I have opened the viewer
    When I open the settings
    And I set the quiet days to "14"
    And I save the settings
    Then there is no quiet row

  Scenario: A quiet-days value that makes no sense is refused
    Given I have opened the viewer
    When I open the settings
    And I set the quiet days to "0"
    And I save the settings
    Then the settings dialog is open
    And the settings dialog says "quiet"

  Scenario: Dates from a checkout or copy are not presented as edit times
    Given every file in the folder has the same last-edited time of 12 days ago
    And I have opened the viewer
    Then I see "File dates are not shown"
    And I do not see "Recently edited"
    And there is no quiet row
    And I see "In progress"
    And I see "created 2026-12-14"
    And I see "2/4 tasks"

  Scenario: Real edit dates are shown
    Given I have opened the viewer
    Then I see "Recently edited"
    And I do not see "File dates are not shown"
