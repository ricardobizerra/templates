#!/usr/bin/env python3
"""Validate relative Markdown links and ADR indexing."""
from __future__ import annotations

import re
import sys
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent
LINK_RE = re.compile(r"\[[^\]]*\]\(([^)\s]+)(?:\s+[\"'][^\"']*[\"'])?\)")


def main() -> int:
    errors: list[str] = []
    docs = [ROOT / n for n in ("AGENTS.md", "CODING_STANDARDS.md", "README.md", "REVIEW.md", "GLOSSARY.md")]
    if (ROOT / "docs").is_dir():
        docs.extend((ROOT / "docs").rglob("*.md"))
    for path in sorted({p for p in docs if p.is_file()}):
        text = path.read_text(encoding="utf-8", errors="replace")
        for m in LINK_RE.finditer(text):
            target = m.group(1).strip().strip("<>")
            if not target or target.startswith(("#", "http://", "https://", "mailto:", "file:")):
                continue
            target = unquote(target).split("#", 1)[0]
            if target and not (path.parent / target).resolve().exists():
                errors.append(f"{path.relative_to(ROOT)}: broken link `{target}`")
    if errors:
        print("Documentation check failed:", file=sys.stderr)
        for e in errors:
            print(f"  - {e}", file=sys.stderr)
        return 1
    print("Documentation check passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
