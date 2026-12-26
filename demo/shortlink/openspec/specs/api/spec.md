# api Specification

## Purpose

The public HTTP API that the web page and other clients use. See ADR 0002 for why it is JSON over HTTP only.

## Requirements

### Requirement: API-01 Every answer is JSON
Every answer of the API SHALL be a JSON object, errors included, with the field `error` set when the request failed.

#### Scenario: A refused request
- **GIVEN** a request with an invalid address
- **WHEN** the API answers
- **THEN** the answer is a JSON object
- **AND** its field `error` names the broken rule

### Requirement: API-02 Clients are limited to 60 requests a minute
The API SHALL refuse a client's 61st request within one minute with the status 429 and SHALL say when to try again.

#### Scenario: Too many requests
- **GIVEN** a client that sent 60 requests in the last minute
- **WHEN** it sends one more
- **THEN** the answer has the status 429
- **AND** the header `Retry-After` is set

### Requirement: The API is described in one OpenAPI file
The project SHALL keep one OpenAPI file that describes every endpoint, and SHALL update it in the same change as the endpoint.

#### Scenario: A new endpoint
- **GIVEN** a change that adds an endpoint
- **WHEN** the change is archived
- **THEN** the OpenAPI file describes the endpoint
