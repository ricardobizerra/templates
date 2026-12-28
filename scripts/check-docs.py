#!/usr/bin/env python3
"""Validate documentation links, ADR indexing, and root AGENTS.md byte budget."""

from __future__ import annotations

import re
import sys
import tempfile
from pathlib import Path
from urllib.parse import unquote

ROOT_BYTE_BUDGET = 2500
ROOT = Path(__file__).resolve().parent.parent
if "--root" in sys.argv:
    idx = sys.argv.index("--root")
    if idx + 1 < len(sys.argv):
        ROOT = Path(sys.argv[idx + 1]).resolve()

LINK_RE = re.compile(r"\[[^\]]*\]\(([^)\s]+)(?:\s+[\"'][^\"']*[\"'])?\)")


def markdown_files(root: Path) -> list[Path]:
    files = [
        root / name
        for name in ("AGENTS.md", "CODING_STANDARDS.md", "README.md", "REVIEW.md", "GLOSSARY.md")
    ]
    docs_dir = root / "docs"
    if docs_dir.is_dir():
        files.extend(docs_dir.rglob("*.md"))
    stacks_dir = root / "stacks"
    if stacks_dir.is_dir():
        files.extend(stacks_dir.glob("*/STACK.md"))
    return sorted({p for p in files if p.is_file()})


def check_links(errors: list[str], root: Path) -> None:
    for path in markdown_files(root):
        text = path.read_text(encoding="utf-8", errors="replace")
        for match in LINK_RE.finditer(text):
            target = match.group(1).strip().strip("<>")
            if not target or target.startswith(("#", "http://", "https://", "mailto:", "tel:", "file:")):
                continue
            target = unquote(target).split("#", 1)[0]
            if not target:
                continue
            dest = (path.parent / target).resolve()
            if not dest.exists():
                line = text.count("\n", 0, match.start()) + 1
                rel = path.relative_to(root).as_posix()
                errors.append(f"{rel}: line {line}: broken link `{target}`")


def check_adr_index(errors: list[str], root: Path) -> None:
    index_path = root / "docs/README.md"
    adr_dir = root / "docs/adr"
    if not index_path.is_file() or not adr_dir.is_dir():
        return
    index = index_path.read_text(encoding="utf-8", errors="replace")
    for adr in sorted(adr_dir.glob("*.md")):
        if f"adr/{adr.name}" not in index:
            errors.append(f"docs/adr/{adr.name}: not listed in docs/README.md")


def check_root_byte_budget(errors: list[str], root: Path) -> None:
    agents = root / "AGENTS.md"
    if not agents.is_file():
        errors.append("AGENTS.md: missing")
        return
    size = agents.stat().st_size
    if size > ROOT_BYTE_BUDGET:
        errors.append(f"AGENTS.md: byte size {size} exceeds budget of {ROOT_BYTE_BUDGET}")


def run_self_test() -> int:
    with tempfile.TemporaryDirectory(prefix="templates-docs-test-") as tmp:
        tmp_root = Path(tmp)
        (tmp_root / "docs/adr").mkdir(parents=True)
        (tmp_root / "docs/README.md").write_text("# Index\n", encoding="utf-8")
        (tmp_root / "docs/adr/2026-01-01-00-00-00-test.md").write_text("# Test\n", encoding="utf-8")
        (tmp_root / "AGENTS.md").write_text("[broken](missing.md)\n", encoding="utf-8")
        errs: list[str] = []
        check_links(errs, tmp_root)
        check_adr_index(errs, tmp_root)
        if not any("broken link" in e for e in errs):
            raise AssertionError("Expected broken link to be caught")
        if not any("not listed in docs/README.md" in e for e in errs):
            raise AssertionError("Expected unindexed ADR to be caught")
    print("check-docs.py --self-test passed.")
    return 0


def main() -> int:
    if "--self-test" in sys.argv:
        return run_self_test()
    errors: list[str] = []
    check_links(errors, ROOT)
    check_adr_index(errors, ROOT)
    check_root_byte_budget(errors, ROOT)
    if errors:
        print("Documentation check failed:", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1
    print("Documentation check passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
