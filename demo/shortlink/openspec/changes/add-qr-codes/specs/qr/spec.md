# Spec Delta

## Purpose

A QR code for each link.

## ADDED Requirements

### Requirement: QR-01 Every link has a QR code
The service SHALL draw a QR code for every link, as an SVG image that encodes the short address.

#### Scenario: A new link
- **GIVEN** a link that was just created
- **WHEN** its QR code is asked for
- **THEN** the answer is an SVG image
- **AND** scanning it opens the short address

### Requirement: QR-02 A deleted link has no QR code
Asking for the QR code of a deleted link SHALL answer "not found".

#### Scenario: After deletion
- **GIVEN** a link that was deleted
- **WHEN** its QR code is asked for
- **THEN** the answer is "not found"
