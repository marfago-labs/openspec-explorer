Feature: Phones and tablets
  As someone with a small window
  I want every page to fit and the menu to get out of the way
  So that I can read specs on any screen

  Background:
    Given the example folder

  Scenario Outline: No page scrolls sideways at <width> pixels
    Given a browser window <width> pixels wide
    And I have opened the viewer
    When I go to "<route>"
    Then the page does not scroll sideways

    Examples:
      | width | route                         |
      | 320   | /                             |
      | 320   | /pipeline                     |
      | 320   | /matrix                       |
      | 320   | /c/add-analytics?tab=tasks    |
      | 390   | /dashboard                    |
      | 390   | /compare                      |
      | 390   | /focus                        |
      | 768   | /timeline                     |
      | 768   | /reqs                         |
      | 1280  | /matrix                       |

  Scenario: On a phone the menu is a drawer
    Given a browser window 390 pixels wide
    And I have opened the viewer
    Then the navigation drawer is closed
    When I open the navigation drawer
    Then the navigation drawer is open
