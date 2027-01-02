# Agent Guidelines

These instructions apply to every human or automated contributor. Keep this file
provider-neutral.

<!-- org-agent-workflow:start v0.1.8 -->

## Agent workflow (org-wide, keep identical across osloer-industries repos)

These rules apply to every agent (Claude, Codex, Cursor, Grok, any other) working in this repo.

### Quality

- Never cut corners on quality or architecture. Fix root causes. No `continue-on-error`, `|| true`, skipped or
  deleted tests, lowered thresholds, ignore or suppress comments, `NOSONAR`, exclusions, new lint/Sonar rule
  exceptions or overrides, audit ignores, `--legacy-peer-deps`, or `--force`.
- SonarCloud issues are resolved only by fixing code, never by marking them false positive or won't-fix.
- TypeScript first: write all code, scripts, and tooling in TypeScript (use the repo's runtime and
  package manager (`engines` / `packageManager`)). Use another language only when absolutely
  necessary for performance or because a required library exists only there, and justify the
  exception in the PR. Never Python for repo scripts.
- `AGENTS.md` is the only agent instruction file; never add `CLAUDE.md` or tool-specific rule files.
- **Exact dependency versions:** Use exact pins in `dependencies`, `devDependencies`,
  `optionalDependencies`, and `overrides` (no `^`, `~`, `>=`, `*`, `x`, or other ranges).
  `engines`, `devEngines`, and `peerDependencies` may use ranges (compatibility constraints, not
  installs). npm repos set `save-exact=true` in `.npmrc`; bun repos set `[install] exact = true` in
  `bunfig.toml`. CI installs with a frozen lockfile only (`npm ci` / `bun install --frozen-lockfile`).
  When converting a repo, take versions from the current lockfile so behaviour does not change.
  Dependabot cooldown and grouping stay as they are.

### CI and workflows

- Pin GitHub Actions by full commit SHA with an accurate version comment. Org reusables from
  `osloer-industries/.github` are pinned `@<full sha> # v0.x.y` (a release tag, never `# main`).
- Every CI job feeds the single `ci-passed` aggregate job, including Workflow security, CodeQL and the SonarCloud
  zero-issues job. `ci-passed` is the only required status check.
- Only Dependabot patch/minor bumps and patch/minor release PRs auto-merge. Majors (or pre-1.0 breaking changes)
  never auto-merge; they wait for a human.
- Run the repo's linters, tests and pre-commit checks locally before pushing. The pre-commit hook is never skipped
  (`--no-verify` is not allowed).
- Never poll CI from the shell. If your environment delivers CI notifications for the PR head, wait for them and fix
  failures; otherwise push and stop.

### Issues, labels, assignment and status

- Status is one label per open issue: `status:ready` (free), `status:blocked` (add a "blocked by" link) or
  `status:needs-decision` (owner). On `owner-task` issues agents only draft and comment.
- Claim only a ready issue with no assignee, open PR or `claim:` comment under 48 hours old: assign your account and
  comment `claim: <agent and session>`, since agents share accounts. One claimant per issue.
- A claim idle for 48 hours with no open PR has lapsed; say you are taking over, then claim.
- In the PR, write `Closes #<issue>` and remove `status:ready`. If you stop early, comment what is left and unassign.
- After closing an issue, mark those it unblocked `status:ready`. Epics may add rules, not replace these.
- No issue: say so in the PR. No status labels: claim anyway and tell the owner; do not create labels without approval.

### Pull requests

- Open every PR with a plain-language `## Why` at the top (original request, linked issue such as `Closes #…`,
  and the problem solved). Use the [org pull request template](https://github.com/osloer-industries/.github/blob/main/.github/pull_request_template.md);
  see the repository `AGENTS.md` for repo-specific verification steps.
- Open pull requests as **drafts** by default. Mark them ready for review only when the PR is ready to merge: up to date
  with the default branch (0 commits behind), no merge conflicts, **`ci-passed`** green on the current head (pending is
  not ready), and all review threads resolved (no open SonarCloud issues or outstanding requested changes). If the PR
  falls behind the default branch or receives new review comments after being marked ready, convert it back to draft
  until those conditions hold again. CodeQL skips draft PRs; caller `pull_request` triggers need
  `ready_for_review` so undrafting re-runs CI.
- Keep PRs focused and reviewable, link the issues they close, and prefer simplification (less code, fewer
  dependencies, removed duplication).
- Resolve conflicts by merging the base branch in. Never rebase a pushed branch, never force-push, never bypass
  branch protection.
- Fix anything that blocks merge readiness yourself. Ask a human only when a real decision or ambiguity needs one.
- Never touch secrets, permissions, repo settings or rulesets without explicit human approval.

### Architecture Decision Records (ADRs)

- Numbered ADRs live under docs/adr/ (four-digit prefix filenames) and follow the template at
  docs/adr/TEMPLATE.md in osloer-industries/.github.
- Every numbered ADR uses YAML frontmatter with: `adr` (4-digit quoted string matching the filename prefix),
  `title` (matching the H1 after the `ADR NNNN:` prefix), `status` (`proposed`, `accepted`, `deprecated`, or
  `superseded`, matching the first non-empty line under `## Status`), `created` and `updated` (`YYYY-MM-DD`,
  with `updated` on or after `created`), and a non-empty `changelog` list of `{ date: YYYY-MM-DD, summary }` entries
  with real calendar dates.
- Whenever you edit an existing numbered ADR, bump `updated` and append a `changelog` entry.
- Keep a docs/adr/.markdownlint.json that disables `MD025` (YAML `title` plus H1 false positive) while respecting repo
  `MD013` line-length limits elsewhere.

<!-- org-agent-workflow:end -->

In this repo, `ci-passed` also covers the SonarCloud scan job in `ci.yml` (coverage upload).

## Priorities

1. Preserve correct broker → Lunch Money mapping and idempotent upserts.
2. Keep unofficial broker integrations validated at the boundary with `zod`.
3. Add or update tests for every behavior change.
4. Never commit credentials, tokens, phone numbers, PINs, or local `config.json`.

## Toolchain and commands

- Use the Node.js 24 version declared by `.nvmrc` and `.node-version`.
- Install reproducibly with `npm ci`. Use `npm install --save-exact` when a
  dependency intentionally changes, then commit `package-lock.json`.
- Run `npm run check` before **every push**. That runs `check:no-claude-md`, `lint:deps`
  (dependency-cruiser on the TypeScript parser), markdown checks, `precommit` (Oxlint including
  Sonar-aligned `require-await` / `no-await-in-loop`, shrink-only suppression baseline, SonarJS,
  jscpd, typecheck, unit tests), coverage, build, and `lint:knip`. Use `npm run check:fast` for a
  quicker loop (skips coverage, build, knip, markdown, and duplicate detection).
  A lefthook `pre-commit` hook runs `npm run precommit` via `npm run prepare`.
- The only documented lint override is the existing `no-await-in-loop` carve-out for broker pagination/sync.
- Run `npm audit --omit=dev` whenever dependencies or the lockfile change.
- Dependabot `github-actions` on `/` bumps org reusable refs together with Action SHAs.
- **Local tool only:** sync runs on the operator's machine. Nothing in GitHub Actions runs `npm run sync` or
  calls brokers or Lunch Money. GitHub Actions secrets for this repo are only the default `GITHUB_TOKEN`, org
  `SONAR_TOKEN`, and `RELEASE_APP_PRIVATE_KEY` (with variable `OSLOER_RELEASE_APP_ID` for Release Please). Never
  add broker, Lunch Money, or other financial credentials to CI.

## Enforced escape-hatch rules (Oxlint)

| Rule | Fix instead of bypassing |
| --- | --- |
| `typescript/no-explicit-any` | Use `unknown` and narrow, or a proper generic/interface. |
| `typescript/ban-ts-comment` (all directives, including described `@ts-expect-error`) | Fix the type error; in tests pass bad input as `unknown` through the real parser. |
| `typescript/no-non-null-assertion` | Guard with `if`, optional chaining, or `assertDefined` from `src/shared/assert.ts`. |
| `typescript/consistent-type-assertions` (`never`: every `as`/`<T>`; `as const` and `satisfies` allowed) | Zod at boundaries, type guards, typed stubs in `src/test-support/`. |
| `osloer/no-definite-assignment` (`tools/oxlint-plugin-osloer.ts`) | Initialise fields/variables or type as optional and narrow. |
| `unicorn/no-abusive-eslint-disable` | Do not blanket-disable rules; shrink `scripts/suppression-baseline.json` instead. |
| `reportUnusedDisableDirectives` | Do not add disable comments that hide real findings. |

The suppression baseline (`scripts/suppression-baseline.json`) may only shrink. Regenerate with
`npm run lint:suppressions -- --write-baseline` after intentional cleanup.

## Architecture

- `src/shared/` holds the canonical transaction model, config loading, and tagging.
- Each broker lives under `src/<broker>/` with transport (I/O) and mapper (pure).
- `src/sync.ts` orchestrates fetch → map → apply category/tag maps → shared-card tag → upsert.
- `categoryMap` and `tagMap` in config map canonical broker types to Lunch Money `category_id`
  and tag names; unknown types always get `needs-review` at sync time.
- Use strict TypeScript, ECMAScript modules, and explicit `.js` extensions for
  relative imports compiled with NodeNext.

## Trade Republic (pytr)

- Transport lives in `src/trade-republic/client.ts` and **must** spawn the operator's
  [pytr](https://github.com/pytr-org/pytr) CLI (`export_transactions` → `all_events.json`),
  never an in-process WebSocket client.
- Validate pytr artifacts with `zod` at the boundary; keep the mapper pure.
- Preserve dedup ids as `trade-republic:{id}` using the TR event id from pytr output.
- Set each transaction **date** to the **UTC calendar day** of the ISO `timestamp`.
- Credentials and sessions are **local-only** under the operator's pytr home (`~/.pytr` by default,
  overridable per profile via `pytrHome`). Operators run `pytr login` locally. Never commit pytr
  session files or operator config with secrets. CI uses fixtures and mocked `PytrCliRunner` only.
- Optional profile fields: `pytrCommand` (argv prefix, e.g. `["pytr"]` or `["uvx", "pytr@0.4.10"]`),
  `pytrHome`, `account`, `pytrMinVersion`, `holdingsAccountId` (market value from `pytr portfolio --v2`,
  run with the same pytr home, timeout and app-approval relay as `export_transactions`). pytr login always uses
  `--v2` (app approval); do not add WAF or Playwright login paths.
- **Saveback:** emit one Lunch Money row per saveback timeline event (tag `saveback`), not separate
 deposit and buy rows. `npm run setup -- --categories` offers **Saveback income** (`is_income`) or an
 excluded Investments-style category; it does not pick one silently (see issue #16).
- **Clean break:** remove `trade-republic-api`, `phoneNumber`, and `pin` from config with no migration
  shims. Assume a fresh Lunch Money manual account when adopting pytr; `external_id` format
  `trade-republic:{id}` is for idempotent re-sync only.

## Scalable Capital (scalable-cli)

- Transport lives in `src/scalable-capital/client.ts` and **must** call the official `sc`
  binary as a child process (`sc broker transactions --json`), never an HTTP proxy.
- Parse the machine JSON envelope (`ok`, `command`, `data`, `error`) and validate broker
  payloads with `zod`. Do not log stdout that may contain account metadata.
- Map `BrokerCashTransactionSummary` rows and executed `BrokerSecurityTransactionSummary` rows
  (buy / sell / savings plan, signed by trade direction) to Lunch Money so the cash account matches
  `cash_balance`; skip pending/cancelled orders and depot transfers. Preserve dedup ids as
  `scalable-capital:{id}` using the broker transaction id from `sc`.
- Set each transaction **date** to the **UTC calendar day** of `last_event_datetime` (not local
  timezone).
- Credentials and sessions are **local-only**: operators run `sc login` on their own machine
  after enabling Agentic Investing in the Scalable web profile. Never commit `sc` session
  files, tokens, or operator config with secrets. CI uses fixtures and mocked `ScCliRunner`
  only — no live `sc` or broker calls.
- Optional profile fields: `portfolioId`, `scBinaryPath`, `scConfigDir` (`SC_CONFIG_DIR`),
  `holdingsAccountId` (`sc broker overview`), `savingsAccountId` (`sc overnight`). Balance reads
  validate only the fields they use; never log account identifiers (IBANs, savings account ids).
- **Clean break:** the old HTTP proxy integration is removed entirely (no `proxyUrl`,
  no migration shims). Assume operators use a fresh Lunch Money manual account when adopting
  `sc`; `external_id` format `scalable-capital:{id}` is for idempotent re-sync only.

## Tests and security

- Unit tests use fakes for broker CLI and API I/O; no live broker or Lunch Money calls.
- Keep branch, function, line, and statement coverage at or above 80%.
- Do not log API keys, PINs, or full broker payloads in production paths.

## Releases and versioning

- Stay **below 1.0.0** until the maintainer explicitly decides otherwise (`package.json` must remain `0.x.y`).
- `release-please-config.json` must keep `bump-minor-pre-major` and `bump-patch-for-minor-pre-major` on the root package
  so `feat!` / `BREAKING CHANGE` commits do not jump straight from `0.1.0` to `1.0.0`.
- Do not bump the major version to `1` or drop those flags in a drive-by change.

## Pull requests (repo-specific)

- Use Conventional Commit prefixes in pull request titles (`feat:`, `fix:`, `chore:`).
- Describe broker or Lunch Money behavior changes and any config schema updates.
