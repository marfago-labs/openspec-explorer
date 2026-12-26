Feature: Archive readiness
  As the person who decides when a change is archived
  I want the viewer to show what stands in the way
  So that I archive on evidence, while the archiving itself stays with the OpenSpec tooling

  Background:
    Given the example folder

  Scenario: A finished change with nothing left to write passes every check
    Given every task of "expiring-links" is done
    And I have opened the viewer
    When I go to "/c/expiring-links?tab=overview"
    Then the checklist says "6 of 6 checks pass"
    And the current stage is "Ready to archive"
    And the checklist has the note "add-analytics"

  Scenario: Capabilities that are not written yet keep a finished change open
    Given every task of "add-analytics" is done
    And I have opened the viewer
    When I go to "/c/add-analytics?tab=overview"
    Then the checklist says "5 of 6 checks pass"
    And the check "Every task is done" is done
    And the check "3 capabilities not written yet" is open
    And the current stage is "Implementing"

  Scenario: An open check states the fact, not its goal
    Given I have opened the viewer
    When I go to "/c/add-analytics?tab=overview"
    Then the check "2 of 5 tasks still open" is open
    And no open check reads "Every task is done"

  Scenario: A change without tasks is asked for a task list, not told every task is done
    Given the file "changes/expiring-links/tasks.md" says "## 1. Work\n* [ ] 1.1 written with a star\n"
    And I have opened the viewer
    When I go to "/c/expiring-links?tab=overview"
    Then the check "No tasks yet" is open
    And I see "tasks.md has no tasks written as - [ ] …"
    And I do not see "Every task is done"

  Scenario: Archived changes have no checklist
    Given I have opened the viewer
    When I go to "/c/2026-12-03-add-links"
    Then there is no archive checklist

  Scenario: The pipeline keeps an unfinished-spec change out of "Ready to archive"
    Given every task of "add-analytics" is done
    And every task of "expiring-links" is done
    And I have opened the viewer
    When I go to "/pipeline"
    Then the pipeline column "Ready to archive" holds "expiring-links"
    And the pipeline column "Ready to archive" does not hold "add-analytics"
    And the pipeline column "Implementing" holds "add-analytics"

  Scenario: Specs of a finished change read "Merges on archive", not "Drafting"
    Given every task of "expiring-links" is done
    And I have opened the viewer
    When I go to "/c/expiring-links?tab=overview"
    Then the spec "links" of the change is labelled "Merges on archive"

  Scenario: Specs of a change still in progress read "Drafting"
    Given I have opened the viewer
    When I go to "/c/expiring-links?tab=overview"
    Then the spec "links" of the change is labelled "Drafting"
