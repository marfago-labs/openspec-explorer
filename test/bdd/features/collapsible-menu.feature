Feature: A menu on the left that collapses to icons and counts
  As someone reading a long spec on a laptop
  I want to narrow the menu on the left to its icons and counts, and widen it again
  So that the page gets more width and I still see where I am and how much there is

  Background:
    Given I have opened the viewer

  Scenario: The menu button collapses the menu to icons and counts, and expands it again
    When I click the menu button
    Then the menu on the left is a rail of icons
    And the rail shows the count "15" with no label next to it
    And the menu button says "Expand the menu"
    When I click the menu button
    Then the menu on the left is at full width
    And the menu button says "Collapse the menu"

  Scenario: In the rail, a section's icon opens the full menu at that section
    When I press the key "["
    And I click the "Archive" icon in the rail
    Then the menu on the left is at full width
    And the menu section "archive" is open

  Scenario: The rail marks the section of the open page
    When I click the menu item "links"
    And I press the key "["
    Then the rail marks the section "specs"

  Scenario: The [ key collapses the menu, and the choice stays after a reload
    When I press the key "["
    Then the menu on the left is a rail of icons
    When I press the browser's reload button
    Then the menu on the left is a rail of icons
    When I press the key "["
    Then the menu on the left is at full width

  Scenario: On a narrow screen the same button slides the full menu in
    Given the window is 700 pixels wide
    When I click the menu button
    Then the menu on the left slides in at full width

  Scenario: The menu button says what a click will do, and whether the menu is expanded
    Then the menu button's tooltip is "Collapse the menu to icons — press ["
    And the menu button is marked expanded
    When I click the menu button
    Then the menu button's tooltip is "Expand the menu — press ["
    And the menu button is marked collapsed

  Scenario: Every icon in the rail names what it opens when pointed at
    When I press the key "["
    Then every icon in the rail has a tooltip
    And the "Active changes" icon in the rail has its count "2"

  Scenario: An icon in the rail opens its page, and the menu stays a rail
    When I press the key "["
    And I click the "Dashboard" icon in the rail
    Then the page heading is "Dashboard"
    And the menu on the left is a rail of icons

  Scenario: A section opened from the rail stays open after collapsing again
    When I press the key "["
    And I click the "Archive" icon in the rail
    And I press the key "["
    And I press the key "["
    Then the menu section "archive" is open

  Scenario: The rail does not make the page scroll sideways
    When I press the key "["
    And I go to "/reqs"
    Then the page does not scroll sideways

  Scenario: Typing [ in a field types it, and leaves the menu alone
    When I type "[" in the menu filter
    Then the menu on the left keeps its full width
    And the menu filter holds "["

  Scenario: The [ key does nothing while the help or the settings are open
    When I open the help
    And I press the key "["
    Then the menu on the left is at full width
    When I press the key "Escape"
    And I open the settings
    And I press the key "["
    Then the menu on the left is at full width

  Scenario: The help lists the [ key
    When I open the help
    Then the shortcut list says "collapse the menu on the left to icons and counts, or expand it"

  Scenario: With the rail chosen, a narrow screen still slides in the full menu, and Escape closes it
    When I press the key "["
    And the window is 700 pixels wide
    Then the menu button says "Open the menu"
    When I click the menu button
    Then the menu on the left slides in at full width
    And the menu shows its labels
    And the menu button says "Close the menu"
    When I press the key "Escape"
    Then the menu on the left is out of sight

  Scenario: Back on a wide screen, the rail is still there
    When I press the key "["
    And the window is 700 pixels wide
    And the window is 1280 pixels wide
    Then the menu on the left is a rail of icons
    And the menu button says "Expand the menu"

  # ---- responsive: where the slide-in stops and the rail starts, phones, tablets and resizing
  Scenario Outline: The menu button slides the menu in up to 900 pixels wide, and makes a rail from 901
    Given the window is <width> pixels wide
    When I click the menu button
    Then the menu on the left <result>

    Examples:
      | width | result                       |
      | 390   | slides in at full width      |
      | 768   | slides in at full width      |
      | 900   | slides in at full width      |
      | 901   | is a rail of icons           |
      | 1024  | is a rail of icons           |
      | 1920  | is a rail of icons           |

  Scenario: Narrowing the window puts the full menu out of sight, behind the button
    Then the menu on the left is at full width
    When the window is 800 pixels wide
    Then the menu on the left is out of sight
    And the menu button says "Open the menu"
    And the menu button is marked collapsed

  Scenario: Widening the window with the slide-in open shows the menu in place, with no scrim
    Given the window is 800 pixels wide
    When I click the menu button
    And the window is 1280 pixels wide
    Then the menu on the left is at full width
    And the scrim is hidden
    And the menu button says "Collapse the menu"

  Scenario: On a phone the slide-in leaves a strip of the page, and picking a page closes it
    Given the window is 390 pixels wide
    Then the menu button is shown
    When I click the menu button
    Then the menu on the left is at most 86 percent of the window wide
    And the scrim is shown
    When I click the menu item "Dashboard"
    Then the page heading is "Dashboard"
    And the menu on the left is out of sight
    And the page does not scroll sideways

  Scenario: On a narrow screen the [ key slides the menu in, and a click on the scrim closes it
    Given the window is 700 pixels wide
    When I press the key "["
    Then the menu on the left slides in at full width
    When I click the scrim
    Then the menu on the left is out of sight

  Scenario: The rail gives the page more room
    Given the window is 1280 pixels wide
    And I note how wide the page area is
    When I press the key "["
    Then the page area is at least 150 pixels wider

  Scenario: On a short window the rail scrolls up and down, never sideways, and every badge stays inside it
    Given the window is 1024 by 420 pixels
    When I press the key "["
    Then the menu on the left is a rail of icons
    And the menu scrolls up and down but not sideways
    And every badge in the rail stays inside it

  Scenario: On a tablet in landscape the rail and the page fit without scrolling sideways
    Given the window is 1024 by 768 pixels
    When I press the key "["
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the menu on the left is a rail of icons
    And the page does not scroll sideways

  Scenario: FR-01 In the rail, the focus's badge is the tasks left, and fits
    When I go to "/focus"
    And I focus on "add-analytics"
    And I press the key "["
    Then the "Focus" icon in the rail has the badge "2"
    And every badge in the rail stays inside it

  Scenario: FR-01 In the full menu, the focus's badge is the tasks done of all, and says so when pointed at
    When I go to "/focus"
    And I focus on "add-analytics"
    Then the "Focus" icon in the rail has the badge "3/5"
    And the menu item "Focus" says "Focus: 3 of 5 tasks done in add-analytics (g f)" when pointed at
    When I press the key "["
    Then the menu item "Focus" says "Focus: 3 of 5 tasks done in add-analytics (g f)" when pointed at

  Scenario Outline: A card's tools show without hovering where they would otherwise leave an empty line
    Given the window is <width> pixels wide
    When I go to "/f/specs%2Flinks%2Fspec.md"
    And I move the mouse away from the cards
    Then the tools of the first card are <state>

    Examples:
      | width | state  |
      | 390   | shown  |
      | 800   | shown  |
      | 900   | shown  |
      | 1280  | hidden |
