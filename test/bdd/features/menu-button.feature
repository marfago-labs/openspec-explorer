Feature: The menu button looks like the menu's own control
  As someone opening the viewer
  I want the menu button to be a plain icon that sits over the menu's icons
  So that it reads as the control of the menu it opens, and not as a second logo beside the app's

  Background:
    Given I have opened the viewer

  Scenario: The menu button is a plain icon: no border and no fill until pointed at
    Then the menu button has no border and no fill
    When I point at the menu button
    Then the menu button has a fill and still no border
    When I move the mouse away from the menu button
    Then the menu button has no border and no fill

  Scenario: The menu button shows a ring when it has the keyboard focus
    When I press Tab until the menu button has the focus
    Then the menu button shows a focus ring

  Scenario: The menu button's icon is as large as the rail's icons
    Then the menu button's icon is 18 pixels wide

  Scenario: The menu button is not a second logo: it looks unlike the app's icon beside it
    Then the menu button has no fill while the app's icon has one

  Scenario Outline: In a <width> pixel window with the menu at full width, the button sits over the menu's icons
    Given the window is <width> pixels wide
    Then the menu on the left is at full width
    And the menu button is centred over the menu's icons
    And the menu button is 36 pixels wide

    Examples:
      | width |
      | 901   |
      | 1024  |
      | 1280  |
      | 1920  |

  Scenario Outline: In a <width> pixel window with the menu collapsed, the button sits over the rail's icons
    Given the window is <width> pixels wide
    When I click the menu button
    Then the menu on the left is a rail of icons
    And the menu button is centred over the menu's icons
    And the menu button is 36 pixels wide

    Examples:
      | width |
      | 901   |
      | 1024  |
      | 1280  |
      | 1920  |

  Scenario Outline: In a <width> pixel window the button sits over the icons of the menu it slides in, and looks pressed while it is in
    Given the window is <width> pixels wide
    Then the menu button has no border and no fill
    When I click the menu button
    Then the menu on the left slides in at full width
    And the menu button is centred over the menu's icons
    And the menu button is 36 pixels wide
    And the menu button has a fill and still no border
    When I click the scrim
    And I move the mouse away from the menu button
    Then the menu button has no border and no fill

    Examples:
      | width |
      | 390   |
      | 641   |
      | 640   |
      | 768   |
      | 900   |

  Scenario Outline: In the <theme> theme the button's icon is plain to see on the top bar
    Given the theme is <theme>
    Then the menu button's icon has a contrast of at least 4.5 against the top bar

    Examples:
      | theme |
      | light |
      | dark  |
