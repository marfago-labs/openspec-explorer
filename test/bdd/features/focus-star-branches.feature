Feature: The focus star on the Branches page
  As someone comparing branches of one repository
  I want my focus starred on the Branches page too
  So that an overlap or a difference in my own change stands out

  Background:
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And a worktree folder "app-two" of "app" on branch "spec/two" with the example specs
    And the folder "app-one" has the file "openspec/changes/add-analytics/proposal.md" saying "## Why\nVersion one.\n"
    And the folder "app-two" has the file "openspec/changes/add-analytics/proposal.md" saying "## Why\nVersion two.\n"
    And the folder "app-one" has the file "openspec/changes/expiring-links/proposal.md" saying "## Why\nOne.\n"
    And the folder "app-two" has the file "openspec/changes/expiring-links/proposal.md" saying "## Why\nTwo.\n"
    And I have opened the viewer
    When I go to "/focus"
    And I focus on "add-analytics"

  Scenario: An overlap card about the focus has the star, and one about another change has none
    When I go to "/branches"
    Then the overlap card for "add-analytics" has the focus star
    And the overlap card for "expiring-links" has no focus star
