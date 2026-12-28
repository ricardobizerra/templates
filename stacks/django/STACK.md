# Python (Django) Stack Contract

- **Runtime:** Python 3.13 + `uv` + Django + Docker + PostgreSQL + Redis + Celery
- **Health endpoint:** `GET /health`
- **Logging:** Structured JSON logs
- **Formatter / Linter (zero-warning gate):** `ruff format --check` + `ruff check` + `pyright`
- **Tests (zero flakiness):** `pytest` (`retries: 0`, zero skips/sleeps)
- **Overlays:**
  - `mode`: `api` (default in monorepo; starter `openapi.yaml` + JSON endpoints) | `fullstack` (default standalone; HTMX + Tailwind + Portuguese UI shell)
  - `auth`: `default` (HTTP-only JWT cookies + atomic refresh reuse detection) | `none`
