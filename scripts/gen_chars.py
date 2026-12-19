#!/usr/bin/env python3
"""Generate brush-calligraphy images for the 22 heavenly stems / earthly branches.

Usage: python3 scripts/gen_chars.py <slug>:<char> [<slug>:<char> ...]
Output: raw_chars/<slug>.png
"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw_chars"
RAW.mkdir(exist_ok=True)

PROMPT = (
    "Traditional East Asian ink brush calligraphy of the single Chinese character {ch}, "
    "written large and centered in black sumi ink on plain white paper, authentic master "
    "calligrapher brushwork with visible brush pressure, dry-brush streak texture and slight "
    "ink bleed, the character must be exactly {ch} and nothing else, no other text, no seal, "
    "no border, no decorations, square image"
)


def main() -> None:
    for arg in sys.argv[1:]:
        slug, ch = arg.split(":", 1)
        out = RAW / f"{slug}.png"
        r = subprocess.run(
            ["images", PROMPT.format(ch=ch), "--out", str(out)],
            capture_output=True, text=True,
        )
        print(slug, ch, r.returncode, r.stdout.strip()[-120:], r.stderr.strip()[-200:])


if __name__ == "__main__":
    main()
