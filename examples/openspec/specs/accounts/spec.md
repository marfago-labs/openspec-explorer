# accounts Specification

## Purpose

Who may use the service and how they sign in. Made-up example.

## Requirements

### Requirement: ACC-01 An account is identified by an email address
The service SHALL create at most one account per email address, compared without regard to case.

#### Scenario: A new email
- **GIVEN** no account for "Ann@Example.org"
- **WHEN** the account is created
- **THEN** the account exists

#### Scenario: The same email in another case
- **GIVEN** an account for "ann@example.org"
- **WHEN** "ANN@example.org" is used to sign up
- **THEN** the request is refused as a duplicate

### Requirement: ACC-02 Signing in needs a verified email
An account SHALL NOT sign in until its email address was verified by following the link sent to it.

#### Scenario: Before verifying
- **GIVEN** an account whose email is not verified
- **WHEN** it tries to sign in
- **THEN** the sign-in is refused
- **AND** the message says the email must be verified

#### Scenario: After verifying
- **GIVEN** an account whose email is verified
- **WHEN** it signs in with the right password
- **THEN** the sign-in succeeds

### Requirement: ACC-03 Too many failed sign-ins lock the account
After 5 failed sign-ins in 10 minutes the account SHALL be locked for 15 minutes.

#### Scenario: The fifth failure
- **GIVEN** 4 failed sign-ins in the last 10 minutes
- **WHEN** a fifth one fails
- **THEN** the account is locked for 15 minutes

#### Scenario: Right password while locked
- **GIVEN** a locked account
- **WHEN** the right password is used
- **THEN** the sign-in is refused until the lock ends

### Requirement: ACC-04 Passwords are stored hashed
The service SHALL store only a salted hash of a password and SHALL NOT log a password.

#### Scenario: A stored record
- **GIVEN** an account with a password
- **WHEN** its record is read from storage
- **THEN** the record holds a salted hash and no password text

