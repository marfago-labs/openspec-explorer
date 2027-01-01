Feature: What search engines and link previews read
  Every copy says in plain words what the viewer is for. The hosted copy also gives search engines its
  address, a preview picture and a description of the app, added at deploy by tools/add-seo.mjs.

  Scenario: The start screen says what the viewer is for
    When I open the viewer without picking a folder
    Then the start screen's heading is "Browse and edit an OpenSpec folder in your browser"
    And the start screen explains "trace each requirement to the tests and code that mention its ID"

  Scenario: The explanation makes way for the folder once it is open
    Given I have opened the viewer
    Then the start screen's explanation is gone

  Scenario: A narrow screen shows the explanation without scrolling sideways
    Given a browser window 390 pixels wide
    When I open the viewer without picking a folder
    Then the start screen's heading is "Browse and edit an OpenSpec folder in your browser"
    And the page does not scroll sideways

  Scenario: The tab gets its title back after printing
    Given I have opened the viewer
    When I go to "/f/specs%2Flinks%2Fspec.md"
    And I print the requirement "LNK-01"
    Then the tab's title names the requirement "LNK-01" while it prints
    When the print dialog closes
    Then the tab's title is "OpenSpec Explorer: browse and edit OpenSpec specs"

  Scenario: The hosted copy's app data is read by search engines and never run by the page
    Given the hosted copy is ready for search engines at "https://example.org/"
    And security policy blocks are recorded
    When I open the viewer without picking a folder
    Then the page names its address "https://example.org/"
    And the page describes itself to search engines as a free web app at "https://example.org/"
    And the page's own security policy blocked nothing
    And no script error happened

  Scenario: Cancelling the folder dialog leaves the explanation in place
    When I open the viewer without picking a folder
    And I open the folder dialog and cancel it
    Then the status says "No folder picked."
    And the start screen's heading is "Browse and edit an OpenSpec folder in your browser"

  Scenario: The explanation comes back after leaving the demo
    Given the hosted copy offers the demo
    When I open the hosted copy
    And I try the demo
    Then the start screen's explanation is gone
    When I click the link or button "Leave the demo"
    Then the start screen's heading is "Browse and edit an OpenSpec folder in your browser"
    And the start screen offers "Try the demo"

  Scenario: A browser that cannot open folders still shows the explanation
    Given the hosted copy offers the demo
    And this browser has no folder access
    When I open the hosted copy
    Then the start screen's heading is "Browse and edit an OpenSpec folder in your browser"
    And the start screen offers "Try the demo"

  Scenario Outline: The explanation is easy to read in the <theme> theme
    When I open the viewer without picking a folder
    And the theme is <theme>
    Then the start screen's heading and sentence stand out from the background by at least 4.5 to 1

    Examples:
      | theme |
      | light |
      | dark  |

  Scenario: A hostile description in the hosted copy's app data is kept as text and never run
    Given the description reads "a </script><script>window.__ran = 1</script><img src=x onerror=window.__ran=2> b"
    And the hosted copy is ready for search engines at "https://example.org/"
    And security policy blocks are recorded
    When I open the viewer without picking a folder
    Then no script from the description ran
    And the page's app data keeps the description "a </script><script>window.__ran = 1</script><img src=x onerror=window.__ran=2> b"
    And the page's own security policy blocked nothing
