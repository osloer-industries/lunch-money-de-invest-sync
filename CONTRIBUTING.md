# Contributing

1. Install Node.js 24.22.0 (see `.nvmrc`).
2. Run `npm ci` (or `npm ci --ignore-scripts` to match CI; then run `npm run prepare` locally to
   install Git hooks). Also run `npm ci --ignore-scripts --prefix tools/eslint-sonar` after root
   `npm ci` so SonarJS lint matches CI.
3. Create a focused branch and add tests with the change.
4. Run `npm run check` before you push (full Quality gate: instruction-file checks, dependency graph,
   markdown, `precommit`, coverage, build, knip). Use `npm run precommit` for the lefthook hook and
   faster local iteration (Oxlint, suppressions, SonarJS, jscpd, typecheck, unit tests — no markdown,
   coverage, build, or knip). Run `npm run check:fast` when you want lint, deps, typecheck, SonarJS, and
   unit tests without e2e. Run `npm audit --omit=dev` whenever dependencies change (do not skip the
   pre-commit hook).
5. Push your branch and open a pull request using the provided template and a Conventional Commit title.
   Resolve conflicts by merging `main` into your branch — do not rebase or force-push. After pushing, you do
   not need to watch CI; fix failures if you are asked to.

Coverage must remain at least 80% for branches, functions, lines, and statements. Keep dependencies exact and
commit lockfile changes. Never commit secrets or generated output.

Scalable Capital tests must use sanitized JSON fixtures under `src/scalable-capital/fixtures/` and a mocked
`ScCliRunner` — never real broker sessions or personal account data.

Use Conventional Commit prefixes such as `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, and `chore:`. Release
Please treats `feat:` as a minor release and `fix:` as a patch release on the current major version. Breaking
changes use a `BREAKING CHANGE:` footer or `!` marker.

The project remains **pre-1.0.0** until the maintainer deliberately ships **1.0.0**. While `package.json` is still
`0.x.y`, `release-please-config.json` sets `bump-minor-pre-major` and `bump-patch-for-minor-pre-major` so
breaking commits bump the **0.x** minor/patch series instead of leaping to `1.0.0`. Do not remove those flags or
change the major version to `1` without an explicit maintainer decision.

Pull request titles are validated automatically. Squash merging uses the validated title as the commit subject on
`main`, giving Release Please one reliable Conventional Commit per pull request. Dependabot uses `chore(deps):` for
npm updates and `ci(deps):` for GitHub Actions updates.

Automated agents and contributors should follow [AGENTS.md](AGENTS.md), including the org-wide **Agent workflow**
section.

## Continuous integration

`npm run check` mirrors the CI **Quality** job (`npm run check` is the org reusable default). The hook
runs `npm run precommit` only. GitHub also runs:

- Org **workflow-security** (actionlint + zizmor) via a reusable workflow
- **CodeQL** analysis (JavaScript/TypeScript)
- **Dependency review** on pull requests (blocks new high-severity production advisories)
- **Semantic pull request title** validation

See [docs/consuming-org-reusables.md](docs/consuming-org-reusables.md) for pinned org workflow refs and check names
for branch protection.

## Support

Questions and bug reports: [SUPPORT.md](SUPPORT.md). Security: [SECURITY.md](SECURITY.md) only — never file
credentials in a public issue.
