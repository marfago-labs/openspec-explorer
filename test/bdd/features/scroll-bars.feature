Feature: Quiet scroll bars
  Every scroll bar is thin, in the theme's colours, and drawn only while the pointer is over its area
  or the area holds the focus. Pointing at the page shows its bar, not those of the lists inside it.

  Background:
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And the folder "app" has 30 specs of 30 requirements each
    And a browser window 1280 by 420 pixels

  Scenario Outline: An area's scroll bar is hidden until the pointer is over it
    Given I have opened the viewer
    When I go to "/f/specs%2Fnotes-01%2Fspec.md"
    Then the <area> scrolls
    When I point at nothing that scrolls
    Then the scroll bar of the <area> is thin and hidden
    When I point at the <area>
    Then the scroll bar of the <area> is thin and shown

    Examples:
      | area      |
      | menu      |
      | page      |
      | side list |

  Scenario: Pointing at the menu shows its bar only, not the page's or the side list's
    Given I have opened the viewer
    When I go to "/f/specs%2Fnotes-01%2Fspec.md"
    And I point at the menu
    Then the scroll bar of the menu is thin and shown
    And the scroll bar of the page is thin and hidden
    And the scroll bar of the side list is thin and hidden

  Scenario: Pointing at the side list shows its bar and the page's, which holds it
    Given I have opened the viewer
    When I go to "/f/specs%2Fnotes-01%2Fspec.md"
    And I point at the side list
    Then the scroll bar of the side list is thin and shown
    And the scroll bar of the page is thin and shown
    And the scroll bar of the menu is thin and hidden

  Scenario: The keyboard shows the bar of the area it is in
    Given I have opened the viewer
    When I point at nothing that scrolls
    And I put the focus in the menu's filter
    Then the scroll bar of the menu is thin and shown

  Scenario: The settings' scroll bar, in a short window
    Given I have opened the viewer
    When I open the settings
    Then the settings scroll
    When I point at nothing that scrolls
    Then the scroll bar of the settings is thin and shown, as the focus is in a field there
    When I move the focus to the settings tabs
    Then the scroll bar of the settings is thin and hidden
    When I point at the settings
    Then the scroll bar of the settings is thin and shown

  Scenario Outline: The same in the dark theme
    Given I have opened the viewer
    And the theme is <theme>
    When I go to "/f/specs%2Fnotes-01%2Fspec.md"
    And I point at the menu
    Then the scroll bar of the menu is drawn in the theme's axis colour

    Examples:
      | theme |
      | light |
      | dark  |

  Scenario: On a narrow screen, the slid-in menu's bar shows while the pointer is over it
    Given a browser window 390 by 600 pixels
    And I have opened the viewer
    When I open the slide-in menu
    And I point at the menu
    Then the scroll bar of the menu is thin and shown
