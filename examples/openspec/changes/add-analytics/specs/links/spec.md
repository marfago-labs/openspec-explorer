# Spec Delta

## Purpose

Redirect also records a visit.

## MODIFIED Requirements

### Requirement: LNK-03 A short link redirects
Opening a short code SHALL answer with a redirect to the stored address and SHALL record one visit. An unknown code SHALL answer "not found" and SHALL NOT redirect or record a visit.

#### Scenario: A known code
- **GIVEN** the code "abc123" stored for an address
- **WHEN** the code is opened
- **THEN** the answer is a redirect to that address
- **AND** one visit is recorded

#### Scenario: An unknown code
- **GIVEN** no record for the code "zzz999"
- **WHEN** the code is opened
- **THEN** the answer is "not found"
- **AND** no visit is recorded

