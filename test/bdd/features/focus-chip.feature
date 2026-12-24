Feature: The focus in the top bar
  As someone working on one change
  I want the focus and its scope where I can always see them
  So that I know on every page whether the viewer shows everything or only my change's specs

  Background:
    Given the example folder

  Scenario: With no focus the chip says so, and opens Focus to pick one
    Given I have opened the viewer
    Then the top bar says "No focus" with no switch
    When I click the focus name in the top bar
    Then the page is still "#/focus"
    When I focus on "expiring-links"
    Then the top bar shows the focus "expiring-links" with the switch off

  Scenario: With every change archived the chip says there is nothing to focus on
    Given the example folder with no change in progress
    And I have opened the viewer
    Then the top bar says "No change in progress" with no switch

  Scenario: Clearing the focus brings back "No focus"
    Given I have opened the viewer
    When I go to "/focus"
    And I focus on "expiring-links"
    And I turn the focus switch on
    And I clear the focus
    Then the top bar says "No focus" with no switch
    And the menu lists "accounts"

  Scenario: The switch scopes the viewer to the focus, and the chip stays on every page
    Given I have opened the viewer
    When I go to "/focus"
    And I focus on "expiring-links"
    Then the top bar shows the focus "expiring-links" with the switch off
    And the menu lists "accounts"
    When I go to "/dashboard"
    And I turn the focus switch on
    Then the top bar shows the focus "expiring-links" with the switch on
    And the menu does not list "accounts"
    And the menu lists "links"
    When I go to "/reqs"
    Then the top bar shows the focus "expiring-links" with the switch on
    And the menu has no scope control
    When I turn the focus switch off
    Then the menu lists "accounts"

  Scenario: The name opens the Focus page
    Given I have opened the viewer
    When I go to "/focus"
    And I focus on "expiring-links"
    And I go to "/dashboard"
    And I click the focus name in the top bar
    Then the focus page is about "expiring-links"

  Scenario: The scope is kept when the page is reloaded
    Given I have opened the viewer
    When I go to "/focus"
    And I focus on "expiring-links"
    And I turn the focus switch on
    And I reload the page and pick the folder again
    Then the top bar shows the focus "expiring-links" with the switch on
    And the menu does not list "accounts"

  Scenario: On a phone the chip keeps its switch and the top bar stays one line
    Given a browser window 375 pixels wide
    And I have opened the viewer
    When I go to "/focus"
    And I focus on "expiring-links"
    Then the focus chip shows its switch but not the name
    And the top bar fits on one line
    And the page does not scroll sideways
    When I turn the focus switch on
    Then the menu does not list "accounts"

  Scenario: A change name with markup in it stays text in the chip and its tooltip
    Given the example folder with no change in progress
    And the folder "changes/x\"><img src=x onerror=window.__pwned=1>" has the file "tasks.md" saying "## 1. Do\n\n- [ ] 1.1 Do it\n"
    And I have opened the viewer
    Then the focus chip shows the name "x\"><img src=x onerror=window.__pwned=1>" as text
    And no script from the folder ran

  Scenario: A long change name is cut in the chip, and the top bar stays one line
    Given the example folder with no change in progress
    And the folder "changes/move-every-short-link-onto-the-new-redirect-service-and-retire-the-old-one" has the file "tasks.md" saying "## 1. Do\n\n- [ ] 1.1 Do it\n"
    And a browser window 1024 pixels wide
    And I have opened the viewer
    Then the focus chip names "move-every-short-link-onto-the-new-redirect-service-and-retire-the-old-one" in full on hover and cuts it on screen
    And the top bar fits on one line
