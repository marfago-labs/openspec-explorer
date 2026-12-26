Feature: Requirements with no scenario stand out in the Scenarios chart
  As someone checking spec health on the Dashboard
  I want requirements without a scenario marked in the same amber as untested ones
  So that colour on the Dashboard only ever points at something to fix

  Background:
    Given the file "specs/notes/spec.md" says "# Notes Specification\n\n## Purpose\n\nNotes.\n\n## Requirements\n\n### Requirement: NTE-01 A note is kept\nA note SHALL be kept.\n"
    And I have opened the viewer

  Scenario Outline: Requirements with no scenario make the 0 column of the Scenarios chart amber, as no test is
    Given the theme is <theme>
    And I go to "/dashboard"
    Then the 0 column of the Scenarios chart counts "1" and is amber
    And the 0 column of the Scenarios chart explains "no scenario yet: each needs one"

    Examples:
      | theme |
      | light |
      | dark  |
