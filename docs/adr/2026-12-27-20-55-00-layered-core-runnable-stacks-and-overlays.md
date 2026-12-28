# Layered Core, Runnable Stacks, and Targeted Overlays

- **Date:** 2026-12-27
- **Status:** Accepted

## Context

A project templates repository must support multiple Stacks (`nextjs`, `nestjs`, `rails`, and future `django`, `go`, `java`), multiple mutually exclusive Overlays (`ui`, `orm`, `api`, `api-client`, `auth`, `mode`), optional cross-cutting Modules (`observability`, `infra-opentofu`), and multiple Compositions (`fullstack-monorepo`, `web-only`, `api-only`).

## Decision

Compose generated projects from four distinct layers assembled by a zero-dependency Bun CLI:

1. `core/` — Stack-agnostic Harness inherited by every generated project.
2. `compositions/` — Repository topology and root runtime/workspace wiring.
3. `stacks/<stack>/base/` — Runnable, directly lintable and typecheckable baselines using valid sentinel tokens (`app-template`, `__APP_SLUG__`).
4. `overlays/` & `modules/` — Targeted additions declared via `overlay.json` (`files`, `jsonMerge`, `yamlMerge`, and explicit `@template-slot:<name>` markers).

## Alternatives Considered

- **Pre-baked combinatorial directories:** Exponential duplication that rots immediately.
- **Pure `.tmpl` text templates (Jinja/Handlebars):** Breaks native linters, formatters, and typecheckers inside the templates repo itself.
- **AST codemods:** Heavy dependency footprint and brittle maintenance across polyglot languages (TypeScript, Ruby, Python, Go, Java).

## Consequences

- `stacks/*/base/` stays directly lintable and typecheckable inside `ricardobizerra/templates`.
- New Overlays and future Stacks compose cleanly without multiplying template folders.
- `overlay.json` remains small, declarative, and auditable.
