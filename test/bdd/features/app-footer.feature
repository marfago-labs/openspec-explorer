Feature: A footer on every screen
  As someone using the viewer
  I want a narrow footer at the bottom of every screen, as in a web console
  So that the version, the licence and where to report a problem are always one click away

  Scenario: SF-01 The footer says the version and links to the licence, the source and where to report a problem
    When I open the viewer without picking a folder
    Then the footer says "OpenSpec Explorer VERSION (local files) © 2026-2027 Marco Fago MIT licence · Source code · Report a problem"
    And the footer links to "MIT licence" at "https://github.com/marfago-labs/openspec-explorer/blob/main/LICENSE"
    And the footer links to "Source code" at "https://github.com/marfago-labs/openspec-explorer"
    And the footer links to "Report a problem" at "https://github.com/marfago-labs/openspec-explorer/issues"

  Scenario: SF-01 A release links to the licence at its tag
    Given this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    Then the footer links to "MIT licence" at "https://github.com/marfago-labs/openspec-explorer/blob/vVERSION/LICENSE"

  Scenario Outline: SF-01 The footer is one narrow line at the bottom of the window, <width> by <height>
    Given a browser window <width> pixels wide and <height> pixels tall
    When I open the viewer without picking a folder
    Then the footer is one line 28 pixels tall at the bottom of the window
    And nothing in the footer spills out of it, though the version and the copyright may be cut short
    And the footer's links are shown whole
    And the footer shows <shown>
    And the footer's copyright reads "<copyright>"

    Examples:
      | width | height | shown                       | copyright          |
      | 1280  | 800    | the version and the links   | © 2026-2027 Marco Fago  |
      | 768   | 1024   | the version and the links   | © 2026-2027 Marco Fago  |
      | 430   | 930    | only the links              | © 2026-2027 Marco Fago  |
      | 390   | 760    | only the links              | © 2026-2027             |
      | 360   | 740    | only the links              | © 2026-2027             |

  Scenario: SF-02 On the narrowest phones the footer holds the links only
    Given a browser window 320 pixels wide and 640 pixels tall
    When I open the viewer without picking a folder
    Then the footer is one line 28 pixels tall at the bottom of the window
    And nothing in the footer spills out of it
    And the footer shows only the links
    And the footer shows no copyright

  Scenario Outline: SF-02 On a wide window nothing in the footer is cut short but the visits notice, <width> wide
    Given the hosted copy counts visits
    And this copy was built from "def5678", 3 commits after the tag "vVERSION", on "2026-12-23"
    And a browser window <width> pixels wide and 800 pixels tall
    When I open the viewer without picking a folder
    Then nothing in the footer spills out of it

    Examples:
      | width |
      | 1600  |
      | 1280  |

  Scenario: SF-02 The copyright can be read whole by pointing at it
    When I open the viewer without picking a folder
    Then the footer's copyright reads "© 2026-2027 Marco Fago" when pointed at

  # Fonts differ by system: Linux draws the same words wider than Windows. The words are drawn wider here on purpose
  Scenario Outline: SF-02 The footer still fits when its words are drawn wider, as on other systems, <width> wide
    Given a browser window <width> pixels wide and 800 pixels tall
    When I open the viewer without picking a folder
    And the footer's words are drawn wider, as some systems draw them
    Then nothing in the footer spills out of it, though the version and the copyright may be cut short
    And the footer's links are shown whole

    Examples:
      | width |
      | 1280  |
      | 900   |
      | 641   |
      | 640   |
      | 430   |
      | 419   |
      | 360   |
      | 320   |

  Scenario Outline: SF-02 On the hosted copy the footer still fits when its words are drawn wider, <width> wide
    Given the hosted copy counts visits
    And this copy was built from "def5678", 3 commits after the tag "vVERSION", on "2026-12-23"
    And a browser window <width> pixels wide and 800 pixels tall
    When I open the viewer without picking a folder
    And the footer's words are drawn wider, as some systems draw them
    Then nothing in the footer spills out of it, though the version and the copyright may be cut short
    And the footer's links are shown whole

    Examples:
      | width |
      | 1600  |
      | 1024  |
      | 641   |

  Scenario: SF-01 The footer stays with a folder open, below the page as it scrolls
    Given the example folder
    When I open the viewer and pick the folder
    Then I see "2 capabilities"
    And the footer is one line 28 pixels tall at the bottom of the window
    And the page ends above the footer
    When I scroll the page to the bottom
    Then the footer is one line 28 pixels tall at the bottom of the window

  Scenario Outline: SF-01 On the hosted copy the visits notice is cut short, and shown whole on pointing, <width> wide
    Given the hosted copy counts visits
    And a browser window <width> pixels wide and 800 pixels tall
    When I open the viewer without picking a folder
    Then the footer is one line 28 pixels tall at the bottom of the window
    And nothing in the footer spills out of it, though the version and the copyright may be cut short
    And the visits notice in the footer can be read whole by pointing at it

    Examples:
      | width |
      | 1600  |
      | 900   |

  Scenario: SF-01 The notice of a new version sits above the footer
    Given a browser window 1280 pixels wide and 800 pixels tall
    When I open the viewer without picking a folder
    And the notice of a new version is shown
    Then the notice of a new version ends above the footer
