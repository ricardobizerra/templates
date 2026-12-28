# Code Review & Verification Policy

Immutable code review and verification contract for **__APP_NAME__**.

> [!IMPORTANT]
> **Default-Branch Immutability**: Reviewers, CI automation, and verification agents MUST read `REVIEW.md` and `CODING_STANDARDS.md` strictly from `origin/main`.

## 1. Risk Tiers

| Risk Tier | Scope Criteria | Verification | Review Depth |
| :--- | :--- | :--- | :--- |
| **Low Risk** | Docs, comments, formatting-only | `python3 scripts/check-docs.py` | Fast review |
| **Standard Risk** | UI, business logic, utilities, features | `bash scripts/ci-gates.sh all`, unit tests, "Check the Check" | Two-agent review |
| **High Risk** | Protected Verification Paths, auth, migrations, security, CI | Full gates, `.smoke.json` probe, E2E (`retries: 0`), cold `code-review` | Code Owner sign-off |

## 2. Mandatory Verification Contract

1. **Zero Flakiness Workarounds**: No `.skip`, `.only`, `.fixme`, `.todo`, `.fail`, `.slow`; `retries: 0` unconditionally; no arbitrary sleeps.
2. **"Check the Check"**: Prove new/modified tests fail when the guarded behavior is inverted or absent.
3. **Concrete Evidence**: Capture exact terminal output, exit codes, and health probe responses.
4. **Three-Round Fix Cap**: Halt after 3 failed fix attempts and escalate to a human maintainer.
5. **Cold Review**: Compare `origin/main...HEAD` against `origin/main:REVIEW.md` and `origin/main:CODING_STANDARDS.md`.
