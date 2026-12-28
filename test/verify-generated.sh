#!/usr/bin/env bash
set -euo pipefail

if [ "${1:-}" = "--self-test" ]; then
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  mkdir -p "$TMP/docs/agents"
  printf 'const slug = "__APP_SLUG__";\n' > "$TMP/leak.ts"
  if bash "$0" "$TMP" >/dev/null 2>&1; then
    echo "FAIL: verify-generated.sh did not catch leftover sentinel" >&2
    exit 1
  fi
  printf 'const slug = "clean-app";\n' > "$TMP/leak.ts"
  printf 'financial-tracker\n' > "$TMP/domain.txt"
  if bash "$0" "$TMP" >/dev/null 2>&1; then
    echo "FAIL: verify-generated.sh did not catch financial-tracker domain leak" >&2
    exit 1
  fi
  echo "verify-generated.sh --self-test passed."
  exit 0
fi

TARGET="${1:?Usage: verify-generated.sh <generated-dir>}"
IN_PLACE="${2:-false}"

if [ ! -d "$TARGET" ]; then
  echo "Target directory does not exist: $TARGET" >&2
  exit 1
fi

echo "[verify] Checking $TARGET"

# 1. No leftover sentinel tokens or template slots
if grep -rnE '__APP_SLUG__|__APP_NAME__|__GITHUB_OWNER__|__CI_RUNNER_HEAVY__|@template-slot:' "$TARGET" \
  --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=vendor; then
  echo "FAIL: Leftover sentinel token or @template-slot marker detected." >&2
  exit 1
fi

# 2. No financial-tracker domain leakage (ignore reference URL ricardobizerra/templates)
if grep -rniE 'financial-tracker|CardBilling|RecurringTransaction|Tesouro Direto|Poupança|brapi' "$TARGET" \
  --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=vendor; then
  echo "FAIL: Financial-tracker domain reference leaked into generated repo." >&2
  exit 1
fi

# 3. Required agent docs generated
for doc in stack.md verification.md git-workflow.md issue-tracker.md domain.md; do
  if [ ! -f "$TARGET/docs/agents/$doc" ]; then
    echo "FAIL: Missing docs/agents/$doc" >&2
    exit 1
  fi
done

# 4. In-place cleanup check
if [ "$IN_PLACE" = "true" ]; then
  for leftover in core stacks modules compositions cli test .template-repo-root; do
    if [ -e "$TARGET/$leftover" ]; then
      echo "FAIL: Template scaffolding not cleaned up: $leftover" >&2
      exit 1
    fi
  done
fi

# 5. Run generated repo's own ci-gates.sh if present
if [ -f "$TARGET/scripts/ci-gates.sh" ]; then
  (cd "$TARGET" && bash scripts/ci-gates.sh static)
fi

# 6. Validate docker-compose.yml with docker compose config if docker is available
if [ -f "$TARGET/docker-compose.yml" ] && command -v docker >/dev/null 2>&1; then
  docker compose -f "$TARGET/docker-compose.yml" config -q
fi

echo "[verify] OK: $TARGET"
