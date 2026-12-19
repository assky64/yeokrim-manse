#!/usr/bin/env python3
"""Build a contact sheet of raw char images for visual verification."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw_chars"
OUT = ROOT / "tmp_sheets"
OUT.mkdir(exist_ok=True)

names = sys.argv[2:]
out_path = OUT / sys.argv[1]
cell = 420
cols = 4 if len(names) > 4 else len(names)
rows = (len(names) + cols - 1) // cols
sheet = Image.new("RGB", (cols * cell, rows * cell), "white")
d = ImageDraw.Draw(sheet)
for i, n in enumerate(names):
    p = RAW / f"{n}.png"
    if not p.exists():
        continue
    im = Image.open(p).convert("RGB")
    im.thumbnail((cell - 10, cell - 30))
    x = (i % cols) * cell + 5
    y = (i // cols) * cell + 25
    sheet.paste(im, (x, y))
    d.text((x + 4, y - 20), f"{n}", fill="red")
sheet.save(out_path)
print(out_path)
