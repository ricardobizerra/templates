# Glossary

Canonical ubiquitous language for **__APP_NAME__**. Keep entries free of file paths and implementation details.

- **Session** _(avoid: login state)_ — An authenticated user context backed by short-lived access credentials and an atomic refresh-token chain.
- **Health Check** _(avoid: ping)_ — The unauthenticated readiness probe confirming the service can answer requests and reach its dependencies.
