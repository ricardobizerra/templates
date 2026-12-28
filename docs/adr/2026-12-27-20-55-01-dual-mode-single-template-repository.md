# Dual-Mode Single GitHub Template Repository

- **Date:** 2026-12-27
- **Status:** Accepted

## Context

Users adopt project templates in two common workflows: clicking **Use this template** on GitHub to create a new repository immediately, or scaffolding locally into a target directory from a CLI.

## Decision

Maintain a single public GitHub Template Repository (`ricardobizerra/templates`) with a dual-mode Bun CLI (`cli/`):

- **GitHub Template mode (`bun run init` inside template root):** Detects the `.template-repo-root` sentinel, assembles the chosen Composition/Stacks/Overlays/Modules in place, runs `cli/cleanup.ts` to remove only an explicit static allowlist of template scaffolding, populates `docs/agents/*.md`, installs locked skills, and configures `.githooks`.
- **Direct CLI mode (`bunx github:ricardobizerra/templates init <target-dir>`):** Uses the exact same assembler targeting `<target-dir>` without running cleanup on the templates repo.

## Alternatives Considered

- **Separate GitHub Template repos per stack:** Duplicates Harness fixes across every repo and drifts quickly.
- **CLI-only generator:** Loses the native GitHub **Use this template** workflow.

## Consequences

- One canonical source of truth for the Harness and all Stacks.
- `cli/cleanup.ts` is a security-sensitive boundary requiring sentinel verification, static allowlist deletion, and symlink rejection.
