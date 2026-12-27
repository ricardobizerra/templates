# AGENTS.md

`ricardobizerra/templates` is a public GitHub Template Repository containing a stack-agnostic **Harness** (`core/`), runnable **Stacks** (`stacks/`), targeted **Overlays**, opt-in **Modules** (`modules/`), **Compositions** (`compositions/`), a zero-dependency Bun assembler (`cli/`), and a matrix self-verification suite (`test/`). Index: [docs/README.md](docs/README.md).

## Hard rules

- **Trunk & branch lifecycle:** Never edit, commit, or push on `main`. Cut canonical `<prefix>/<slug>` branches (`feature/`, `fix/`, `chore/`, `refactor/`, `docs/`, `test/`, `perf/`) from synchronized local `main` (never `origin/main`), push validated topic branches (`git push -u origin <prefix>/<slug>`), sync from `main` via `git pull --no-rebase origin main`, and target `main` via PR (`--no-ff`). Never force-push.
- **No domain leakage:** Never introduce `financial-tracker`-specific domain terms or business rules into `core/`, `stacks/`, `modules/`, `compositions/`, `cli/`, or `test/`.
- **Safe CLI boundaries:** `cli/cleanup.ts` must verify `.template-repo-root` and delete only the explicit static allowlist (never globs, never following symlinks). `cli/compose.ts` must validate inputs and enforce destination-root containment on all `overlay.json` paths.
- **Public-repo CI security:** Never use `pull_request_target` with PR-head checkout. Guard `LINEAR_API_KEY` and `FACTORY_APP_*` steps to same-repo runs.
- **Review & verification:** Read `REVIEW.md` and `CODING_STANDARDS.md` from `origin/main`. Enforce zero flakiness (`retries: 0`, zero `.skip`/`.only`/`.todo`, zero arbitrary sleeps), "Check the Check" failure proofs, and the 3-round fix cap.
- **Language:** Commits, branches, PRs, code, and docs are English. Generated UI templates preserve Portuguese UI wording by default.

## Before handoff

- [ ] Canonical topic branch (not tracking `main`), validated and pushed to `origin/<prefix>/<slug>`.
- [ ] All relevant CLI tests, static checks, doc checks, and matrix verification gates passed.
- [ ] PR formatted for `main` with concrete command evidence.

## Enforcement

| Rule | Enforced by |
| --- | --- |
| Required PR checks & Code Owners | `Protect main` ruleset, `.github/CODEOWNERS`, CI `Build, Gate Checks & E2E` |
| Docs & verification integrity | `scripts/check-docs.py`, `scripts/check-verification-integrity.mjs` |
| Generated output integrity | `test/verify-generated.sh`, `test/matrix.mjs` |
