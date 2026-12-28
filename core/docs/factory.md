# Software Factory

Automated maintenance tasks configured for **__APP_NAME__**:

1. **Trunk-to-Branch Sync** (`.github/workflows/trunk-branch-sync.yml`): merges `main` into active unmerged remote topic branches.
2. **Agent Skills Ratchet** (`.github/workflows/skills-update.yml`): updates `skills-lock.json` weekly on `agent/skills-update` → `main`.
3. **Condensed Dependabot** (`.github/dependabot.yml`): weekly `*-minor-patch` and `*-major` groups targeting `main`, immediate security updates.
4. **Release Cut & Tag** (`.github/workflows/release-cut.yml` → `release-tag.yml`): SemVer bump computation, annotated tags, and categorized GitHub Releases.
5. **Linear Sync** (`.github/workflows/linear-sync.yml`): syncs dependency/skills PRs and merged PRs with Linear.
