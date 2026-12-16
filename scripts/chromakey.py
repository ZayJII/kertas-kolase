#!/usr/bin/env python3
"""Chroma-key a flat green-background image into a transparent 'paper sticker' PNG.
usage: chromakey.py in.png out.png [--outline 16] [--key 00ff00]
Works on anything shot/generated on solid green (stock cut-outs, AI images with a green plate, our own drawings)."""
import sys, argparse
import numpy as np
from PIL import Image, ImageFilter

def key(img, key_rgb=(0, 255, 0), tol=70):
    a = np.asarray(img.convert("RGB")).astype(np.int16)
    d = np.abs(a - np.array(key_rgb)).sum(axis=2)
    g_dom = (a[..., 1] - np.maximum(a[..., 0], a[..., 2])) > 40  # greenish
    alpha = np.where((d < tol * 3) | (g_dom & (a[..., 1] > 150)), 0, 255).astype(np.uint8)
    # despill: clamp green channel on edge pixels
    rgb = a.copy()
    spill = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]) + 10)
    rgb[..., 1] = np.where(alpha > 0, spill, rgb[..., 1])
    out = np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), alpha])
    return Image.fromarray(out, "RGBA")

def sticker(rgba, outline=16, color=(251, 247, 238)):
    if outline <= 0: return rgba
    alpha = rgba.getchannel("A")
    grown = alpha.filter(ImageFilter.MaxFilter(outline * 2 + 1)).filter(ImageFilter.GaussianBlur(1.2))
    grown = grown.point(lambda v: 255 if v > 100 else 0)
    base = Image.new("RGBA", rgba.size, color + (0,)); base.putalpha(grown)
    base.alpha_composite(rgba)
    return base

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("src"); ap.add_argument("dst")
    ap.add_argument("--outline", type=int, default=16); ap.add_argument("--key", default="00ff00")
    a = ap.parse_args()
    k = tuple(int(a.key[i:i + 2], 16) for i in (0, 2, 4))
    im = sticker(key(Image.open(a.src), k), a.outline)
    im = im.crop(im.getbbox()); im.save(a.dst); print("ok", a.dst, im.size)
