Feature: The Dashboard's charts on phones, tablets and laptops
  As someone checking spec health from any screen
  I want the charts, their colours and the test split to fit the window
  So that nothing is cut off or pushes the page sideways

  Background:
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And the folder "app" has the file "tests/test_links.py" saying "def test_create():\n    \"\"\"LNK-01: a short link is created\"\"\"\n"
    And the folder "app" has the file "openspec/specs/notes/spec.md" saying "# Notes Specification\n\n## Purpose\n\nNotes.\n\n## Requirements\n\n### Requirement: A note is kept\nA note SHALL be kept.\n"
    And the folder "app" has the file "openspec/changes/drop-codes/specs/links/spec.md" saying "# Spec Delta\n\n## REMOVED Requirements\n\n### Requirement: LNK-05 Codes are never reused\n**Reason**: codes go.\n"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code

  Scenario Outline: After a scan the whole Dashboard fits the window, at every width
    Given the window is <width> pixels wide
    When I go to "/dashboard"
    Then the bar of "links" on the Dashboard has 1 tested and 4 untested
    And the page does not scroll sideways
    And every legend on the Dashboard fits its card
    And every number on a Dashboard bar fits inside its bar
    And every capability bar stays inside its card

    Examples:
      | width |
      | 390   |
      | 768   |
      | 1024  |
      | 1440  |

  Scenario Outline: The two charts sit side by side where there is room, one above the other where there is not
    Given the window is <width> pixels wide
    When I go to "/dashboard"
    Then the Dashboard charts are <layout>

    Examples:
      | width | layout       |
      | 390   | stacked      |
      | 768   | stacked      |
      | 1440  | side by side |

  Scenario Outline: The colours keep their meaning on a phone, in either theme
    Given the window is 390 pixels wide
    And the theme is <theme>
    When I go to "/dashboard"
    Then the tested part is the colour of a green dot and the untested part the colour of an amber dot
    And the "removed" bars and the REMOVED badge share one colour
    And the bars of "Scenarios per requirement" are the accent blue
    And the 0 column of the Scenarios chart counts "1" and is amber

    Examples:
      | theme |
      | light |
      | dark  |
