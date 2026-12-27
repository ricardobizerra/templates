# Templates

Composable project templates featuring a stack-agnostic **Harness** (Dockerized local dev, worktrees, verification gates, agentic docs/skills, CI, and Software Factory), runnable **Stacks**, targeted **Overlays**, and opt-in **Modules**.

## Usage

### Option 1: GitHub Template Repository (in-place)

1. Click **Use this template** on GitHub to create your repository.
2. Clone your new repository and run:

```bash
bun run init
```

The CLI assembles your chosen **Composition**, **Stacks**, **Overlays**, and **Modules**, populates `docs/agents/*.md`, installs locked skills from `skills-lock.json`, configures `.githooks`, and removes template-repository scaffolding (`core/`, `stacks/`, `modules/`, `compositions/`, `cli/`, `test/`, `.template-repo-root`).

### Option 2: Direct CLI (target directory)

```bash
bunx github:ricardobizerra/templates init my-app
```

Pass flags for non-interactive scaffolding:

```bash
bunx github:ricardobizerra/templates init my-app \
  --yes \
  --composition fullstack-monorepo \
  --web nextjs --ui shadcn --api-style graphql \
  --api nestjs --orm prisma --auth default \
  --visibility private \
  --name "My App" --slug my-app --owner ricardobizerra
```

Add `--offline` or `--skip-skills` to skip network installation of skills from `skills-lock.json`.

## Included in v1

- **Core Harness (`core/`)**: Docker/worktree workflow, `oxfmt`/`oxlint`/`tsgo` (or stack equivalents), architecture & verification integrity gates, `AGENTS.md` / `REVIEW.md` / `CODING_STANDARDS.md` / `GLOSSARY.md` starters, Software Factory workflows, and visibility-aware CI runner routing (BuildPulse for private repos, `ubuntu-latest` for public repos).
- **Stacks (`stacks/`)**:
  - `nextjs`: App Router, Tailwind v4, design tokens, Pino, `/api/health`, Playwright (`retries: 0`), Portuguese UI default. Overlays: `ui` (`shadcn` | `arc-ui`), `api-client` (`graphql` | `rest`), `auth` (`default` | `none`).
  - `nestjs`: Bun, Docker, Postgres, Redis + BullMQ + `@ExclusiveCron`, Pino, `/health`, `CsrfGuard`. Overlays: `orm` (`prisma` | `drizzle`), `api` (`graphql` | `rest`), `auth` (`default` | `none`).
  - `rails`: Docker, Postgres, Redis + Sidekiq, RSpec, RuboCop, structured JSON logs, `/health`. Overlays: `mode` (`api` with starter `openapi.yaml` + `rswag` | `fullstack` with Hotwire/Turbo + Tailwind), `auth` (`default` | `none`).
  - Future placeholder contracts (`STACK.md`): `django`, `go`, `java`.
- **Compositions (`compositions/`)**: `fullstack-monorepo` (default), `web-only`, `api-only`.
- **Opt-In Modules (`modules/`)**: `observability` (OTel/Tempo, Prometheus, Grafana, Bugsink/Sentry), `infra-opentofu` (provider-agnostic OpenTofu, Cloudflare Tunnel/Access, R2 backups, Caddy Blue/Green).

## Development

```bash
bun run test
bun run verify:matrix
```

## License

[MIT](LICENSE)
