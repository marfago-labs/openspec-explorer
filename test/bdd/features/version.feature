Feature: The version, and whether this copy is a release
  As someone using the hosted copy
  I want to see which version I have, and whether it is a release
  So that a copy built between releases does not pass for one

  Scenario: A copy run from local files says so
    When I open the viewer without picking a folder
    Then the start screen says "OpenSpec Explorer VERSION (local files)"
    When I open the help
    Then the help names the version "VERSION (local files)"
    And the help says "Version VERSION, run from local files. They may hold changes made after that release."
    And the help does not mark it as anything
    And the help links to "Source code" at "https://github.com/marfago-labs/openspec-explorer"
    And the help links to "README" at "https://github.com/marfago-labs/openspec-explorer#readme"
    And the help links to "Changelog" at "https://github.com/marfago-labs/openspec-explorer/blob/main/CHANGELOG.md"
    And the help links to "Report a problem" at "https://github.com/marfago-labs/openspec-explorer/issues"

  Scenario: A release build
    Given this copy was built from "abc1234", 0 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    Then the start screen says "OpenSpec Explorer VERSION"
    When I open the help
    Then the help names the version "VERSION"
    And the help says "Release VERSION, built on 2026-12-23 from commit abc1234."
    And the help does not mark it as anything
    And the help links to "Changelog" at "https://github.com/marfago-labs/openspec-explorer/blob/vVERSION/CHANGELOG.md"

  Scenario: A build between releases is marked as not a release
    Given this copy was built from "def5678", 3 commits after the tag "vVERSION", on "2026-12-23"
    When I open the viewer without picking a folder
    Then the start screen says "OpenSpec Explorer VERSION+3 (def5678), not a release"
    When I open the help
    Then the help names the version "VERSION+3 (def5678)"
    And the help marks it "not a release"
    And the help says "Not a release: 3 commits after VERSION, built on 2026-12-23 from commit def5678."
    And the help links to "Changelog" at "https://github.com/marfago-labs/openspec-explorer/blob/def5678/CHANGELOG.md"

  Scenario: A help link opens in a new tab and leaves the viewer as it was
    When I open the viewer without picking a folder
    And I open the help
    And I click the help link "Report a problem"
    Then a new tab opens at "https://github.com/marfago-labs/openspec-explorer/issues"
