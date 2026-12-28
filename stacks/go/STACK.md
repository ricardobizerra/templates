# Go Stack Contract

- **Runtime:** Go 1.24 + `net/http` + Docker + PostgreSQL + Redis + Asynq
- **Health endpoint:** `GET /health`
- **Logging:** Structured JSON logs (`log/slog`)
- **Formatter / Linter (zero-warning gate):** `gofmt -l` + `golangci-lint run`
- **Tests (zero flakiness):** `go test ./...` (`retries: 0`, zero skips/sleeps)
- **Overlays:**
  - `api`: `rest` (starter `openapi.yaml` + JSON handlers) | `graphql` (`schema.graphqls` contract)
  - `auth`: `default` (HTTP-only JWT cookies + atomic refresh reuse detection) | `none`
