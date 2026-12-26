Feature: One colour for each thing a change does to a requirement
  As someone reading the Dashboard, a spec and a change
  I want added, modified and removed to look the same everywhere
  So that I read the colour once and know it on every page

  Background:
    Given the file "changes/drop-codes/proposal.md" says "## Why\nCodes go.\n"
    And the file "changes/drop-codes/specs/links/spec.md" says "# Spec Delta\n\n## REMOVED Requirements\n\n### Requirement: LNK-05 Codes are never reused\n**Reason**: codes go.\n"
    And I have opened the viewer

  Scenario Outline: The Dashboard's bars for added, modified and removed take the colours of the badges, in either theme
    Given the theme is <theme>
    When I go to "/dashboard"
    Then the "added" bars and the ADDED badge share one colour
    And the "modified" bars and the MODIFIED badge share one colour
    And the "removed" bars and the REMOVED badge share one colour
    And the legend shows the same three colours
    And the numbers on the bars are readable

    Examples:
      | theme |
      | light |
      | dark  |

  Scenario: The bar beside a requirement in the list next to a spec takes the same colours
    When I go to "/f/changes%2Fexpiring-links%2Fspecs%2Flinks%2Fspec.md"
    Then the "added" bar beside a requirement and the ADDED badge share one colour
    And the "modified" bar beside a requirement and the MODIFIED badge share one colour

  Scenario Outline: The Dashboard's other charts count in the same blue as the links, in either theme
    Given the theme is <theme>
    When I go to "/dashboard"
    Then the bars of "Requirements per capability" are the accent blue
    And the bars of "Scenarios per requirement" are the accent blue

    Examples:
      | theme |
      | light |
      | dark  |

  Scenario: With every requirement holding a scenario, the 0 column of the Scenarios chart is empty and not marked
    When I go to "/dashboard"
    Then the 0 column of the Scenarios chart counts "0" and is not marked

