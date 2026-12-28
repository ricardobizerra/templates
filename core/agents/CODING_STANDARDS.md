# Coding Standards

Code-level standards and invariants for **__APP_NAME__**. Read the relevant section before editing; cite rules directly during review.

## General

- Use canonical terms from [GLOSSARY.md](GLOSSARY.md).
- Keep role suffixes consistent within each module.
- Never hand-edit generated files (GraphQL/OpenAPI clients, ORM clients, `DESIGN-SYNC` regions).
- Treat 500 lines as a review trigger for services and components.

## Auth, Security & Transport

- Default-closed authentication on all user-facing endpoints/resolvers; public endpoints must be allowlisted in `scripts/check-architecture.mjs`.
- Enforce tenant ownership on every read/write and foreign reference; foreign and nonexistent IDs return the same not-found response.
- Store JWTs only in HTTP-only cookies. Rotate refresh tokens atomically with differentiated reuse outcomes (`REFRESH_TOKEN_REUSE_BENIGN` vs `REFRESH_TOKEN_REUSE_TERMINAL`).
- Require `x-requested-with: XmlHttpRequest` on unsafe endpoints/mutations. Validate WebSocket `Origin` against `FRONTEND_URL`.
- Sanitize all redirect targets and proxy paths before redirecting.

## Testing

- Zero flakiness workarounds: zero skips, `retries: 0`, zero arbitrary sleeps.
- Demonstrate "Check the Check" failure proof for newly written or modified tests.
- See [docs/agents/verification.md](docs/agents/verification.md) for stack-specific test commands.
