# Multi-Service Monorepo Composition

- **Date:** 2026-12-28
- **Status:** Accepted

## Context

In v1, `fullstack-monorepo` supported a single `web/` Stack paired with a single `api/` Stack. Real-world systems often combine multiple backend services (including polyglot mixes such as NestJS + Ruby on Rails) behind one web application.

## Decision

Introduce a dedicated `multi-service-monorepo` Composition alongside `fullstack-monorepo`, `web-only`, and `api-only`:

- Accepts an ordered `--services <name>:<stack>,...` list via `cli/prompts.ts`, validated strictly for naming, uniqueness, and Redis logical DB bounds (`0..15`).
- Instantiates each service into `services/<name>/` by rewriting overlay target prefixes (`api/` → `services/<name>/`).
- Isolates runtime resources deterministically: sequential ports (`3333+`), per-service Postgres databases via `docker/postgres/init-databases.sql`, and per-service Redis logical DB + `REDIS_KEY_PREFIX`.
- Includes a dev Caddy reverse proxy (`docker/caddy/Caddyfile`) routing `/<name>/*` to each backend service so HTTP-only cookies and CORS work seamlessly.
- Upgrades `ci-classify.mjs` (`service:<name>`) and `git-worktree.cjs` (stride-based multi-service port allocation) for `N`-service monorepos.

## Consequences

- Existing v1 compositions remain unchanged and backward compatible.
- Adding future v2.1 Stacks (`django`, `go`, `java`) automatically plugs into multi-service monorepos.
