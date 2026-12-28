Feature: Back and Forward return to where the page was
  As someone following links from one view to another
  I want Back to return me to the place I left on the page before
  So that following a link never costs me my place

  Background:
    Given the example folder
    And a browser window 1280 pixels wide and 480 pixels tall
    And I have opened the viewer

  Scenario: NV-01 Back from a spec returns to the place on the Overview
    When I go to "/"
    And I scroll the page halfway down
    And I click "links" on the page
    Then the page heading is "links"
    And the page is at the top
    When I press Back
    Then I see "Capabilities"
    And the page is back where I left it

  Scenario: NV-01 Forward returns to the place on the next page too
    When I go to "/"
    And I scroll the page halfway down
    And I click "links" on the page
    And I scroll the page to the bottom, noting where
    And I press Back
    Then the page is back where I left it
    When I press Forward
    Then the page heading is "links"
    And the page is back where I left the next page

  Scenario: NV-01 Back from a requirement returns to the place in All requirements; the requirement itself still opens at it
    When I go to "/reqs"
    And I scroll the page halfway down
    And I click a requirement in the middle of the window
    Then the requirement I clicked is at the top of the page
    When I press Back
    Then the page is back where I left it

  Scenario: NV-01 The same link again opens the page from the top
    When I go to "/"
    And I click "links" on the page
    And I scroll the page halfway down
    And I click the menu item "links"
    Then the page is at the top

  Scenario: NV-01 A page drawn again in place stays where it is
    When I go to "/"
    And I scroll the page halfway down
    And I reload the folder
    Then I see "Capabilities"
    And the page is back where I left it

  Scenario: NV-01 The place on the page stays after a reload of the page
    When I go to "/"
    And I scroll the page halfway down
    And I reload the page and pick the folder again
    Then I see "Capabilities"
    And the page is back where I left it

  Scenario: NV-01 A page opened from its address, not from the history, opens at the top
    When I go to "/"
    And I scroll the page halfway down
    And I go to "/reqs"
    And I go to "/"
    Then the page is at the top

  Scenario: NV-01 Several steps back, each page returns to its own place
    When I go to "/"
    And I scroll the page halfway down
    And I click "links" on the page
    And I scroll the page to the bottom, noting where
    And I click the menu item "pipeline"
    And I press Back
    Then the page heading is "links"
    And the page is back where I left the next page
    When I press Back
    Then I see "Capabilities"
    And the page is back where I left it

  Scenario: NV-01 Back from a page opened from the menu
    When I go to "/"
    And I scroll the page halfway down
    And I click the menu item "timeline"
    Then the page is at the top
    When I press Back
    Then I see "Capabilities"
    And the page is back where I left it

  Scenario: NV-01 Back from a page opened with the keyboard
    When I go to "/"
    And I scroll the page halfway down
    And I press "g"
    And I press "t"
    Then the address is "/timeline"
    When I press Back
    Then the page is back where I left it

  Scenario: NV-01 Back from a page opened from the search box
    When I go to "/"
    And I scroll the page halfway down
    And I jump to "links" from the search box
    Then the page heading is "links"
    When I press Back
    Then the page is back where I left it

  Scenario: NV-01 A link followed right after scrolling, before the place was kept, still comes back to it
    When I go to "/"
    And I scroll the page halfway down and at once click "links" on the page
    Then the page heading is "links"
    When I press Back
    Then the page is back where I left it

  Scenario: NV-01 After going back and scrolling again, the new place is the one kept
    When I go to "/"
    And I scroll the page halfway down
    And I click "links" on the page
    And I press Back
    And I scroll the page to the bottom, noting where
    And I press Forward
    And I press Back
    Then the page is back where I left the next page

  Scenario: NV-01 A new link after going back: Back still returns to the first page's place
    When I go to "/"
    And I scroll the page halfway down
    And I click "links" on the page
    And I press Back
    And I click the menu item "timeline"
    And I press Back
    Then I see "Capabilities"
    And the page is back where I left it

  Scenario: NV-01 A page opened at a requirement and scrolled to the top comes back at the top, not at the requirement
    When I go to "/reqs"
    And I scroll the page halfway down
    And I click a requirement in the middle of the window
    Then the requirement I clicked is at the top of the page
    When I scroll the page to the top
    And I click the menu item "timeline"
    And I press Back
    Then the address names the requirement I clicked
    And the page is at the top

  Scenario: NV-01 A page opened at a requirement and left there comes back at the requirement
    When I go to "/reqs"
    And I scroll the page halfway down
    And I click a requirement in the middle of the window
    Then the requirement I clicked is at the top of the page
    When I click the menu item "timeline"
    And I press Back
    Then the requirement I clicked is at the top of the page

  Scenario: NV-01 The Dashboard, drawn again once its ADR folder is read, keeps its place
    When I go to "/dashboard"
    And I scroll the page halfway down
    And I wait a moment
    Then the page is back where I left it
    When I click the menu item "timeline"
    And I press Back
    And I wait a moment
    Then the page is back where I left it

  Scenario: NV-01 On a phone, Back returns to the place too
    Given the window is 390 by 640 pixels
    When I go to "/"
    And I scroll the page halfway down
    And I click "links" on the page
    Then the page heading is "links"
    When I press Back
    Then the page is back where I left it

  Scenario: NV-01 Saving an edited requirement shows it at the top, as before; Back from the next page returns to it
    When I go to "/f/specs%2Flinks%2Fspec.md"
    And I scroll the page halfway down
    And I edit the requirement in the middle of the window, add to its title and save it
    Then the requirement I saved is at the top of the page
    When I scroll the page halfway down
    And I click the menu item "timeline"
    And I press Back
    Then the page is back where I left it
