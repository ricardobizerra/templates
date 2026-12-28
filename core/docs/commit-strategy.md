# Commit Strategy

Use Conventional Commits (`<type>(<scope>): <imperative summary>`).

Staged atomic commit order:
1. Schema / migrations / generated contracts
2. Backend domain / API logic
3. Frontend / UI integration
4. Tests (unit, integration, E2E)
5. Documentation / ADRs

PR titles follow `[<Type>] <Imperative description>` (`Feature`, `Fix`, `Chore`, `Refactor`, `Docs`, `Test`, `Perf`, `Release`).
