# Python (Django) Stack Contract — Future (v2.1)

Placeholder contract defining how `stacks/django` plugs into `core/`:

- **Runtime:** Python 3.x + `uv` + Django + Docker + PostgreSQL + Redis + Celery
- **Health endpoint:** `GET /health` + `.smoke.json` probe entry
- **Formatter / Linter (zero-warning gate):** `ruff format --check` + `ruff check` + `pyright`/`mypy`
- **Tests (zero flakiness):** `pytest` (`retries: 0`, zero skips/sleeps)
- **Migrations / Codegen:** `python manage.py migrate --check` + OpenAPI schema export
- **Architecture check:** Adapter hook in `scripts/check-architecture.mjs`
- **CI Gates:** Wire `static` and `test` slots in `scripts/ci-gates.sh`
- **Overlays:** `mode` (`api` | `fullstack`), `auth` (`default` | `none`)
- **Agent Docs:** `docs/agents/stack.md` template emitted by `cli/agents-config.ts`
