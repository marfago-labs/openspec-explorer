Feature: Code scan details (requirement-scan)
  As someone who relies on the code scan
  I want its progress, its limits, its errors and its matching rules to show in the browser
  So that I can trust what the scan says and what it leaves out

  Scenario: SC-09 Progress shows while the scan runs
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And the folder "app" has 150 small code files
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code slowly and record the busy messages
    Then the busy messages included "Scanning code: 100 files"

  Scenario: SC-12 No IDs in the specs leaves nothing to look for, and says so
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And I have opened the viewer
    When I open the settings
    And I clear the requirement ID patterns
    And I save the settings
    And I go to "/reqs"
    Then the scan bar says "No requirement here has an ID, so there is nothing to look for in the code."
    And there is no Scan code button

  Scenario: SC-09 A folder that cannot be listed makes the scan fail with a message
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And I have opened the viewer
    When I go to "/reqs"
    And the disk refuses to list folders
    And I press Scan code
    Then the status line says "Code scan failed"
    And the busy message is hidden
    And the scan bar offers "Scan code"

  Scenario: SC-07 A file that cannot be read is counted and the rest is still scanned
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And I have opened the viewer
    When I go to "/reqs"
    And the disk refuses to read "app/src/links.py"
    And I scan the code
    Then the scan bar says "1 file could not be read"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-01" says "Mentioned in 1 test file"

  Scenario: SC-07 A folder that cannot be opened is counted and the rest is still scanned
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And I have opened the viewer
    When I go to "/reqs"
    And the disk refuses to list the folder "app/src"
    And I scan the code
    Then the scan bar says "1 file could not be read"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-01" says "Mentioned in 1 test file"

  Scenario: SC-09 Scan again shows what the files say now
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And the file "app/src/links.py" now says "# nothing here"
    And a new file "app/tests/test_delete.py" says "# LNK-04 the owner deletes"
    And I scan the code again
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-02" says "No test, code file or doc mentions LNK-02."
    And the card of "LNK-04" says "Mentioned in 1 test file"
    And the card of "LNK-01" says "Mentioned in 1 test file"

  Scenario: SC-14 The scan makes no network request
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And I have opened the viewer
    When I go to "/reqs"
    And I watch the network
    And I scan the code
    Then no request was made during the scan

  Scenario: SC-03 SC-07 The root .gitignore, binary files and files over 1 MB add no mentions
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And the folder "app" has the file ".gitignore" saying "out/\n*.log\n"
    And the folder "app" has the file "out/gen.js" saying "// LNK-04"
    And the folder "app" has the file "debug.log" saying "LNK-04"
    And the folder "app" has a binary file "img/logo.png" that mentions "LNK-04"
    And the folder "app" has a file "src/huge.js" of 1100 KB that mentions "LNK-04"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    Then the scan opened neither "app/out/gen.js" nor "app/debug.log"
    And the scan bar says "1 file over 1 MB skipped"
    When I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-04" says "No test, code file or doc mentions LNK-04."

  Scenario: SC-06 Only whole IDs in their exact form count, and the longest known ID wins
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And the requirement "LNK-05 Codes are never reused" of "app/openspec/specs/links/spec.md" is renamed to "LNK-01-1 Codes are never reused"
    And the folder "app" has the file "src/more.py" saying "# LNK-01-1 codes\n# LNK-030 lnk-03 LNK_03 XLNK-03\n"
    And I have opened the viewer
    When I open the settings
    And I enter the requirement ID pattern "[A-Z]{2,}-\d+(?:-\d+)?"
    And I save the settings
    And I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-01-1" says "Mentioned in 1 code file"
    And the card of "LNK-01" says "Mentioned in 1 test file, 1 code file"
    And the card of "LNK-03" says "Mentioned in 1 doc"

  Scenario: SC-10 The Tests column stays empty for a requirement with no ID
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And the requirement "LNK-05 Codes are never reused" of "app/openspec/specs/links/spec.md" is renamed to "Codes are never reused"
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    Then the Tests cell of "Codes are never reused" is empty
    And the Tests column says "1" for "LNK-01" and "0" for "LNK-02"

  Scenario: SC-13 Picking the repository folder itself names it in the header and the scan bar
    Given a workspace folder named "app"
    And the picked folder is the repository "app" itself, with tests that mention IDs
    And I have opened the viewer
    Then the status line says "app › main: "
    When I go to "/reqs"
    Then the scan bar names the folder "app"
    When I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-01" says "Mentioned in 1 test file"

  Scenario: SC-13 Picking the openspec folder itself shows only its name
    Given the example folder
    And I have opened the viewer
    Then the status line is "openspec: " followed by the file count

  Scenario: SC-13 A source two folders down is scanned in its own folder
    Given a workspace folder named "work"
    And a repository folder "group/app" on branch "main" with the example specs
    And the folder "group/app" has the file "tests/test_links.py" saying "# LNK-02 refuses"
    And I have opened the viewer
    When I go to "/reqs"
    Then the scan bar names the folder "work/group/app"
    When I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    Then the card of "LNK-02" says "Mentioned in 1 test file"

  Scenario: SC-10 The mentions list fits a phone screen
    Given a workspace folder named "work"
    And a repository "app" with tests, code and docs that mention IDs
    And the folder "app" has the file "src/a/very/deep/folder/with/a/long/name/module_with_a_long_name.py" saying "# LNK-01 a long line that goes on and on and on and on and on and on and on and on and on"
    And a browser window 375 pixels wide
    And I have opened the viewer
    When I go to "/reqs"
    And I scan the code
    And I go to "/f/specs%2Flinks%2Fspec.md"
    And I open the mentions of "LNK-01"
    Then the page does not scroll sideways
