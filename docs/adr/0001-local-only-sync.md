---
adr: "0001"
title: Sync runs only on the operator's machine
status: accepted
created: 2026-11-11
updated: 2026-12-27
changelog:
  - date: 2026-11-11
    summary: In force when the broker migrations started.
  - date: 2026-12-27
    summary: Recorded as an ADR.
---

# ADR 0001: Sync runs only on the operator's machine

## Status

Accepted

## Context

The tool reads brokerage data and writes to a personal Lunch Money budget. Broker sessions and the Lunch Money API key
are sensitive, and the Trade Republic integration is unofficial. The README already states this policy, without a
decision record.

## Decision

- Sync is started by hand on the operator's machine. There is no hosted service and no scheduled job.
- The Lunch Money API key is kept in the operating system's keychain. Scripts may read it from the environment.
- Broker sessions stay in the folders of the broker command-line tools.
- CI never contacts a broker or Lunch Money. It uses anonymised fixtures and local stand-ins.

## Consequences

- Data is only as fresh as the last manual run.
- Each operator logs in to each broker on their own machine.
- The hosted app in expat-finance-hub does not run this tool.

## Alternatives considered

- **A hosted sync service:** rejected. It would have to hold broker credentials.
- **A scheduled GitHub Actions job:** rejected. It would need broker secrets in GitHub.
