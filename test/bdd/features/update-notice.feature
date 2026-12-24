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
