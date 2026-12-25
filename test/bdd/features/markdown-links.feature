Feature: Markdown links in specs, changes and records
  As someone reading a design or a decision record
  I want [text](target) shown as its text, linked where the page can follow it
  So that I do not read brackets and file names

  Background:
    Given the example folder
    And the file "changes/expiring-links/design.md" says "## Notes\n\n- **Replaces:** [LNK-01](../../specs/links/spec.md), see [the guide](https://example.com/guide) and [our notes](notes.md).\n"
    And the file "changes/add-analytics/design.md" says "## Notes\n\nDo not [click me](javascript:void) or [this](data:text/html,x).\n"
    And I have opened the viewer
    And I go to "/c/expiring-links?tab=design"

  Scenario: The brackets and the target are not shown
    Then I see "Replaces: LNK-01, see the guide and our notes."
    And I do not see "]("

  Scenario: An ID as link text is the ID's own link
    When I click the reference "LNK-01"
    Then the address ends with "/f/specs%2Flinks%2Fspec.md?r=0"

  Scenario: A web address opens in a new tab; a relative file keeps its text, with the target on hover
    Then the link "the guide" goes to "https://example.com/guide" in a new tab
    And "our notes" is not a link
    And hovering "our notes" shows "notes.md"

  Scenario: A link to anything but a web address is never clickable
    When I go to "/c/add-analytics?tab=design"
    Then I see "Do not click me or this."
    And "click me" is not a link
    And "this" is not a link
