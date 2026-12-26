# ADR 0002: The API is JSON over HTTP

Status: accepted

## Context

The web page and scripts both need the API. Neither needs streaming.

## Decision

Every endpoint takes and answers JSON over plain HTTP (API-01), described in one OpenAPI file.

## Consequences

Any client can use the API with no extra library.
