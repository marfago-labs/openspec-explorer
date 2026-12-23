Feature: Scoping the viewer to a change that adds only new specs
  As someone working on a change that brings new capabilities
  I want the menu to say why its Specs list is empty
  So that an empty list does not look like a broken folder

  Scenario: A change with only new specs
    Given the example folder
    And the folder "changes/add-export" has the file "proposal.md" saying "## Why\n\nExport.\n\n## Capabilities\n\n### New Capabilities\n\n- `export`: files people can download\n"
    And the folder "changes/add-export" has the file "tasks.md" saying "## 1. Build\n\n- [ ] 1.1 Export\n"
    And the folder "changes/add-export/specs/export" has the file "spec.md" saying "## ADDED Requirements\n\n### Requirement: EXP-01 A file can be downloaded\nThe system SHALL offer a file.\n\n#### Scenario: Download\n- **GIVEN** a list\n- **WHEN** the user asks\n- **THEN** a file is offered\n"
    And I have opened the viewer
    When I go to "/focus"
    And I focus on "add-export"
    And I scope the viewer to the focus
    Then the menu section "specs" counts "0"
    And the menu count of "All requirements" is "1"
    And I see the hint "Only new specs in add-export: export. They join the main specs when it is archived."
    And the menu does not list "links"

  Scenario: A change that names no spec
    Given the example folder
    And the folder "changes/tidy-up" has the file "proposal.md" saying "## Why\n\nTidy.\n"
    And the folder "changes/tidy-up" has the file "tasks.md" saying "## 1. Tidy\n\n- [ ] 1.1 Tidy\n"
    And I have opened the viewer
    When I go to "/focus"
    And I focus on "tidy-up"
    And I scope the viewer to the focus
    Then the menu section "specs" counts "0"
    And I see the hint "tidy-up names no specs."
