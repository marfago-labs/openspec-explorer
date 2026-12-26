# Spec Delta

## Purpose

Visit counts for links.

## ADDED Requirements

### Requirement: AN-01 A redirect is counted
Each successful redirect SHALL add one to the link's visit count, once.

#### Scenario: One visit
- **GIVEN** a link with 0 visits
- **WHEN** its code is opened once
- **THEN** the visit count is 1

### Requirement: AN-02 Counts do not hold personal data
A visit record SHALL hold the time and the link only, and SHALL NOT hold an address of the visitor.

#### Scenario: A stored visit
- **GIVEN** a recorded visit
- **WHEN** the record is read
- **THEN** it holds a time and a link reference and nothing about the visitor

### Requirement: AN-03 The owner can read the counts
The owner of a link SHALL be able to read its visit count per day for the last 90 days.

#### Scenario: The owner reads
- **GIVEN** a link with visits on 3 different days
- **WHEN** the owner asks for the counts
- **THEN** 3 daily counts are returned

#### Scenario: Someone else reads
- **GIVEN** a link owned by another account
- **WHEN** a different account asks for its counts
- **THEN** the request is refused


### Requirement: AN-04 The owner can download the counts
The owner of a link SHALL be able to download its daily counts as a CSV file, one row for each day.

#### Scenario: A download
- **GIVEN** a link with visits on three days
- **WHEN** its owner downloads the counts
- **THEN** the file has a header row and three rows
