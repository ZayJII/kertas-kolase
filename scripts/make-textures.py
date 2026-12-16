#!/usr/bin/env python3
"""Procedural, license-free grain texture (no downloads). Output: public/textures/grain.png
The cut-paper fibre and the dusty blue sheet (textures/cutpaper-*.png) come from scripts/make-cutpaper-stickers.py.
The old torn-paper look's paper, crumple and halftone textures were removed in kertas-kolase 0.2.0."""
import numpy as np
from PIL import Image, ImageFilter
rng = np.random.default_rng(7)

# grain: grey noise tile, 512, used with overlay blend, moved per stop-motion step
g = rng.normal(128, 38, (512, 512)).clip(0, 255).astype(np.uint8)
Image.fromarray(g).filter(ImageFilter.GaussianBlur(0.5)).save("public/textures/grain.png")
print("textures ok")
