Feature: MD-TABLE Tables and code in bold, as GitHub shows them
  As someone reading a design, a proposal or a requirement
  I want a Markdown table shown as a table, and `code` inside **bold** shown as code
  So that I do not read pipes, dashes and backticks

  Background:
    Given the example folder
    And the file "changes/expiring-links/design.md" reads:
      """
      ## Tables

      Every short link lives in a table named `links`.

      | Table | Columns | Keys |
      |:---|:---:|---:|
      | `links` | `code` (text), `state` (`active` or `expired`) | primary key `code` |
      | **visits** | see LNK-01 and [the guide](https://example.com/guide) | a \| b |
      | short |

      - **Each code is checked with `isValid()`,** before it is stored.
      - **The link is stored with its `code`.**
      """

  Scenario: A table is shown as a table, with its header and every row
    Given I have opened the viewer
    When I go to "/c/expiring-links?tab=design"
    Then the page shows 1 table
    And table 1 has the header "Table · Columns · Keys"
    And row 1 of table 1 reads "links · code (text), state (active or expired) · primary key code"
    And row 2 of table 1 reads "visits · see LNK-01 and the guide · a | b"
    And I do not see "|---"
    And I do not see ":---:"

  Scenario: A short row gets empty cells, so every row has the header's columns
    Given I have opened the viewer
    When I go to "/c/expiring-links?tab=design"
    Then row 3 of table 1 reads "short ·  · "

  Scenario: The cells keep code, bold, links and IDs
    Given I have opened the viewer
    When I go to "/c/expiring-links?tab=design"
    Then row 1 of table 1 shows the code "links, code, state, active, expired, code"
    And row 2 of table 1 shows "visits" in bold
    And the link "the guide" goes to "https://example.com/guide" in a new tab
    When I click the reference "LNK-01"
    Then the address ends with "/f/specs%2Flinks%2Fspec.md?r=0"

  Scenario: The delimiter row sets each column's alignment
    Given I have opened the viewer
    When I go to "/c/expiring-links?tab=design"
    Then column 1 of table 1 is aligned "left"
    And column 2 of table 1 is aligned "center"
    And column 3 of table 1 is aligned "right"

  Scenario: Code inside bold text is shown as code
    Given I have opened the viewer
    When I go to "/c/expiring-links?tab=design"
    Then the bold text "Each code is checked with" shows the code "isValid()"
    And the bold text "The link is stored with its" shows the code "code"
    And I do not see "`"

  Scenario: A table in a proposal and in a requirement is shown as a table too
    Given the file "changes/expiring-links/proposal.md" reads:
      """
      ## Why

      | Before | After |
      |---|---|
      | links live forever | links can expire |

      ## What Changes

      - Let a link carry an expiry time.
      """
    And the file "specs/links/spec.md" reads:
      """
      # links Specification

      ## Purpose

      Short links.

      ## Requirements

      ### Requirement: LNK-01 A short link is created from a web address
      The service SHALL answer with these fields:

      | Field | Meaning |
      |---|---|
      | `code` | the short code |

      #### Scenario: A valid address
      - **GIVEN** a valid web address
      - **WHEN** a short link is asked for
      - **THEN** the answer holds a code
      """
    And I have opened the viewer
    When I go to "/c/expiring-links"
    Then table 1 has the header "Before · After"
    And row 1 of table 1 reads "links live forever · links can expire"
    When I go to "/f/specs%2Flinks%2Fspec.md?r=0"
    Then table 1 has the header "Field · Meaning"
    And row 1 of table 1 shows the code "code"

  Scenario: A table with many columns scrolls inside its own box, never the page
    Given the file "changes/add-analytics/design.md" reads:
      """
      ## Wide

      | column a | column b | column c | column d | column e | column f | column g | column h | column i | column j | column k | column l | column m | column n |
      |---|---|---|---|---|---|---|---|---|---|---|---|---|---|
      | value a | value b | value c | value d | value e | value f | value g | value h | value i | value j | value k | value l | value m | value n |
      """
    And a browser window 390 pixels wide
    And I have opened the viewer
    When I go to "/c/add-analytics?tab=design"
    Then table 1 scrolls sideways inside its box
    And the page does not scroll sideways

  Scenario: Lines that only look like a table stay text
    Given the file "changes/add-analytics/design.md" reads:
      """
      ## Not tables

      | x | y |
      |---|
      | not | a table |

      a | b
      ---

      - | list | item |
      - |---|---|
      """
    And I have opened the viewer
    When I go to "/c/add-analytics?tab=design"
    Then the page shows 0 tables
    And I see "| x | y |"
    And I see "| not | a table |"

  Scenario: HTML in a table cell or in bold text is shown as text and never runs
    Given the file "changes/add-analytics/design.md" reads:
      """
      ## Hostile

      | <script>window.__pwned=1</script> | <img src=x onerror="window.__pwned=1"> |
      |:-:" onmouseover="window.__pwned=1|---|
      | <b onclick="window.__pwned=1">click</b> | `<img src=x onerror=window.__pwned=1>` |

      | <img src=x onerror="window.__pwned=1"> | b |
      |:-:|---:|
      | **<img src=x onerror="window.__pwned=1"> `<script>window.__pwned=1</script>`** | [x](javascript:window.__pwned=1) |
      """
    And I have opened the viewer
    When I go to "/c/add-analytics?tab=design"
    Then the page shows 1 table
    And table 1 has the header '<img src=x onerror="window.__pwned=1"> · b'
    And I see "<script>window.__pwned=1</script>"
    And "x" is not a link
    And the table cells hold no HTML from the file
    And no script from the folder ran
