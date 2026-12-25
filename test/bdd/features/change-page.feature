Feature: A change page with tabs
  As someone reviewing one change
  I want its tasks, spec changes and files on separate tabs
  So that I can read each without scrolling past the others

  Background:
    Given the example folder
    And I have opened the viewer

  Scenario: A change opens on its overview
    When I go to "/c/add-analytics"
    Then the tabs are "Overview, Tasks 3/5, Spec changes 4, Design, Files 6"
    And the active tab is "Overview"

  Scenario: Each tab has its own address
    When I go to "/c/add-analytics?tab=tasks"
    Then the active tab is "Tasks 3/5"
    When I click the tab "Files"
    Then the address ends with "?tab=files"
    And I see "proposal.md"

  Scenario: The last tab used is remembered for the next change
    When I go to "/c/add-analytics?tab=specs"
    And I go to "/c/expiring-links"
    Then the active tab is "Spec changes 2"

  Scenario: The Design tab only appears when the change has a design
    When I go to "/c/2026-12-08-add-accounts"
    Then the tabs are "Overview, Tasks 4/4, Spec changes 4, Files 4"

  Scenario: An unknown tab falls back to the overview
    When I go to "/c/add-analytics?tab=nonsense"
    Then the active tab is "Overview"

  Scenario: Each spec the change touches links to that spec as it is now
    When I go to "/c/add-analytics?tab=specs"
    Then I see "new spec, created when this change is archived"
    When I click the spec heading "links"
    Then the address ends with "/f/specs%2Flinks%2Fspec.md"

  Scenario: Each task is marked green when done and red when not, and the mark follows the box
    When I go to "/c/add-analytics?tab=tasks"
    Then 3 tasks are marked done and 2 are marked not done
    When I tick the task "2.1 Owner-only read endpoint"
    Then 4 tasks are marked done and 1 is marked not done
