# Git Branching Strategy

Pure single-trunk workflow targeting `main` via `--no-ff` Pull Requests.

- Never edit, commit, or push directly to `main`.
- Always synchronize local `main` (`git fetch origin main && git checkout main && git merge --ff-only origin/main`) before cutting `<prefix>/<slug>` from local `main` (never `origin/main`).
- Allowed prefixes: `feature/`, `fix/`, `chore/`, `refactor/`, `docs/`, `test/`, `perf/`, `deps/`.
- Sync in-flight branches with `git pull --no-rebase origin main`. Never force-push.
- Releases are cut via `release-cut.yml` → `release-tag.yml` (`vX.Y.Z-rc.N` / `vX.Y.Z`).
