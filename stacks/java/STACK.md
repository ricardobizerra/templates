# Java (Spring Boot) Stack Contract — Future (v2.1)

Placeholder contract defining how `stacks/java` plugs into `core/`:

- **Runtime:** Java 21+ + Spring Boot + Gradle/Maven + Spring Data JPA + Flyway + Docker + PostgreSQL + Redis + ShedLock
- **Health endpoint:** `GET /actuator/health` + `.smoke.json` probe entry
- **Formatter / Linter (zero-warning gate):** Spotless + Checkstyle
- **Tests (zero flakiness):** JUnit 5 (`retries: 0`, zero skips/sleeps)
- **Migrations / Codegen:** Flyway migrations + SpringDoc OpenAPI / Spring for GraphQL
- **Architecture check:** Adapter hook in `scripts/check-architecture.mjs`
- **CI Gates:** Wire `static` and `test` slots in `scripts/ci-gates.sh`
- **Overlays:** `api` (`rest` | `graphql`), `auth` (`default` | `none`)
- **Agent Docs:** `docs/agents/stack.md` template emitted by `cli/agents-config.ts`
