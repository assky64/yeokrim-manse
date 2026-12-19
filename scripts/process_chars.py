#!/usr/bin/env python3
"""Cut the 22 raw brush-calligraphy images into transparent, square, codex-ready PNGs.

raw_chars/<source>.png  →  site/img/chars/gan_01.png … gan_10.png, ji_01.png … ji_12.png
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw_chars"
OUT = ROOT / "site" / "img" / "chars"
OUT.mkdir(parents=True, exist_ok=True)

# (source slug already verified visually, output name, hanja)
CHARS = [
    ("s01", "gan_01", "甲"),
    ("s02", "gan_02", "乙"),
    ("s03", "gan_03", "丙"),
    ("s04", "gan_04", "丁"),
    ("s05e", "gan_05", "戊"),
    ("s06", "gan_06", "己"),
    ("s07", "gan_07", "庚"),
    ("s08", "gan_08", "辛"),
    ("s09", "gan_09", "壬"),
    ("s10", "gan_10", "癸"),
    ("b01", "ji_01", "子"),
    ("b02", "ji_02", "丑"),
    ("b03", "ji_03", "寅"),
    ("b04", "ji_04", "卯"),
    ("b05", "ji_05", "辰"),
    ("b06", "ji_06", "巳"),
    ("b07", "ji_07", "午"),
    ("b08", "ji_08", "未"),
    ("b09", "ji_09", "申"),
    ("b10", "ji_10", "酉"),
    ("b11", "ji_11", "戌"),
    ("b12", "ji_12", "亥"),
]

T_HI = 226.0   # paper → alpha 0
T_LO = 48.0    # solid ink → alpha 1
INK = (26, 23, 20)
SIZE = 320


def process(src: Path, dst: Path) -> None:
    im = Image.open(src).convert("L")
    a = np.asarray(im).astype(np.float32)
    alpha = np.clip((T_HI - a) / (T_HI - T_LO), 0.0, 1.0)
    # remove faint paper shading far from the ink: keep alpha only near strong strokes
    import cv2
    strong = (alpha > 0.30).astype(np.uint8)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25))
    near = cv2.dilate(strong, kernel)
    alpha = alpha * near
    alpha[alpha < 0.06] = 0.0
    alpha = np.power(alpha, 0.9)

    ys, xs = np.where(alpha > 0.18)
    if len(xs) == 0:
        raise RuntimeError(f"empty glyph: {src}")
    x0, x1 = xs.min(), xs.max() + 1
    y0, y1 = ys.min(), ys.max() + 1
    w, h = x1 - x0, y1 - y0
    side = int(max(w, h) * 1.10)
    canvas = np.zeros((side, side), dtype=np.float32)
    ox = (side - w) // 2
    oy = (side - h) // 2
    canvas[oy:oy + h, ox:ox + w] = alpha[y0:y1, x0:x1]

    rgba = np.zeros((side, side, 4), dtype=np.uint8)
    rgba[..., 0], rgba[..., 1], rgba[..., 2] = INK
    rgba[..., 3] = np.clip(canvas * 255.0, 0, 255).astype(np.uint8)
    out = Image.fromarray(rgba, "RGBA").resize((SIZE, SIZE), Image.LANCZOS)
    out.save(dst, optimize=True)


def main() -> None:
    for src_slug, name, ch in CHARS:
        src = RAW / f"{src_slug}.png"
        dst = OUT / f"{name}.png"
        process(src, dst)
        print(f"{ch} {src_slug} -> {dst.name} ({dst.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
