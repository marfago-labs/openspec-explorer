# ADR 0001: Short codes are random, not counted

Status: accepted

## Context

Codes made from a counter can be guessed: anyone could walk through every link.

## Decision

Codes are 6 to 8 random letters and digits (LNK-01). A code is checked against every code issued before, deleted ones included (LNK-05).

## Consequences

A code cannot be guessed from another one. Creating a link needs one lookup more.
