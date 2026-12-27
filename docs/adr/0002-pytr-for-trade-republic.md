---
adr: "0002"
title: pytr for Trade Republic
status: accepted
created: 2026-11-12
updated: 2026-12-27
changelog:
  - date: 2026-11-12
    summary: Accepted with the migration in pull request 17.
  - date: 2026-12-27
    summary: Recorded as an ADR.
---

# ADR 0002: pytr for Trade Republic

## Status

Accepted

## Context

Trade Republic has no customer API, so any integration is unofficial. The previous npm package,
`trade-republic-api`, was last published in 2023, and its login had started to fail.
[Issue 14](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/14) has the full analysis.

## Decision

Run [pytr](https://github.com/pytr-org/pytr), a community command-line tool, as a separate local program and read its
export.

- **Data:** the operator's timeline events and portfolio, processed locally.
- **Cost:** none. pytr is MIT licensed.
- **Exit:** the tool sits behind one transport module and a mapper, so another source can replace it.

## Consequences

- Operators need a supported Python version, and log in through pytr.
- With consent, pytr stores the phone number and PIN in plain text on the operator's machine.
- Trade Republic can break the integration without notice. Output is validated, so changes fail loudly.
- Using a private API may conflict with the broker's terms, which is one reason sync stays manual and local.

## Alternatives considered

- **Keep `trade-republic-api`:** rejected. It is unmaintained and kept the phone number and PIN in the config file.
- **An official interface:** not available. Trade Republic offers access only to licensed providers.
