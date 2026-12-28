# Default Harness Scope, Opt-In Modules, and Private-Only BuildPulse Routing

- **Date:** 2026-12-27
- **Status:** Accepted

## Context

Every project benefits from consistent Dockerized dev, worktrees, verification gates, agentic docs/skills, CI, and Software Factory automation. However, full observability stacks (OTel/Tempo, Prometheus, Grafana, Bugsink/Sentry) and OpenTofu production infrastructure add operational overhead that small or exploratory repos do not always need on day one. Furthermore, BuildPulse paid runners are unnecessary for public repos where GitHub-hosted `ubuntu-latest` is free.

## Decision

- Ship the **Harness** (`core/`) by default in every generated project, including Docker/worktrees, verification gates, agentic docs + pre-populated `docs/agents/*.md` + `skills-lock.json`, CI, and Software Factory workflows.
- Ship `observability` and `infra-opentofu` as opt-in **Modules**.
- Prompt/flag repository visibility (`--visibility private|public`): default `CI_RUNNER_HEAVY` to BuildPulse (`bp-ubuntu-latest-x64-4x`) for `private` repos and `ubuntu-latest` for `public` repos. Public repos also include fork-safe guards on secret-bearing workflows.

## Alternatives Considered

- **Include observability and OpenTofu by default:** Inflates generated repo complexity and local RAM usage for simple projects.
- **Exclude Software Factory from default:** Forces manual re-wiring of Dependabot, skills ratchet, and release automation on every new repo.

## Consequences

- Generated repos are 100% agent-ready and CI-ready immediately after `init`.
- Ops Modules stay cleanly isolated and composable via `overlay.json`.
