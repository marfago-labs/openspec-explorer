Feature: Feedback while a folder is read
  As someone with a slow disk
  I want to see that the viewer is working
  So that I do not think the page froze

  Scenario: A spinner shows while the folder is read and goes away after
    Given a workspace folder named "work"
    And a plain folder "spec" with the example specs and no git
    And I have opened the viewer
    When I reload the folder while the disk is slow
    Then a busy message "Reading" is visible
    And the busy message goes away once the folder is read

  Scenario: With several sources the message counts them and then names the git step
    Given a workspace folder named "work"
    And a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-shell" of "app" on branch "spec/shell" with the example specs
    And a worktree folder "app-infra" of "app" on branch "spec/infra" with the example specs
    And I have opened the viewer
    When I reload the folder and record the busy messages
    Then the busy messages included "(1 of 3)"
    And the busy messages included "(3 of 3)"
    And the busy messages included "Reading git info"
    And the busy message goes away once the folder is read

  Scenario: A failed read clears the spinner and shows the error
    Given a workspace folder named "work"
    And a plain folder "spec" with the example specs and no git
    And I have opened the viewer
    When the disk fails to read and I reload the folder
    Then the busy message is hidden
    And the status says "Error"
