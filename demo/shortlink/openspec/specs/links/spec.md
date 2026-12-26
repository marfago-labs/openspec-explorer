# links Specification

## Purpose

How short links are created, opened and removed. This folder is a made-up example for the viewer; it describes no real product.

## Requirements

### Requirement: LNK-01 A short link is created from a web address
The service SHALL create a short code of 6 to 8 letters and digits for any valid web address, and SHALL return the same code when the same address is submitted again by the same account.

#### Scenario: A new address
- **GIVEN** an account that has not shortened this address
- **WHEN** the address is submitted
- **THEN** a new code of 6 to 8 characters is returned

#### Scenario: The same address again
- **GIVEN** an account that already shortened this address
- **WHEN** the address is submitted again
- **THEN** the existing code is returned
- **AND** no second record is created

### Requirement: LNK-02 An invalid address is refused
The service SHALL refuse an address that is empty, has no scheme, or uses a scheme other than http or https, and SHALL say which rule it broke.

#### Scenario: No scheme
- **GIVEN** the address "example.org/page"
- **WHEN** it is submitted
- **THEN** the request is refused
- **AND** the message names the missing scheme

#### Scenario: Unsupported scheme
- **GIVEN** the address "ftp://example.org/file"
- **WHEN** it is submitted
- **THEN** the request is refused

### Requirement: LNK-03 A short link redirects
Opening a short code SHALL answer with a redirect to the stored address. An unknown code SHALL answer "not found" and SHALL NOT redirect.

#### Scenario: A known code
- **GIVEN** the code "abc123" stored for an address
- **WHEN** the code is opened
- **THEN** the answer is a redirect to that address

#### Scenario: An unknown code
- **GIVEN** no record for the code "zzz999"
- **WHEN** the code is opened
- **THEN** the answer is "not found"

### Requirement: LNK-04 A link can be deleted by its owner
An account SHALL be able to delete its own links. A deleted code SHALL answer "not found" at once.

#### Scenario: The owner deletes
- **GIVEN** a link owned by the account
- **WHEN** the owner deletes it
- **THEN** opening its code answers "not found"

#### Scenario: Someone else deletes
- **GIVEN** a link owned by another account
- **WHEN** a different account tries to delete it
- **THEN** the request is refused
- **AND** the link still redirects

### Requirement: LNK-05 Codes are never reused
A code that was issued once SHALL NOT be issued again, even after the link was deleted.

#### Scenario: A code after deletion
- **GIVEN** a link whose code was deleted
- **WHEN** a new link is created
- **THEN** the new code is different from every code issued before

