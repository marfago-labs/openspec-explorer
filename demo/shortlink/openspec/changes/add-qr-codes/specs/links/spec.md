# Spec Delta

## Purpose

The redirect notes a scan.

## MODIFIED Requirements

### Requirement: LNK-03 A short link redirects
Opening a short code SHALL answer with a redirect to the stored address, and SHALL note whether the code came from a QR code. An unknown code SHALL answer "not found" and SHALL NOT redirect.

#### Scenario: A known code
- **GIVEN** the code "abc123" stored for an address
- **WHEN** the code is opened
- **THEN** the answer is a redirect to that address

#### Scenario: A scanned code
- **GIVEN** the code "abc123" opened from its QR code
- **WHEN** the redirect is answered
- **THEN** the visit is noted as a scan

#### Scenario: An unknown code
- **GIVEN** no record for the code "zzz999"
- **WHEN** the code is opened
- **THEN** the answer is "not found"
