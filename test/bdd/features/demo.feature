Feature: The demo of the hosted copy
  The hosted copy offers a made-up project, opened from memory, with a tour of every view.
  The npm package and local runs never offer it.

  Background:
    Given the hosted copy offers the demo

  Scenario: The start screen offers the demo
    When I open the hosted copy
    Then the start screen offers "Try the demo"

  Scenario: A local copy does not offer the demo
    Given the copy is not the hosted one
    When I open the hosted copy
    Then the start screen does not offer the demo

  Scenario: The demo opens two checkouts with specs, changes and a scan
    When I open the hosted copy
    And I try the demo
    Then the status reads "shortlink-workspace › main: 32 files · 2 sources"
    And the menu lists "Branches"
    And the menu lists "add-qr-codes"
    And the demo bar says "A made-up project"

  Scenario: The tour starts on the Overview and points at its menu entry
    When I open the hosted copy
    And I try the demo
    Then the tour shows step "1 of 13" titled "Welcome to the demo"
    And the menu entry "/" is marked
    And the tour box is beside the menu, under the top bar

  Scenario Outline: Each step opens its view
    When I open the hosted copy
    And I try the demo
    And I move the tour on <n> steps
    Then the tour shows step "<step>" titled "<title>"
    And the page heading is "<heading>"

    Examples:
      | n  | step     | title            | heading          |
      | 1  | 2 of 13  | Dashboard        | Dashboard        |
      | 2  | 3 of 13  | Pipeline         | Pipeline         |
      | 3  | 4 of 13  | A change         | expiring-links   |
      | 4  | 5 of 13  | A spec           | links            |
      | 5  | 6 of 13  | All requirements | Requirements     |
      | 6  | 7 of 13  | Focus            | Focus            |
      | 7  | 8 of 13  | Timeline         | Timeline         |
      | 8  | 9 of 13  | Compare          | Compare changes  |
      | 9  | 10 of 13 | Matrix           | Matrix           |
      | 10 | 11 of 13 | Branches         | Branches         |

  Scenario: The ADR step shows a record read from docs/adr
    When I open the hosted copy
    And I try the demo
    And I move the tour on 11 steps
    Then the tour shows step "12 of 13" titled "ADRs"
    And I see "Short codes are random, not counted"
    And I see "docs/adr/0001-random-short-codes.md"

  Scenario: The Dashboard shows tests and an ADR not written yet
    When I open the hosted copy
    And I try the demo
    And I end the tour
    And I go to "/dashboard"
    Then I see "8 of 11"
    And I see "1 not written"

  Scenario: The last step points at Open folder and ends with Done
    When I open the hosted copy
    And I try the demo
    And I move the tour on 12 steps
    Then the tour shows step "13 of 13" titled "Your turn"
    And the button "#open" is marked
    And the tour has no "End tour" button
    When I click the tour's "Done"
    Then the tour is closed

  Scenario: The arrow keys move the tour and Esc ends it
    When I open the hosted copy
    And I try the demo
    And I press "ArrowRight"
    Then the tour shows step "2 of 13" titled "Dashboard"
    When I press "ArrowLeft"
    Then the tour shows step "1 of 13" titled "Welcome to the demo"
    When I press "Escape"
    Then the tour is closed

  Scenario: The viewer's own shortcuts wait while the tour is open
    When I open the hosted copy
    And I try the demo
    And I press "g"
    And I press "d"
    Then the tour shows step "1 of 13" titled "Welcome to the demo"
    And the page heading is "shortlink-workspace"

  Scenario: Back goes to the step before and is not on the first step
    When I open the hosted copy
    And I try the demo
    Then the tour has no "Back" button
    When I click the tour's "Next"
    And I click the tour's "Back"
    Then the tour shows step "1 of 13" titled "Welcome to the demo"

  Scenario: The tour can be taken again from the demo bar and from the help
    When I open the hosted copy
    And I try the demo
    And I end the tour
    And I click the link or button "Take the tour"
    Then the tour shows step "1 of 13" titled "Welcome to the demo"
    When I end the tour
    And I press "?"
    And I click the link or button "Take the tour of the demo"
    Then the tour shows step "1 of 13" titled "Welcome to the demo"

  Scenario: The help offers no tour outside the demo
    When I open the hosted copy
    And I press "?"
    Then the help has no tour button

  Scenario: A ticked task is kept in the tab only
    When I open the hosted copy
    And I try the demo
    And I end the tour
    And I go to "/c/expiring-links"
    And I click the tab "Tasks"
    And I tick the task "Check expiry on redirect"
    Then the task "Check expiry on redirect" is ticked
    And the menu shows "expiring-links" with "3/4"
    When I press the browser's reload button
    And the demo has opened
    And I go to "/c/expiring-links"
    And I click the tab "Tasks"
    Then the task "Check expiry on redirect" is not ticked

  Scenario: A reload opens the demo again, without the tour
    When I open the hosted copy
    And I try the demo
    And I end the tour
    And I press the browser's reload button
    And the demo has opened
    Then the tour is closed
    And the demo bar says "A made-up project"

  Scenario: The demo is not remembered as the last folder, and its settings are not saved
    When I open the hosted copy
    And I try the demo
    And I end the tour
    And I open the settings
    And I click the link or button "Save"
    Then no folder is remembered
    And no settings are saved in this browser

  Scenario: The demo's settings find ADRs and count checks/ as tests
    When I open the hosted copy
    And I try the demo
    And I end the tour
    And I open the settings
    Then the ID patterns include "ADR[ -]\d+"
    When I open the settings tab "Code"
    Then the field "Also count as tests" says "checks/"

  Scenario: Leaving the demo goes back to the start screen and the saved settings
    Given this browser has saved the setting "staleDays" as 30
    When I open the hosted copy
    And I try the demo
    And I end the tour
    And I click the link or button "Leave the demo"
    Then the start screen offers "Try the demo"
    And the demo bar is hidden
    And the setting "staleDays" in use is 30

  Scenario: Opening my own folder leaves the demo
    Given the example folder
    When I open the hosted copy
    And I try the demo
    And I end the tour
    And I open my own folder
    Then the demo bar is hidden
    And the status reads "openspec: 22 files"
    When I press the browser's reload button
    Then the demo bar is hidden

  Scenario: A browser with no folder access can still try the demo
    Given this browser has no folder access
    When I open the hosted copy
    Then the status reads "This browser has no folder access. Use Chrome or Edge. You can still try the demo."
    When I try the demo
    Then the menu lists "Dashboard"

  Scenario: The demo cannot be fetched
    Given the demo file cannot be fetched
    When I open the hosted copy
    And I click the link or button "Try the demo"
    Then the status reads "The demo could not be opened: the server answered 404"
    And the demo bar is hidden

  Scenario Outline: On a narrow screen the tour is a sheet at the foot
    Given a browser window <width> pixels wide
    When I open the hosted copy
    And I try the demo
    Then the tour box is a sheet at the foot of the window
    And the demo bar fits the window
    And the page does not scroll sideways
    When I move the tour on 12 steps
    Then the button "#open" is marked

    Examples:
      | width |
      | 390   |
      | 600   |
      | 900   |

  Scenario Outline: On a wide screen the box stays in the window at every step
    Given a browser window <width> pixels wide
    When I open the hosted copy
    And I try the demo
    Then at every step the tour box is inside the window and under the top bar

    Examples:
      | width |
      | 901   |
      | 1280  |

  Scenario Outline: The tour box comes back to its place after the window is resized
    Given a browser window 1280 pixels wide
    When I open the hosted copy
    And I try the demo
    And I move the tour on 2 steps
    And the window is <first> pixels wide
    And the window is <second> pixels wide
    Then the tour shows step "3 of 13" titled "Pipeline"
    And the tour box is <where>

    Examples:
      | first | second | where                                   |
      | 600   | 1280   | beside the menu, under the top bar      |
      | 390   | 1000   | beside the menu, under the top bar      |
      | 1000  | 1280   | beside the menu, under the top bar      |
      | 1280  | 600    | a sheet at the foot of the window       |
      | 600   | 390    | a sheet at the foot of the window       |
