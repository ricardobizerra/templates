# Code Review & Verification Policy

This document defines the immutable code review and verification contract for **`ricardobizerra/templates`**.

> [!IMPORTANT]
> **Default-Branch Immutability**: Reviewers, CI automation, and verification agents MUST read `REVIEW.md` and `CODING_STANDARDS.md` strictly from `origin/main`. A pull request or topic branch cannot alter its own review criteria or weaken verification gates.

---

## 1. Risk Tiers & Review Depth

| Risk Tier | Scope Criteria | Verification Requirements | Review Depth |
| :--- | :--- | :--- | :--- |
| **Low Risk** | Documentation, comments, CI-neutral markdown, formatting-only tweaks | `python3 scripts/check-docs.py` | Fast review; standard sanity check |
| **Standard Risk** | Stacks, overlays, modules, compositions, template docs | Unit tests, lint/typecheck, affected matrix combos | Two-agent review (Standards + Spec) |
| **High Risk** | **Protected Verification Paths**, `cli/cleanup.ts`, `cli/compose.ts`, auth/CSRF/security overlays, CI workflows | Full verification gates, pairwise matrix CI, cold `code-review` vs `origin/main` | Strict two-agent review; Code Owner sign-off |

### Protected Verification Paths
Changes affecting any of the following paths are **High Risk** and require `@ricardobizerra` Code Owner review:
- Policy & standards: `REVIEW.md`, `CODING_STANDARDS.md`, `AGENTS.md`, `GLOSSARY.md`
- Workflows & hooks: `.github/**`, `.githooks/**`
- Repo verification & build scripts: `scripts/ci-*.{sh,mjs}`, `scripts/check-*.{mjs,py}`, `scripts/version.mjs`, `scripts/release-*.mjs`, `scripts/linear-sync.mjs`, `scripts/skills-update.mjs`, `scripts/trunk-branch-sync.mjs`
- CLI assembler & cleanup: `cli/**`
- Self-verification harness: `test/**`
- Core harness verification scripts: `core/scripts/ci-*.{sh,mjs}`, `core/scripts/check-*.{mjs,py}`, `core/workflows/**`, `core/git/**`
- Verification skills: `.agents/skills/{verify,code-review,testing,pr,git-branching,conventional-commits}/**`
- Manifest: `package.json` (when modifying scripts, engines, or anything outside dependencies/version)

---

## 2. Mandatory Verification Contract

1. **Zero Flakiness Workarounds**:
   - Tests MUST NOT use `.skip`, `.only`, `.fixme`, `.todo`, `.fail`, `.slow`, `.skipIf`, `.runIf`, `xit`, `xdescribe`, or `@pytest.mark.skip`.
   - Test runners MUST keep `retries: 0` unconditionally.
   - Tests MUST NOT introduce arbitrary sleeps (`waitForTimeout`, `setTimeout`, `sleep`) as flakiness band-aids.
2. **"Check the Check" Validity**:
   - Newly added or modified tests and verification scripts must actively fail when the guarded behavior is inverted or absent.
3. **Concrete Outcome Evidence**:
   - Verification reports capture exact terminal output, exit codes, and summary counts.
4. **Three-Round Fix Cap**:
   - Automated diagnostic and fix loops are capped at **3 rounds**. If unresolved after Round 3, **HALT immediately** and escalate to the human maintainer.
5. **Cold Review Against Default Branch**:
   - Before opening a PR targeting `main`, run a cold `code-review` comparing `origin/main...HEAD` against `origin/main:REVIEW.md` and `origin/main:CODING_STANDARDS.md`.
