# NestJS Stack Contract

- **Runtime:** NestJS + Bun (exact version pinning) + Docker + PostgreSQL + Redis
- **Health endpoint:** `GET /health`
- **Logging:** Pino structured JSON logs
- **Queues & Cron:** Redis + BullMQ + `@ExclusiveCron`
- **Security baseline:** `CsrfGuard` (`x-requested-with: XmlHttpRequest`), HTTP-only JWT cookies, atomic refresh-token reuse detection (`REFRESH_TOKEN_REUSE_BENIGN` vs `REFRESH_TOKEN_REUSE_TERMINAL`), browser-bound Google OAuth, `@Auth()` / `@Public()` default-closed guards
- **Overlays:**
  - `orm`: `prisma` (default) | `drizzle`
  - `api`: `graphql` (default) | `rest`
  - `auth`: `default` | `none`
