Feature: Opening an OpenSpec folder
  As someone who keeps specs in an OpenSpec folder
  I want a summary as soon as I open it
  So that I can see where things stand without reading every file

  Scenario: Before a folder is picked the viewer asks for one
    When I open the viewer without picking a folder
    Then I see the hint "Open openspec folder"

  Scenario: Before a folder is picked the viewer says the files stay on this computer
    Given a browser window 320 pixels wide
    When I open the viewer without picking a folder
    Then I see "Your files stay on this computer"
    And I see "sends nothing anywhere"

  Scenario: The note gives way to the folder once it is open
    Given the example folder
    When I open the viewer and pick the folder
    Then I see "2 capabilities"
    And I do not see "Your files stay on this computer"

  Scenario: The overview summarises the folder
    Given the example folder
    When I open the viewer and pick the folder
    Then I see "2 capabilities"
    And I see "9 requirements"
    And I see "2 active changes"
    And the menu lists "accounts"
    And the menu lists "links"
    And the menu lists "add-analytics"

  Scenario: Every page of the viewer opens without errors
    Given I have opened the viewer
    When I go to "/dashboard"
    Then the page heading is "Dashboard"
    When I go to "/pipeline"
    Then the page heading is "Pipeline"
    When I go to "/timeline"
    Then the page heading is "Timeline"
    When I go to "/matrix"
    Then the page heading is "Matrix"
    When I go to "/reqs"
    Then the page heading is "Requirements"
