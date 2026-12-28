# AGENTS.md

`__APP_NAME__` (`__GITHUB_OWNER__/__APP_SLUG__`) is configured via `ricardobizerra/templates`. Index: [docs/README.md](docs/README.md) · Stack: [docs/agents/stack.md](docs/agents/stack.md) · Verification: [docs/agents/verification.md](docs/agents/verification.md).

## Hard rules

- **Trunk & branch lifecycle:** Never edit, commit, or push on `main`. Cut canonical `<prefix>/<slug>` branches from synchronized local `main` (never `origin/main`), push validated topic branches (`git push -u origin <prefix>/<slug>`), sync from `main` via `git pull --no-rebase origin main`, and target `main` via PR (`--no-ff`). Never force-push.
- **Generated files stay generated:** Never hand-edit generated schemas, clients, or `DESIGN-SYNC` regions; run the documented codegen/sync commands.
- **Dockerized execution:** Run service commands Dockerized from workspace root; for parallel branches use `bun run wt ...` from main checkout.
- **Review & verification:** Read `REVIEW.md` and `CODING_STANDARDS.md` from `origin/main`. Enforce zero flakiness (`retries: 0`, zero skips, zero arbitrary sleeps), "Check the Check" failure proofs, and the 3-round fix cap.
- **Language & docs:** Commits, branches, PRs, and docs are English; preserve Portuguese UI and domain wording by default.

## Before handoff

- [ ] Canonical topic branch (not tracking `main`), validated and pushed to `origin/<prefix>/<slug>`.
- [ ] Changed-layer gates, generated artifacts, and docs updated; PR formatted for `main`.

## Enforcement

| Rule | Enforced by |
| --- | --- |
| Format, lint & tests | `.githooks/pre-commit`, CI `Build, Gate Checks & E2E` |
| Docs, arch & verification | `scripts/check-docs.py`, `scripts/check-architecture.mjs`, `scripts/check-verification-integrity.mjs` |
