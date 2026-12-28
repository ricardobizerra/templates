# Git Worktrees with Shared Stack

Run parallel branches on a shared Docker Postgres/Redis stack with isolated databases:

```bash
bun run wt create <prefix>/<slug>
bun run wt setup [--branch <prefix>/<slug>]
bun run wt list
bun run wt remove <prefix>/<slug>
```

Never run bare `docker compose up` inside a secondary worktree.
