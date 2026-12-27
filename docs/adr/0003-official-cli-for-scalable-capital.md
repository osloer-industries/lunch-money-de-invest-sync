---
adr: "0003"
title: The official command-line tool for Scalable Capital
status: accepted
created: 2026-11-11
updated: 2026-12-27
changelog:
  - date: 2026-11-11
    summary: Accepted with the migration in pull request 13.
  - date: 2026-12-27
    summary: Recorded as an ADR.
---

# ADR 0003: The official command-line tool for Scalable Capital

## Status

Accepted

## Context

Scalable Capital data came through a self-hosted local proxy that had to be maintained. Scalable then offered an
official command-line tool.
[Issue 15](https://github.com/osloer-industries/lunch-money-de-invest-sync/issues/15) describes the change.

## Decision

Run the official [scalable-cli](https://github.com/ScalableCapital/scalable-cli) as a separate local program and read
its JSON output.

- **Data:** cash transactions, trades and balances, processed locally. A read-only login is recommended.
- **Cost:** none recorded. The tool is Apache-2.0 licensed.
- **Exit:** the tool sits behind one transport module and a mapper.

## Consequences

- Operators enable Agentic Investing in the Scalable web app and log in through the tool.
- The proxy, its configuration and its tests are gone, with no migration path for rows it created.

## Alternatives considered

- **Keep the self-hosted proxy:** rejected, to stop maintaining it and to use an official login.
