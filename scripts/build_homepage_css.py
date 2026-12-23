#!/usr/bin/env python3
"""Build or verify the ordered homepage CSS bundle without external dependencies."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCES = [
    "home.css",
    "showcase.css",
    "home-polish.css",
    "mindset.css",
    "finish.css",
    "interest.css",
    "aura.css",
    "depth.css",
    "homepage-luxe.css",
    "homepage-signature.css",
    "homepage-3d-signature.css",
    "homepage-ultimate.css",
    "homepage-finale.css",
    "homepage-atelier.css",
    "homepage-gallery.css",
    "homepage-observatory.css",
    "homepage-nocturne.css",
    "homepage-aurora.css",
    "homepage-refinement.css",
    "homepage-masterpiece.css",
    "homepage-couture.css",
    "homepage-renaissance.css",
    "homepage-signature-motion.css",
]
TARGET = ROOT / "homepage.css"


def build_bundle() -> str:
    """Return source layers concatenated in their declared cascade order."""
    chunks = []
    for name in SOURCES:
        path = ROOT / name
        if not path.is_file():
            raise FileNotFoundError(f"Missing homepage CSS source: {name}")
        chunks.append(f"/* ===== {name} ===== */\n{path.read_text(encoding='utf-8')}")
    return "\n\n".join(chunks) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="fail if homepage.css is not up to date")
    args = parser.parse_args()
    expected = build_bundle()

    if args.check:
        if not TARGET.is_file() or TARGET.read_text(encoding="utf-8") != expected:
            print("Homepage CSS bundle is stale. Run: python scripts/build_homepage_css.py", file=sys.stderr)
            return 1
        print("Homepage CSS bundle is up to date.")
        return 0

    TARGET.write_text(expected, encoding="utf-8")
    print(f"Built homepage.css from {len(SOURCES)} source layers.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
