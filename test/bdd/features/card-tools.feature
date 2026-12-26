Feature: A requirement card's tools show when they are wanted
  As someone reading a spec with a mouse or a keyboard
  I want Copy link, Print and Edit to show on the card I point at or reach with the keyboard
  So that they do not clutter the page, and a click elsewhere on the card does not pin them

  Background:
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And the folder "app" has the file "tests/test_links.py" saying "def test_create():\n    \"\"\"LNK-01: a short link is created\"\"\"\n"
    And I have opened the viewer
    And the window is 1280 pixels wide

  Scenario: Pointing at a card shows its tools, and moving away hides them
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the tools of the card "LNK-01" are hidden
    When I point at the card "LNK-01"
    Then the tools of the card "LNK-01" are shown
    When I move the mouse away from the cards
    Then the tools of the card "LNK-01" are hidden

  Scenario: Clicking the test chip does not pin the tools
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    And I click the test chip of "LNK-01"
    And I move the mouse away from the cards
    Then the tools of the card "LNK-01" are hidden

  Scenario: Clicking a tool does not pin the tools either
    When I go to "/f/specs%2Flinks%2Fspec.md"
    And I click "Copy link" on the card "LNK-01"
    And I move the mouse away from the cards
    Then the tools of the card "LNK-01" are hidden

  Scenario: Reaching a tool with the keyboard shows the tools
    When I go to "/f/specs%2Flinks%2Fspec.md"
    And I move the mouse away from the cards
    And I press Tab until "Copy link" of the card "LNK-01" has the focus
    Then the tools of the card "LNK-01" are shown
