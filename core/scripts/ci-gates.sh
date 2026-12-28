#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-all}"

run_static() {
  echo "[ci-gates] static"
  python3 scripts/check-docs.py
  node scripts/check-architecture.mjs
  node scripts/check-verification-integrity.mjs
  # @template-slot:ci-gates-static
}

run_test() {
  echo "[ci-gates] test"
  # @template-slot:ci-gates-test
}

case "$MODE" in
  static) run_static ;;
  test) run_test ;;
  all) run_static && run_test ;;
  *) echo "Usage: $0 {static|test|all}" >&2; exit 2 ;;
esac
