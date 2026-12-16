#!/usr/bin/env python3
"""Procedural, license-free textures (no downloads). Output: public/textures/*.png"""
import numpy as np
from PIL import Image, ImageFilter
rng = np.random.default_rng(7)

def octave_noise(h, w, octaves=((8, .5), (32, .3), (128, .2))):
    out = np.zeros((h, w), dtype=np.float32)
    for cells, amp in octaves:
        small = rng.random((max(2, h * cells // w), cells)).astype(np.float32)
        im = Image.fromarray((small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        out += amp * np.asarray(im, dtype=np.float32) / 255
    return out

# paper: warm cream with fibres, 1080x1920 (full frame)
H, W = 1920, 1080
n = octave_noise(H, W)
n = (n - n.min()) / (n.max() - n.min())
fib = np.zeros((H, W), dtype=np.float32)
fim = Image.fromarray(fib.astype(np.uint8))
from PIL import ImageDraw
d = ImageDraw.Draw(fim)
for _ in range(2500):
    x, y = rng.integers(0, W), rng.integers(0, H)
    L = rng.integers(8, 40); a = rng.random() * 6.28
    d.line([x, y, x + L * np.cos(a), y + L * np.sin(a)], fill=int(rng.integers(40, 120)), width=1)
fim = fim.filter(ImageFilter.GaussianBlur(0.6))
fib = np.asarray(fim, dtype=np.float32) / 255
base = np.array([239, 230, 210], dtype=np.float32)
img = base[None, None, :] * (0.97 + 0.06 * n[..., None]) - fib[..., None] * 22
vig = np.linspace(-1, 1, W)[None, :] ** 2 + np.linspace(-1, 1, H)[:, None] ** 2
img -= (vig[..., None] * 10)
Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save("public/textures/paper.png")

# grain: grey noise tile, 512, used with overlay/multiply blend, moved per step
g = rng.normal(128, 38, (512, 512)).clip(0, 255).astype(np.uint8)
Image.fromarray(g).filter(ImageFilter.GaussianBlur(0.5)).save("public/textures/grain.png")

# crumple / stains: low-frequency darker blotches (white = no effect when multiplied)
c = octave_noise(960, 540, ((3, .6), (9, .3), (24, .1)))
c = (c - c.min()) / (c.max() - c.min())
c = 255 - (c * 32)
Image.fromarray(c.astype(np.uint8)).resize((1080, 1920), Image.BICUBIC).save("public/textures/crumple.png")

# halftone dots tile (black dots on transparent)
t = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
ImageDraw.Draw(t).ellipse([8, 8, 15, 15], fill=(20, 20, 20, 90))
t.save("public/textures/halftone.png")
print("textures ok")
