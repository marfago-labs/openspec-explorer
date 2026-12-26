# Spec Delta

## Purpose

Expiry for short links.

## ADDED Requirements

### Requirement: LNK-06 A link can have an expiry time
A link MAY be created with an expiry time at most 365 days ahead. After that time it SHALL stop redirecting.

#### Scenario: An expiry in range
- **GIVEN** an expiry 30 days ahead
- **WHEN** the link is created
- **THEN** the link redirects until that time

#### Scenario: An expiry too far ahead
- **GIVEN** an expiry 400 days ahead
- **WHEN** the link is created
- **THEN** the request is refused

## MODIFIED Requirements

### Requirement: LNK-03 A short link redirects
Opening a short code SHALL answer with a redirect to the stored address unless the link has expired. An expired or unknown code SHALL answer "not found" and SHALL NOT redirect.

#### Scenario: A known code
- **GIVEN** the code "abc123" stored for an address and not expired
- **WHEN** the code is opened
- **THEN** the answer is a redirect to that address

#### Scenario: An expired code
- **GIVEN** a code whose expiry time has passed
- **WHEN** the code is opened
- **THEN** the answer is "not found"

#### Scenario: An unknown code
- **GIVEN** no record for the code "zzz999"
- **WHEN** the code is opened
- **THEN** the answer is "not found"

