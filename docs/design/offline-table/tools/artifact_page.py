"""Turns the demo's build (`dist/`) into the page published as the owner's private Artifact.

The Artifact host wraps a page in its own document, so the page keeps only its title, its
stylesheet, its root and its script; every other file is published beside it at the same relative
path. Run after the build: python3 -B docs/design/offline-table/tools/artifact_page.py <out-dir>
"""

from __future__ import annotations

import re
import shutil
import sys
from pathlib import Path

DIST = Path(__file__).resolve().parents[1] / "dist"


def main() -> None:
    out = Path(sys.argv[1]).resolve()
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(DIST, out)
    built = (DIST / "index.html").read_text(encoding="utf-8")
    scripts = re.findall(r'<script type="module"[^>]*src="\./([^"]+)"[^>]*></script>', built)
    styles = re.findall(r'<link rel="stylesheet"[^>]*href="\./([^"]+)"[^>]*>', built)
    if len(scripts) != 1 or len(styles) != 1:
        raise SystemExit(f"unexpected build: {scripts} {styles}")
    page = (
        '<meta charset="utf-8" />\n'
        "<title>Стол без сети</title>\n"
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />\n'
        '<meta name="claude:viewport-fit-sides" content="cover" />\n'
        '<meta name="theme-color" content="#0b0907" />\n'
        f'<link rel="stylesheet" href="{styles[0]}" />\n'
        '<div id="app" class="app"></div>\n'
        f'<script type="module" src="{scripts[0]}"></script>\n'
    )
    (out / "index.html").write_text(page, encoding="utf-8")
    files = sorted(str(p.relative_to(out)) for p in out.rglob("*") if p.is_file() and p.name != "index.html")
    sys.stdout.write("\n".join(files) + "\n")


if __name__ == "__main__":
    main()
