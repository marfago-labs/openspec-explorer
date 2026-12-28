Feature: The list beside a spec: its colours, and why a row has no dot
  The bars beside the requirements show what the changes do to them, in the theme's colours.
  With no dot yet, a row's tooltip says why, and points at the one Scan code, at the top.

  Background:
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And the folder "app" has the file "tests/test_links.py" saying "def test_create():\n    \"\"\"LNK-01: a short link is created\"\"\"\n"

  Scenario: Before a scan, a row's tooltip points at Scan code at the top, and the list has no button of its own
    Given I have opened the viewer
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the side list tooltip of "LNK-01" says "Bar, green: added by 2026-12-03-add-links (archived)\nNo dot: Scan code, at the top, shows which tests mention each requirement"
    And the side list does not offer "Scan code"

  Scenario: A requirement with no ID says the scan cannot look for it, before and after a scan
    Given the requirement "LNK-05 Codes are never reused" of "app/openspec/specs/links/spec.md" is renamed to "Codes are never reused"
    And I have opened the viewer
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the side list tooltip of "Codes are never reused" says "Bar, green: added by 2026-12-03-add-links (archived)\nNo dot: it has no ID, so the code scan cannot look for it"
    When I scan the code
    Then the side list item "Codes are never reused" has no dot
    And the side list item "LNK-01" has a green dot
    And the side list tooltip of "Codes are never reused" says "Bar, green: added by 2026-12-03-add-links (archived)\nNo dot: it has no ID, so the code scan cannot look for it"

  Scenario: With the openspec folder itself picked, the tooltip says what to open instead
    Given the example folder only, picked as the openspec folder itself
    And I have opened the viewer
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the side list tooltip of "LNK-01" says "Bar, green: added by 2026-12-03-add-links (archived)\nNo dot: to see which tests mention it, open the repository folder instead of the openspec folder"

  Scenario Outline: The bars are drawn in the theme's colours
    Given the folder "app" has the file "openspec/changes/drop-links/proposal.md" saying "## Why\nLinks change.\n"
    And the folder "app" has the file "openspec/changes/drop-links/specs/links/spec.md" saying "# Spec Delta\n\n## ADDED Requirements\n\n### Requirement: LNK-09 Links have tags\nA link MAY have tags.\n\n## MODIFIED Requirements\n\n### Requirement: LNK-02 A bad address is refused\nRefused, with a reason.\n\n## REMOVED Requirements\n\n### Requirement: LNK-01 A short link is created\n**Reason**: links go.\n"
    And I have opened the viewer
    And the theme is <theme>
    When I go to "/f/changes%2Fdrop-links%2Fspecs%2Flinks%2Fspec.md"
    Then the side list bar of "LNK-09" is green and says "Bar, green: added by this change"
    And the side list bar of "LNK-02" is amber and says "Bar, amber: modified by this change"
    And the side list bar of "LNK-01" is red and says "Bar, red: removed by this change"

    Examples:
      | theme |
      | light |
      | dark  |

  Scenario: On a narrow screen there is no side list
    Given a browser window 1100 pixels wide
    And I have opened the viewer
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the list beside the spec is hidden
