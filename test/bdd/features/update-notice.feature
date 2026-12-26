Feature: A notice when a new version is available
  As someone who keeps the viewer open
  I want to hear that a new version is available
  So that I can reload when it suits me, without losing my folder or my edits to an automatic reload

  Background:
    Given the clock in the page can be moved on

  Scenario: A new version on the server is offered, and Reload loads it
    Given this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    And the server now has the build "def5678", 2 commits after the tag "vVERSION"
    And 29 minutes pass
    Then the page offers no new version
    When 1 minute passes
    Then the page offers the new version "VERSION+2 (def5678)"
    And the start screen says "OpenSpec Explorer VERSION"
    When I click the link or button "Reload page"
    Then the start screen says "OpenSpec Explorer VERSION+2 (def5678), not a release"
    And the page offers no new version

  Scenario: Later hides the notice until another version comes
    Given this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    And the server now has the build "def5678", 2 commits after the tag "vVERSION"
    And 30 minutes pass
    And I click the link or button "Later"
    Then the page offers no new version
    When 30 minutes pass
    Then the page offers no new version
    When the server now has the build "0a1b2c3", 3 commits after the tag "vVERSION"
    And 30 minutes pass
    Then the page offers the new version "VERSION+3 (0a1b2c3)"

  Scenario: Coming back to the tab after a while checks at once
    Given this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    And the server now has the build "def5678", 0 commits after the tag "v9.9.9"
    And I leave the tab and come back 5 minutes later
    Then the page offers no new version
    When I leave the tab and come back 10 minutes later
    Then the page offers the new version "9.9.9"

  Scenario: A copy run from local files never checks
    When I open the viewer without picking a folder
    And the server now has the build "def5678", 0 commits after the tag "v9.9.9"
    And 60 minutes pass
    Then the page offers no new version
    And the page has not asked the server for its build again

  Scenario: After Later, a New version button at the top brings the notice back
    Given this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    Then there is no New version button
    When the server now has the build "def5678", 2 commits after the tag "vVERSION"
    And 30 minutes pass
    Then there is no New version button
    When I click the link or button "Later"
    Then the page offers no new version
    And there is a New version button
    When I click the New version button
    Then the page offers the new version "VERSION+2 (def5678)"
    And there is no New version button

  Scenario: After Later, the help dialog says a new version is available, and its Reload loads it
    Given this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    And the server now has the build "def5678", 2 commits after the tag "vVERSION"
    And 30 minutes pass
    And I click the link or button "Later"
    And I open the help
    Then the help offers "VERSION+2 (def5678) is available."
    And the help has no Check for a new version button
    When I press Reload page in the help
    Then the start screen says "OpenSpec Explorer VERSION+2 (def5678), not a release"

  Scenario: The help dialog says so while the notice is shown too
    Given this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    Then the help offers no new version
    When the server now has the build "def5678", 2 commits after the tag "vVERSION"
    And 30 minutes pass
    Then the help offers "VERSION+2 (def5678) is available."

  Scenario: A version newer than the one put off brings the notice back and the button goes
    Given this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    And the server now has the build "def5678", 2 commits after the tag "vVERSION"
    And 30 minutes pass
    And I click the link or button "Later"
    And the server now has the build "0a1b2c3", 3 commits after the tag "vVERSION"
    And 30 minutes pass
    Then the page offers the new version "VERSION+3 (0a1b2c3)"
    And there is no New version button
    And the help offers "VERSION+3 (0a1b2c3) is available."

  Scenario: The help dialog checks at once when asked: the newest version
    Given this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    And I open the help
    And I press Check for a new version
    Then the help check says "This is the newest version."
    And the page offers no new version

  Scenario: The help dialog checks at once when asked: a new version, without waiting half an hour
    Given this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    And the server now has the build "def5678", 2 commits after the tag "vVERSION"
    And I open the help
    And I press Check for a new version
    Then the help offers "VERSION+2 (def5678) is available."
    And the help has no Check for a new version button
    And the page offers the new version "VERSION+2 (def5678)"

  Scenario: The help dialog's check says when the server does not answer
    Given this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    And the server stops answering for its build
    And I open the help
    And I press Check for a new version
    Then the help check says "Could not check: the server did not answer."
    And the page offers no new version

  Scenario: A copy run from local files has no check and no New version button
    When I open the viewer without picking a folder
    And I open the help
    Then the help has no Check for a new version button
    And the help offers no new version
    And there is no New version button

  Scenario Outline: After Later, the New version button fits the top bar of a <width> pixel window
    Given a browser window <width> pixels wide
    And this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    And the server now has the build "def5678", 2 commits after the tag "vVERSION"
    And 30 minutes pass
    And I click the link or button "Later"
    Then there is a New version button inside the top bar, <label>
    And the page does not scroll sideways
    When I open the help with the ? key
    Then the help offers "VERSION+2 (def5678) is available."
    And the help's Reload page button is inside the dialog

    Examples:
      | width | label                    |
      | 390   | with its icon only       |
      | 640   | with its icon only       |
      | 641   | with its label           |
      | 900   | with its label           |
      | 1280  | with its label           |
