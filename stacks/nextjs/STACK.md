# Next.js Stack Contract

- **Runtime:** Next.js App Router + Tailwind CSS v4 + Bun
- **Health endpoint:** `GET /api/health`
- **Logging:** Pino structured JSON logs
- **UI language:** Portuguese by default; English code, docs, commits, and PRs
- **Design tokens:** `src/theme/tokens.ts` + `bun run design:sync` / `bun run design:audit`
- **Proxy safety:** `normalizeProxyPath` + `sanitizeReturnTo` in `src/proxy.ts`
- **E2E:** Playwright with `retries: 0` unconditionally
- **Overlays:**
  - `ui`: `shadcn` (default) | `arc-ui`
  - `api-client`: `graphql` (default) | `rest`
  - `auth`: `default` | `none`
