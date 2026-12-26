Feature: The change you focus on has a star wherever a change is named
  As someone working on one change among several
  I want my focus marked on every page that lists changes
  So that I spot it at once without reading every name

  Background:
    Given I have opened the viewer
    When I go to "/focus"
    And I focus on "add-analytics"

  Scenario Outline: Every view that names changes stars the focus, and only the focus
    When I go to "<route>"
    Then the <view> marks "add-analytics" with the focus star
    And the <view> does not mark "expiring-links"

    Examples:
      | route      | view             |
      | /          | overview cards   |
      | /          | menu             |
      | /pipeline  | pipeline cards   |
      | /timeline  | timeline rows    |
      | /timeline  | timeline events  |
      | /matrix    | matrix columns   |
      | /dashboard | dashboard chart  |

  Scenario: The star says what it means when pointed at, and to a screen reader
    When I go to "/pipeline"
    Then the focus star reads "Your focus"

  Scenario: The Compare pickers put the star before the focus
    When I go to "/compare"
    Then the Compare picker lists "★ add-analytics"
    And the Compare picker lists "expiring-links" without a star

  Scenario: A delta spec of the focus says so beside the change's name
    When I go to "/f/changes%2Fadd-analytics%2Fspecs%2Flinks%2Fspec.md"
    Then the line "Delta spec of change" has the focus star

  Scenario: On a main spec, a card's "modified by" badge stars the focus
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the badge for "add-analytics" has the focus star
    And the badge for "expiring-links" has no focus star

  Scenario: The change page of the focus keeps its own "★ Focused" button
    When I go to "/c/add-analytics"
    Then I see "★ Focused"

  Scenario: Clearing the focus takes the stars away
    When I go to "/focus"
    And I click the link or button "Clear focus"
    And I go to "/pipeline"
    Then no focus star is shown
    When I go to "/dashboard"
    Then no focus star is shown

  Scenario: Picking another focus moves the star
    When I go to "/c/expiring-links"
    And I click the link or button "☆ Focus on this"
    And I go to "/pipeline"
    Then the pipeline cards marks "expiring-links" with the focus star
    And the pipeline cards does not mark "add-analytics"

  Scenario: In the rail the star hides with the names, and the full menu shows it again
    When I press the key "["
    Then no focus star is shown in the menu
    When I press the key "["
    Then the menu marks "add-analytics" with the focus star

  # ---- responsive
  Scenario Outline: The star stays beside the focus's name on phones and tablets
    Given the window is <width> pixels wide
    When I go to "<route>"
    Then the <view> marks "add-analytics" with the focus star
    And the focus star sits on the same line as the end of the name
    And the page does not scroll sideways

    Examples:
      | width | route      | view            |
      | 390   | /          | overview cards  |
      | 390   | /pipeline  | pipeline cards  |
      | 390   | /dashboard | dashboard chart |
      | 768   | /timeline  | timeline rows   |
      | 768   | /matrix    | matrix columns  |

  Scenario: On a phone the slide-in menu shows the star
    Given the window is 390 pixels wide
    When I click the menu button
    Then the menu marks "add-analytics" with the focus star

  Scenario: On a phone the Compare pickers still put the star first
    Given the window is 390 pixels wide
    When I go to "/compare"
    Then the Compare picker lists "★ add-analytics"
