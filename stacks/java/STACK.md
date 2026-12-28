# Java (Spring Boot) Stack Contract

- **Runtime:** Java 21 + Spring Boot + Gradle + Docker + PostgreSQL + Redis + Flyway + ShedLock
- **Health endpoint:** `GET /actuator/health` (plus `GET /health`)
- **Logging:** Structured JSON logs
- **Formatter / Linter (zero-warning gate):** Spotless + Checkstyle
- **Tests (zero flakiness):** JUnit 5 (`retries: 0`, zero skips/sleeps)
- **Overlays:**
  - `api`: `rest` (SpringDoc OpenAPI + starter `openapi.yaml`) | `graphql` (Spring for GraphQL `schema.graphqls`)
  - `auth`: `default` (HTTP-only JWT cookies + atomic refresh reuse detection) | `none`
