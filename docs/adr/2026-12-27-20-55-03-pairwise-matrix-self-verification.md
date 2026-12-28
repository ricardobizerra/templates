# Pairwise Matrix Self-Verification in Templates CI

- **Date:** 2026-12-27
- **Status:** Accepted

## Context

With multiple Compositions, Stacks, Overlays, and Modules, the full Cartesian product of generated combinations is too expensive to run on every pull request. Conversely, testing only the CLI unit tests lets generated repos silently rot when dependencies, scripts, or overlays drift.

## Decision

Run a **5-combination pairwise coverage matrix** on every PR (covering every v1 Stack, Overlay, Module, visibility mode, and key interop path such as `nextjs (rest)` + `rails (mode:api)` at least once), executing each generated repo's own `ci-gates.sh`, `docker compose config`, unit tests (`retries: 0`), and sentinel/domain-leak assertions. Reserve the full Cartesian matrix + Dockerized Playwright E2E smoke test (`retries: 0`) for nightly/weekly scheduled runs.

## Alternatives Considered

- **Full Cartesian matrix on every PR:** Slow and expensive.
- **CLI unit tests only:** Cannot catch broken generated Dockerfiles, lint configs, OpenAPI drift, or missing template slots.

## Consequences

- Every PR proves real generated repositories stay healthy and free of leftover sentinels or domain leaks.
- The synthetic fan-in check `Build, Gate Checks & E2E` aggregates all matrix jobs under `if: ${{ !cancelled() }}`.
