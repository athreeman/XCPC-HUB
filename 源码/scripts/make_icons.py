"""Build the Windows application icon set from the bundled logo.

Usage (from the project root): python scripts/make_icons.py [source-png]

Only the rounded tile's black exterior is made transparent; the artwork itself
is not recoloured, redrawn, or cropped. Pillow is needed only when regenerating
these checked-in assets, not to build, run, or install XCPC Hub.
"""
from collections import deque
from pathlib import Path
import sys

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
SRC = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ASSETS / "XCPC-Hub-Logo.png"
ASSETS.mkdir(exist_ok=True)

original = Image.open(SRC).convert("RGB")
assert original.size == (1254, 1254)

w, h = original.size
pix = original.load()
outside = bytearray(w * h)
queue = deque()
for x, y in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
    outside[y * w + x] = 1
    queue.append((x, y))
while queue:
    x, y = queue.popleft()
    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
        if 0 <= nx < w and 0 <= ny < h:
            i = ny * w + nx
            if not outside[i] and max(pix[nx, ny]) <= 24:
                outside[i] = 1
                queue.append((nx, ny))

rgba = original.convert("RGBA")
# Make the outside transparent. Keep a small smooth ramp at the outer rim by
# using dark-pixel coverage only in the thin region beside the transparent area.
a = rgba.load()
for y in range(h):
    row = y * w
    for x in range(w):
        if outside[row + x]:
            a[x, y] = (0, 0, 0, 0)
        else:
            near = (
                (x and outside[row + x - 1])
                or (x + 1 < w and outside[row + x + 1])
                or (y and outside[row - w + x])
                or (y + 1 < h and outside[row + w + x])
            )
            if near and max(pix[x, y]) < 90:
                a[x, y] = (*pix[x, y], max(pix[x, y]))

icon256 = rgba.resize((256, 256), Image.Resampling.LANCZOS)
icon256.save(ASSETS / "icon.png", optimize=True)
rgba.resize((1024, 1024), Image.Resampling.LANCZOS).save(
    ASSETS / "icon-preview.png", optimize=True
)
icon256.save(
    ASSETS / "icon.ico",
    format="ICO",
    sizes=[
        (16, 16),
        (20, 20),
        (24, 24),
        (32, 32),
        (40, 40),
        (48, 48),
        (64, 64),
        (96, 96),
        (128, 128),
        (256, 256),
    ],
)
print("assets written:", sorted(p.name for p in ASSETS.iterdir()))
with Image.open(ASSETS / "icon.ico") as ico:
    print("ico sizes:", sorted(ico.ico.sizes()))
