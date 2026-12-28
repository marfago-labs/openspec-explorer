Feature: SC-24 One Scan code, in the top bar
  Scanning the code is about the whole folder, like Reload, so its button sits in the top bar, the same on every page.
  It says what the last scan was. When there is nothing to scan it stays in its place, switched off, and says why.

  Background:
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And the folder "app" has the file "tests/test_links.py" saying "def test_create():\n    \"\"\"LNK-01: a short link is created\"\"\"\n"

  Scenario: There is no Scan code before a folder is open
    When I open the viewer without picking a folder
    Then the top bar has no Scan code

  Scenario Outline: Every page has the same Scan code in the top bar, and none of its own
    Given I have opened the viewer
    When I go to "<page>"
    Then the Scan code button says "Scan code"
    And its tooltip says "Find which tests, code and docs in work/app mention each requirement ID. Reads only; nothing is written or sent."
    And the page has no Scan code of its own

    Examples:
      | page                                        |
      | /                                           |
      | /dashboard                                  |
      | /reqs                                       |
      | /f/specs%2Flinks%2Fspec.md                  |
      | /c/expiring-links                           |
      | /matrix                                     |

  Scenario: Scanning from a spec page draws the dots there, and the button then says what the scan was
    Given I have opened the viewer
    When I go to "/f/specs%2Flinks%2Fspec.md"
    And I scan the code
    Then the side list item "LNK-01" has a green dot
    And the page heading is "links"
    And the Scan code button says "Scan again"
    And its tooltip starts with "Scanned just now · "
    And its tooltip says "files in work/app"
    And the button shows no out-of-date dot

  Scenario: The scan bars keep the facts and point at the button
    Given I have opened the viewer
    When I go to "/reqs"
    Then the scan bar says "Press Scan code at the top to find which tests"
    When I scan the code
    Then the scan bar says "Scanned just now"

  Scenario: While it scans, the button says so and cannot be pressed again
    Given I have opened the viewer
    When I start a slow scan
    Then the Scan code button reads "Scanning…" and is off
    When the scan ends
    Then the Scan code button says "Scan again"

  Scenario: With the openspec folder itself picked, the button is off and says why, also when pressed
    Given the example folder only, picked as the openspec folder itself
    And I have opened the viewer
    Then the Scan code button is off
    And its tooltip says "To scan the code, open the repository folder, or the folder above it, instead of the openspec folder."
    When I press the switched-off Scan code
    Then the status reads "To scan the code, open the repository folder, or the folder above it, instead of the openspec folder."
    And nothing was scanned

  Scenario: With no ID to look for, the button is off and says why
    Given I have opened the viewer
    When I open the settings
    And I clear the requirement ID patterns
    And I save the settings
    Then the Scan code button is off
    And its tooltip says "No requirement here has an ID, so there is nothing to look for in the code."

  Scenario: After the scan settings change, a dot on the button says to scan again
    Given I have opened the viewer
    When I scan the code
    And I open the settings
    And I open the settings tab "Code"
    And I fill "Also count as tests" with "e2e/"
    And I save the settings
    Then the button shows the out-of-date dot
    And its tooltip says "The scan settings changed after this scan: scan again to count by them."
    When I scan the code again
    Then the button shows no out-of-date dot

  Scenario: The keyboard reaches it and Enter scans
    Given I have opened the viewer
    When I put the focus on Scan code and press Enter
    Then the Scan code button says "Scan again"

  Scenario Outline: It fits the top bar at every width, as an icon on a narrow screen
    Given a browser window <width> pixels wide
    And I have opened the viewer
    Then the Scan code button <shows> its label
    And the Scan code button sits inside the top bar
    And the top bar fits on one line
    And the page does not scroll sideways
    When I scan the code
    Then the Scan code button says "Scan again"

    Examples:
      | width | shows        |
      | 360   | does not show |
      | 390   | does not show |
      | 640   | does not show |
      | 900   | does not show |
      | 1024  | does not show |
      | 1100  | does not show |
      | 1101  | shows        |
      | 1280  | shows        |

  # Between 641 and 900 pixels the top bar is made to wrap onto a second line when it is full (style.css), as before
  Scenario Outline: A full top bar, with two sources and a long focus, still fits on one line on a wide screen
    Given a worktree folder "app-feature" of "app" on branch "move-every-short-link-to-the-new-service" with the example specs
    And a browser window <width> pixels wide
    And I have opened the viewer
    Then the Scan code button sits inside the top bar
    And the top bar fits on one line

    Examples:
      | width |
      | 1024  |
      | 1101  |
      | 1280  |
      | 1600  |

  # Fonts differ by system: Linux draws the same words wider than Windows. The words are drawn wider here on purpose
  Scenario Outline: With one source, the top bar is one row and still fits when its words are drawn wider, as on other systems
    Given a browser window <width> pixels wide
    And I have opened the viewer
    When I scan the code
    And I go to "/dashboard"
    And the top bar's words are drawn wider, as some systems draw them
    Then nothing in the top bar spills out of it
    And the page does not scroll sideways

    # Below 900 pixels the top bar may wrap onto a second row when it is full (style.css): it is not checked here
    Examples:
      | width |
      | 900   |
      | 901   |
      | 1024  |
      | 1100  |
      | 1101  |
      | 1280  |
      | 1440  |
      | 1441  |
      | 1600  |
