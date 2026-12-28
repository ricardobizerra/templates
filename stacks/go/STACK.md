# Go Stack Contract — Future (v2.1)

Placeholder contract defining how `stacks/go` plugs into `core/`:

- **Runtime:** Go + `net/http`/Chi (or Echo) + `sqlc` + Docker + PostgreSQL + Redis + Asynq
- **Health endpoint:** `GET /health` + `.smoke.json` probe entry
- **Formatter / Linter (zero-warning gate):** `gofmt -l` + `golangci-lint run`
- **Tests (zero flakiness):** `go test ./...` (`retries: 0`, zero skips/sleeps)
- **Migrations / Codegen:** migration tool + OpenAPI/gqlgen codegen hook
- **Architecture check:** Adapter hook in `scripts/check-architecture.mjs`
- **CI Gates:** Wire `static` and `test` slots in `scripts/ci-gates.sh`
- **Overlays:** `api` (`rest` | `graphql`), `auth` (`default` | `none`)
- **Agent Docs:** `docs/agents/stack.md` template emitted by `cli/agents-config.ts`
