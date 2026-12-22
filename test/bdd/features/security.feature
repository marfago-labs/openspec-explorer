Feature: Content security policy
  The page runs only its own script files. An inline script, or a script from another site, is refused by the browser,
  and nothing the viewer itself does trips the policy.

  Scenario: Every page works under the policy
    Given the browser records content security policy violations
    And a workspace folder named "work"
    And a repository "shortlinks" with tests, code and docs that mention IDs
    When I open the viewer and pick the folder
    And I visit every page
    And I go to "/dashboard"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    And I open the mentions of "LNK-01"
    And I open the settings
    Then the browser reported no content security policy violation

  Scenario: An inline script and a script from another site are refused
    Given the browser records content security policy violations
    When I open the viewer without picking a folder
    And a script tries to run inline and from another site
    Then neither script ran
    And the browser reported 2 content security policy violations
