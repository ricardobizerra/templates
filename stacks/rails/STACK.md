# Ruby on Rails Stack Contract

- **Runtime:** Ruby on Rails + Docker + PostgreSQL + Redis + Sidekiq
- **Health endpoint:** `GET /health`
- **Logging:** Structured JSON logs (`lograge` / JSON formatter)
- **Testing & Lint:** RSpec (`retries: 0`, zero skips/sleeps) + RuboCop (zero-warning gate)
- **Overlays:**
  - `mode`: `api` (default in monorepo; starter `openapi.yaml` + `rswag` spec generation & CI drift check) | `fullstack` (default standalone; Hotwire/Turbo + Tailwind + Portuguese UI shell)
  - `auth`: `default` (HTTP-only JWT/session cookies + atomic refresh reuse detection + OAuth) | `none`
