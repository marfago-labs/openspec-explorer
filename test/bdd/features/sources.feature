Feature: Several sources, one per branch
  As someone who keeps each branch in its own git worktree
  I want to open them all at once and switch between them
  So that I can see every branch's specs without moving files around

  Background:
    Given a workspace folder named "work"

  Scenario: Worktrees under one folder become sources labelled by branch
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-shell" of "app" on branch "spec/shell" with the example specs
    And a worktree folder "app-infra" of "app" on branch "spec/infra" with the example specs
    When I open the viewer and pick the folder
    Then the source switcher lists "main (base), spec/infra, spec/shell"
    And the active source is "main"

  Scenario: Labels come from git, never from the folder name
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-shell" of "app" on branch "spec/infra" with the example specs
    When I open the viewer and pick the folder
    Then the source switcher lists "main (base), spec/infra"

  Scenario: The base is the branch the remote calls its default
    Given a repository folder "app" on branch "release" with the example specs
    And the remote's default branch is "release" in "app"
    And a worktree folder "app-b" of "app" on branch "main" with the example specs
    When I open the viewer and pick the folder
    Then the active source is "release"
    And the source switcher lists "main, release (base)"

  Scenario: Switching shows what that source has
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-shell" of "app" on branch "spec/shell" with the example specs
    And the folder "app-shell" also has the change "only-here"
    When I open the viewer and pick the folder
    Then the menu does not list "only-here"
    When I switch to the source "spec/shell"
    Then the menu lists "only-here"
    And I see "3 active changes"

  Scenario: A detached checkout is labelled with its commit
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-old" of "app" on a detached commit with the example specs
    When I open the viewer and pick the folder
    Then the source switcher lists "detached 0123456, main (base)"

  Scenario: A worktree git cannot be followed falls back to its folder name
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-lost" pointing outside the workspace on branch "spec/lost" with the example specs
    When I open the viewer and pick the folder
    Then the source switcher lists "app-lost, main (base)"

  Scenario: Without git the folders are sources named after themselves
    Given a plain folder "drafts" with the example specs and no git
    And a plain folder "published" with the example specs and no git
    When I open the viewer and pick the folder
    Then the source switcher lists "drafts (base), published"
    And I see "2 active changes"

  Scenario: Without git a folder called main is the base
    Given a plain folder "other" with the example specs and no git
    And a plain folder "main" with the example specs and no git
    When I open the viewer and pick the folder
    Then the source switcher lists "main (base), other"

  Scenario: Labels and the base can be changed in Settings
    Given a plain folder "one" with the example specs and no git
    And a plain folder "two" with the example specs and no git
    When I open the viewer and pick the folder
    And I open the settings
    Then the settings list the source "two" as "no git info"
    When I rename the source "two" to "second draft"
    And I make the source "second draft" the base
    And I save the settings
    Then the source switcher lists "one, second draft (base)"

  Scenario: Editing writes to the source that is selected
    Given a plain folder "one" with the example specs and no git
    And a plain folder "two" with the example specs and no git
    When I open the viewer and pick the folder
    And I switch to the source "two"
    And I go to "/f/specs%2Flinks%2Fspec.md"
    And I edit the requirement "A short link redirects"
    Then the editing form says it edits the working copy of "two"
    When I change the requirement title to "LNK-01 A short link opens its target"
    And I save the requirement
    Then a file in "two" was written

  Scenario: A single openspec folder shows no switcher
    Given a plain folder "solo" with the example specs and no git
    When I open the viewer and pick the folder
    Then the source switcher is not shown

  Scenario: A source can be hidden, and shown again
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-shell" of "app" on branch "spec/shell" with the example specs
    And a plain folder "samples" with the example specs and no git
    When I open the viewer and pick the folder
    Then the source switcher lists "main (base), samples, spec/shell"
    When I open the settings
    And I hide the source "samples"
    And I save the settings
    Then the source switcher lists "main (base), spec/shell"
    When I open the settings
    Then the settings still list the source "samples"
    When I show the source "samples" again
    And I save the settings
    Then the source switcher lists "main (base), samples, spec/shell"

  Scenario: Hidden sources stay hidden after a reload
    Given a plain folder "one" with the example specs and no git
    And a plain folder "two" with the example specs and no git
    And a plain folder "three" with the example specs and no git
    When I open the viewer and pick the folder
    And I open the settings
    And I hide the source "two"
    And I save the settings
    And I reload the page and pick the folder again
    Then the source switcher lists "one (base), three"

  Scenario: Hiding the source on screen moves to the base
    Given a plain folder "one" with the example specs and no git
    And a plain folder "two" with the example specs and no git
    And a plain folder "three" with the example specs and no git
    When I open the viewer and pick the folder
    And I switch to the source "three"
    And I open the settings
    And I hide the source "three"
    And I save the settings
    Then the active source is "one"

  Scenario: At least one source must stay visible
    Given a plain folder "one" with the example specs and no git
    And a plain folder "two" with the example specs and no git
    When I open the viewer and pick the folder
    And I open the settings
    And I hide the source "one"
    And I hide the source "two"
    And I save the settings
    Then the settings dialog is open
    And the settings dialog says "at least one source"

  Scenario: Hiding down to one source removes the switcher
    Given a plain folder "one" with the example specs and no git
    And a plain folder "two" with the example specs and no git
    When I open the viewer and pick the folder
    And I open the settings
    And I hide the source "two"
    And I save the settings
    Then the source switcher is not shown

  Scenario: Hiding the base source hands the base to another visible source
    Given a plain folder "one" with the example specs and no git
    And a plain folder "two" with the example specs and no git
    And a plain folder "three" with the example specs and no git
    When I open the viewer and pick the folder
    Then the source "one" is the base
    When I open the settings
    And I hide the source "one"
    And I save the settings
    Then the source switcher lists "three (base), two"
    And the active source is "three"

  Scenario: Editing after hiding the source on screen writes to the source now shown
    Given a plain folder "one" with the example specs and no git
    And a plain folder "two" with the example specs and no git
    And a plain folder "three" with the example specs and no git
    When I open the viewer and pick the folder
    And I open the settings
    And I hide the source "one"
    And I save the settings
    And I go to "/f/specs%2Flinks%2Fspec.md"
    And I edit the requirement "A short link redirects"
    Then the editing form says it edits the working copy of "three"
    When I change the requirement title to "LNK-01 A short link opens its target"
    And I save the requirement
    Then a file in "three" was written

  Scenario: A remembered hidden source that no longer exists is ignored
    Given a plain folder "one" with the example specs and no git
    And a plain folder "two" with the example specs and no git
    And the viewer remembers a hidden source "gone" that is not in this workspace
    When I open the viewer and pick the folder
    Then the source switcher lists "one (base), two"
    When I open the settings
    And I hide the source "two"
    And I save the settings
    Then the source switcher is not shown

  # ---- phase 2: branches page
  Scenario: The branches page appears only with several sources
    Given a plain folder "solo" with the example specs and no git
    When I open the viewer and pick the folder
    Then the menu does not list "Branches"

  Scenario: The branches page counts what each source has that the base lacks
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-shell" of "app" on branch "spec/shell" with the example specs
    And the folder "app-shell" also has the change "shell-work"
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then the menu lists "Branches"
    And the branches page shows the source "spec/shell" with "1" changes only there

  Scenario: The same change written differently in two sources is flagged
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And a worktree folder "app-two" of "app" on branch "spec/two" with the example specs
    And the folder "app-one" also has the change "shared-work" because "reason one"
    And the folder "app-two" also has the change "shared-work" because "reason two"
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then the branches page lists a possible overlap on "shared-work"

  Scenario: A requirement rewritten differently in two sources is flagged
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And a worktree folder "app-two" of "app" on branch "spec/two" with the example specs
    And the folder "app-one" rewrites the redirect requirement to say "A code SHALL redirect, one."
    And the folder "app-two" rewrites the redirect requirement to say "A code SHALL redirect, two."
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then the branches page lists a possible overlap on "A short link redirects"

  Scenario: Identical copies of a change are not flagged
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And a worktree folder "app-two" of "app" on branch "spec/two" with the example specs
    And the folder "app-one" also has the change "shared-work" because "same reason"
    And the folder "app-two" also has the change "shared-work" because "same reason"
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then the branches page lists no overlap

  Scenario: Opening a flagged change from the branches page switches to that source
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And a worktree folder "app-two" of "app" on branch "spec/two" with the example specs
    And the folder "app-one" also has the change "shared-work" because "reason one"
    And the folder "app-two" also has the change "shared-work" because "reason two"
    When I open the viewer and pick the folder
    And I go to "/branches"
    And I open the change "shared-work" from the source "spec/two" on the branches page
    Then the active source is "spec/two"
    And the page shows the change title "shared-work"

  Scenario: Windows against Unix line endings are not a difference
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-crlf" of "app" on branch "spec/crlf" with the example specs
    And every file in the folder "app-crlf" has Windows line endings
    When I open the viewer and pick the folder
    And I go to "/branches?a=main&b=spec%2Fcrlf"
    Then I see "The same changes in both"
    And I see "The merged specs are the same in both"

  # ---- the branches page, more
  Scenario: A source that lacks what the base has open counts as behind
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-shell" of "app" on branch "spec/shell" with the example specs
    And the folder "app" also has the change "newer-on-main"
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then the branches summary row for "spec/shell" reads "–|–|1|–"

  Scenario: A source that matches the base shows only dashes
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-shell" of "app" on branch "spec/shell" with the example specs
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then the branches summary row for "spec/shell" reads "–|–|–|–"

  Scenario: The summary link opens the base against that source
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And a worktree folder "app-two" of "app" on branch "spec/two" with the example specs
    When I open the viewer and pick the folder
    And I go to "/branches"
    And I follow "Compare with" on the branches page for the source "spec/two"
    Then the source pickers show "main" and "spec/two"

  Scenario: The two sources can be swapped
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    When I open the viewer and pick the folder
    And I go to "/branches?a=main&b=spec%2Fone"
    And I swap the sources on the branches page
    Then the source pickers show "spec/one" and "main"

  Scenario: Choosing the same source twice asks for two
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    When I open the viewer and pick the folder
    And I go to "/branches?a=main&b=spec%2Fone"
    And I choose "main" as source "B"
    Then I see "Pick two different sources"

  Scenario: A spec only one source has, and a requirement it rewrote, show in the comparison
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And the folder "app-one" also has the spec "extras"
    And the folder "app-one" rewrites the redirect requirement to say "A code SHALL redirect, one."
    When I open the viewer and pick the folder
    And I go to "/branches?a=main&b=spec%2Fone"
    Then I see "extras"
    And I see "Only in spec/one"
    And I see "A short link redirects"
    And I see "MODIFIED"

  Scenario: Hidden sources are left out of the branches page
    Given a plain folder "one" with the example specs and no git
    And a plain folder "two" with the example specs and no git
    And a plain folder "three" with the example specs and no git
    When I open the viewer and pick the folder
    And I open the settings
    And I hide the source "three"
    And I save the settings
    And I go to "/branches"
    Then the source picker "A" does not offer "three"
    And the source picker "B" does not offer "three"
    And I see "needs the base and at least two other sources"

  Scenario: With only two sources the overlap check says why it cannot run
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then I see "needs the base and at least two other sources"

  Scenario: The keyboard shortcut and the palette reach the branches page
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    When I open the viewer and pick the folder
    And I press "g" then "b"
    Then I see "Each source against the base"
    When I search the palette for "branches"
    Then the palette offers "Branches"

  Scenario: The palette does not offer branches with one source
    Given a plain folder "solo" with the example specs and no git
    When I open the viewer and pick the folder
    And I search the palette for "branches"
    Then the palette offers nothing

  Scenario Outline: The branches page does not scroll sideways at <width> pixels
    Given a browser window <width> pixels wide
    And a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And a worktree folder "app-two" of "app" on branch "spec/two" with the example specs
    And the folder "app-one" also has the change "shared-work" because "reason one"
    And the folder "app-two" also has the change "shared-work" because "reason two"
    When I open the viewer and pick the folder
    And I go to "/branches?a=main&b=spec%2Fone"
    Then the page does not scroll sideways

    Examples:
      | width |
      | 320   |
      | 390   |
      | 768   |

  # ---- specs drafted inside a change must not hide behind "same specs"
  Scenario: A change that drafts a spec shows the spec next to it, and the merged specs say they are the same
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And the folder "app-one" also has the change "new-work" that drafts the spec "extras"
    When I open the viewer and pick the folder
    And I go to "/branches?a=main&b=spec%2Fone"
    Then the changes table row for "new-work" lists the drafted spec "extras" with "1 added"
    And I see "The merged specs are the same in both"
    And I see "Specs still being drafted inside a change are listed with the change above"

  Scenario: A change that drafts no spec shows a dash
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And the folder "app-one" also has the change "plain-work"
    When I open the viewer and pick the folder
    And I go to "/branches?a=main&b=spec%2Fone"
    Then the changes table row for "plain-work" lists no drafted spec

  Scenario: A change only the first source has shows its drafted spec too
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And the folder "app" also has the change "main-work" that drafts the spec "mainspec"
    When I open the viewer and pick the folder
    And I go to "/branches?a=main&b=spec%2Fone"
    Then the changes table row for "main-work" lists the drafted spec "mainspec" with "1 added"

  Scenario: Nothing in either source says the same changes and the same merged specs
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    When I open the viewer and pick the folder
    And I go to "/branches?a=main&b=spec%2Fone"
    Then I see "The same changes in both"
    And I see "The merged specs are the same in both"

  Scenario: The summary names the column for merged specs only
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And the folder "app-one" also has the change "new-work" that drafts the spec "extras"
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then I see "Main specs differ"
    And the branches summary row for "spec/one" reads "1|–|–|–"

  Scenario Outline: The header with a source switcher does not scroll sideways at <width> pixels
    Given a browser window <width> pixels wide
    And a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    When I open the viewer and pick the folder
    Then the page does not scroll sideways

    Examples:
      | width |
      | 320   |
      | 360   |
      | 390   |

  # ---- branches git knows but no folder shows
  Scenario: Branches without a folder are listed, so a missing one is explained
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And the repository "app" also has the local branch "main"
    And the repository "app" also has the local branch "chore/no-folder"
    And the repository "app" also has the remote branch "only-remote"
    And the repository "app" has a worktree on the branch "docs/no-specs" that holds no specs
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then the branches page lists the branch "chore/no-folder" under "Local, not checked out"
    And the branches page lists the branch "only-remote" under "Remote only"
    And the branches page lists the branch "docs/no-specs" under "Checked out, no openspec folder"
    And the branches page does not list the branch "main"
    And the branches page does not list the branch "spec/one"
    And I see "git worktree add"

  Scenario: Branches that are packed in git are found too
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And the repository "app" lists the branches "main, spec/one, packed/old" in its packed refs
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then the branches page lists the branch "packed/old" under "Local, not checked out"
    And the branches page does not list the branch "spec/one"

  Scenario: A remote branch that also exists locally is not listed twice
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And the repository "app" also has the local branch "chore/both"
    And the repository "app" also has the remote branch "chore/both"
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then the branches page lists the branch "chore/both" under "Local, not checked out"
    And the branches page does not list the branch "only-remote"

  Scenario: Nothing is listed when every branch has a folder
    Given a repository folder "app" on branch "main" with the example specs
    And a worktree folder "app-one" of "app" on branch "spec/one" with the example specs
    And the repository "app" also has the local branch "main"
    And the repository "app" also has the local branch "spec/one"
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then the branches page has no list of unshown branches

  Scenario: Without git there is no list of branches
    Given a plain folder "one" with the example specs and no git
    And a plain folder "two" with the example specs and no git
    When I open the viewer and pick the folder
    And I go to "/branches"
    Then the branches page has no list of unshown branches
