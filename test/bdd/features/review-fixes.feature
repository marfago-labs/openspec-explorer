Feature: Edits are safe, and a folder cannot run script in the page
  As someone who edits specs in a folder that other people also change
  I want a save to refuse when the file moved on, and the page to treat folder text as text
  So that nobody's work is overwritten and an untrusted branch is safe to open

  Background:
    Given the example folder

  # ---------- a stale page never saves ----------
  Scenario: The raw editor refuses twice when the file changed on disk, and keeps the typed text
    Given I have opened the viewer
    And I am on "/f/specs%2Flinks%2Fspec.md"
    When I open the raw editor
    And I append "\nMY EDIT" to the raw editor
    And the file "specs/links/spec.md" is changed on disk: "SHALL answer with a redirect" becomes "SHALL answer with someone else's change"
    And I save the raw editor
    Then the status line says "changed on disk"
    And the raw editor still holds "MY EDIT"
    When I save the raw editor
    Then the status line says "changed on disk"
    And nothing was written
    And the file "specs/links/spec.md" still reads "someone else's change" on disk

  Scenario: The requirement form refuses twice when the file changed on disk
    Given I have opened the viewer
    And I am on "/f/specs%2Flinks%2Fspec.md"
    When I edit the requirement "A short link redirects"
    And I change the requirement title to "LNK-03 My new title"
    And the file "specs/links/spec.md" is changed on disk: "SHALL answer with a redirect" becomes "SHALL answer with someone else's change"
    And I save the requirement
    Then I see "changed on disk"
    And the requirement form is still open
    When I save the requirement
    Then nothing was written
    And the file "specs/links/spec.md" does not contain "My new title"

  Scenario: Ticking a task after the list changed on disk redraws the list instead of ticking a wrong line
    Given I have opened the viewer
    And I am on "/c/add-analytics?tab=tasks"
    When the file "changes/add-analytics/tasks.md" is changed on disk: "- [ ] 2.1 Owner-only read endpoint" becomes "- [ ] 0.0 A brand new task\n- [ ] 2.1 Owner-only read endpoint"
    And I tick the task "2.1 Owner-only read endpoint"
    Then nothing was written
    And the status line says "changed on disk"
    And I see "0.0 A brand new task"
    When I tick the task "2.1 Owner-only read endpoint"
    Then only the file "changes/add-analytics/tasks.md" was written
    And the file "changes/add-analytics/tasks.md" contains "- [x] 2.1 Owner-only read endpoint"
    And the file "changes/add-analytics/tasks.md" contains "- [ ] 0.0 A brand new task"

  Scenario: Saving twice in a row works, because the page knows its own save
    Given I have opened the viewer
    And I am on "/f/specs%2Flinks%2Fspec.md"
    When I edit the requirement "A short link redirects"
    And I change the requirement title to "LNK-03 First title"
    And I save the requirement
    And I edit the requirement "First title"
    And I change the requirement title to "LNK-03 Second title"
    And I save the requirement
    Then the requirement "Second title" is listed

  # ---------- unsaved text ----------
  Scenario: Reload asks before dropping unsaved text, and keeps it on No
    Given I have opened the viewer
    And I am on "/f/specs%2Flinks%2Fspec.md"
    When I edit the requirement "A short link redirects"
    And I change the requirement title to "LNK-03 Half typed"
    And I press Reload and answer the question with "no"
    Then the viewer asked whether to discard unsaved text
    And the requirement form is still open

  Scenario: Reload goes ahead on Yes
    Given I have opened the viewer
    And I am on "/f/specs%2Flinks%2Fspec.md"
    When I edit the requirement "A short link redirects"
    And I change the requirement title to "LNK-03 Half typed"
    And I press Reload and answer the question with "yes"
    Then the viewer asked whether to discard unsaved text
    And no requirement form is open

  Scenario: Reload asks nothing when there is no unsaved text
    Given I have opened the viewer
    And I am on "/f/specs%2Flinks%2Fspec.md"
    When I edit the requirement "A short link redirects"
    And I press Reload and answer the question with "yes"
    Then the viewer asked nothing

  # ---------- untrusted folder text ----------
  Scenario: A hostile created: value does not run script on the timeline, compare or overview
    Given the file "changes/add-analytics/.openspec.yaml" reads:
      """
      schema: spec-driven
      created: <img/src="x"/onerror=window.__pwned=1>
      """
    And I have opened the viewer
    When I go to "/timeline"
    And I go to "/compare"
    And I go to "/"
    Then no script from the folder ran

  # ---------- adding a requirement ----------
  Scenario: A requirement added to a delta goes under ADDED, not under the last section
    Given I have opened the viewer
    And I am on "/f/changes%2Fexpiring-links%2Fspecs%2Flinks%2Fspec.md"
    When I add a requirement titled "LNK-09 A new thing" saying "The system SHALL do the new thing."
    And I save the requirement
    Then in the file "changes/expiring-links/specs/links/spec.md" the requirement "LNK-09 A new thing" is under "ADDED"
    And in the file "changes/expiring-links/specs/links/spec.md" the requirement "LNK-03 A short link redirects" is under "MODIFIED"
    And the requirement "A new thing" is the one highlighted

  Scenario: A new requirement with the same title as an existing one is the one highlighted
    Given I have opened the viewer
    And I am on "/f/changes%2Fexpiring-links%2Fspecs%2Flinks%2Fspec.md"
    When I add a requirement titled "LNK-06 A link can have an expiry time" saying "The system SHALL be the brand new one."
    And I save the requirement
    Then the highlighted requirement says "the brand new one"

  # ---------- planned means no delta file ----------
  Scenario: A spec the proposal names but the change has not drafted is Planned, so the change is not ready
    Given the file "changes/expiring-links/proposal.md" reads:
      """
      ## Why
      Links should expire.

      ## Capabilities

      ### Modified Capabilities

      - `links`: expiry
      - `accounts`: nothing written yet
      """
    And every task of "expiring-links" is done
    And I have opened the viewer
    When I go to "/c/expiring-links?tab=overview"
    Then the spec "accounts" of the change is labelled "Planned"
    And the check "Every spec named in the proposal is written" is open
    And the current stage is "Implementing"

  # ---------- a code block does not cut a requirement short ----------
  Scenario: A shell comment inside a code block stays inside its requirement
    Given the file "specs/links/spec.md" reads:
      """
      # links Specification

      ## Purpose
      Links.

      ## Requirements

      ### Requirement: LNK-01 Install the tool
      Run these commands:

      ```sh
      # install
      make install
      ```

      #### Scenario: It installs
      - **WHEN** the commands run
      - **THEN** the tool is installed
      """
    And I have opened the viewer
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then I see "make install"
    And I see "It installs"

  # ---------- compare looks at scenario text ----------
  Scenario: Two requirements with the same text but different scenarios are not called identical
    Given the file "changes/add-analytics/specs/links/spec.md" reads:
      """
      ## MODIFIED Requirements

      ### Requirement: LNK-03 A short link redirects
      Same sentence.

      #### Scenario: Known code
      - **WHEN** the code is opened
      - **THEN** it redirects
      """
    And the file "changes/expiring-links/specs/links/spec.md" reads:
      """
      ## MODIFIED Requirements

      ### Requirement: LNK-03 A short link redirects
      Same sentence.

      #### Scenario: Known code
      - **WHEN** the code is opened
      - **THEN** it answers with a different page
      """
    And I have opened the viewer
    When I go to "/compare?a=add-analytics&b=expiring-links"
    Then the comparison says "differs" for the requirement "A short link redirects"

  # ---------- focus wording ----------
  Scenario: Focus does not call a change ready when the proposal still lists unwritten items
    Given every task of "add-analytics" is done
    And I have opened the viewer
    When I go to "/focus"
    And I focus on "add-analytics"
    Then I see "the proposal still lists items that are not written yet"
    And I do not see "This change is ready to archive"

  # ---------- empty task lines ----------
  Scenario: An empty task line does not shift which box gets ticked
    Given the file "changes/add-analytics/tasks.md" reads:
      """
      # Tasks

      ## 1. Counting

      - [ ] 1.1 First
      - [ ]
      - [ ] 1.3 Third
      """
    And I have opened the viewer
    When I go to "/c/add-analytics?tab=tasks"
    And I tick the task "1.3 Third"
    Then the file "changes/add-analytics/tasks.md" contains "- [x] 1.3 Third"
    And the file "changes/add-analytics/tasks.md" has the line "- [ ]" exactly
    And the file "changes/add-analytics/tasks.md" has the line "- [ ] 1.1 First" exactly

  # ---------- the form keeps indentation ----------
  Scenario: Saving from the form keeps the indentation inside a scenario
    Given I have opened the viewer
    And I am on "/f/specs%2Flinks%2Fspec.md"
    When I edit the requirement "A short link redirects"
    And I type "- **WHEN** it runs\n  - indented detail\n- **THEN** it ends" as the steps of the first scenario
    And I save the requirement
    Then the file "specs/links/spec.md" has the line "  - indented detail" exactly
