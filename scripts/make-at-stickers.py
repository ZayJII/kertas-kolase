#!/usr/bin/env python3
"""Own drawings for the "at" reel: an @ keycap, an envelope and a computer terminal, drawn on solid green.
They are then cut into paper by scripts/cutout-photo.py (--mask green --license own).
Usage: .venv-cutout/bin/python3 scripts/make-at-stickers.py   (writes assets/green/at_*.png)"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT = os.path.join(ROOT, "assets", "green")
GREEN = (0, 177, 64)
CREAM, KHAKI, TEAL, CORAL, BLUE, INK = (240, 230, 208), (163, 146, 106), (63, 94, 96), (201, 87, 60), (85, 111, 134), (40, 40, 38)

def font(size):
    for f in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"):
        if os.path.exists(f): return ImageFont.truetype(f, size)
    return ImageFont.load_default()

def keycap():
    im = Image.new("RGB", (900, 900), GREEN); d = ImageDraw.Draw(im)
    d.rounded_rectangle((90, 130, 810, 830), 90, fill=KHAKI)          # key side
    d.rounded_rectangle((150, 110, 750, 690), 70, fill=CREAM)          # key top
    f = font(470); b = d.textbbox((0, 0), "@", font=f)
    d.text((450 - (b[0] + b[2]) / 2, 400 - (b[1] + b[3]) / 2), "@", font=f, fill=TEAL)
    return im

def envelope():
    im = Image.new("RGB", (1000, 700), GREEN); d = ImageDraw.Draw(im)
    d.rectangle((80, 100, 920, 620), fill=CREAM)
    d.polygon([(80, 620), (500, 330), (920, 620)], fill=(222, 208, 176))
    d.polygon([(80, 100), (500, 420), (920, 100)], fill=(214, 198, 160))
    d.ellipse((440, 360, 560, 480), fill=CORAL)
    return im

def terminal():
    im = Image.new("RGB", (900, 900), GREEN); d = ImageDraw.Draw(im)
    d.rounded_rectangle((120, 80, 780, 600), 40, fill=KHAKI)           # body
    d.rounded_rectangle((190, 140, 710, 500), 30, fill=BLUE)           # screen
    for i, w in enumerate((380, 260, 320)):
        d.rectangle((240, 200 + i * 80, 240 + w, 236 + i * 80), fill=CREAM)
    d.polygon([(70, 660), (830, 660), (870, 820), (30, 820)], fill=TEAL)  # keyboard
    for r in range(3):
        for k in range(9):
            x = 110 + k * 75 + r * 12; y = 680 + r * 44
            d.rectangle((x, y, x + 52, y + 30), fill=CREAM)
    return im

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, fn in (("at_keycap", keycap), ("at_envelope", envelope), ("at_terminal", terminal)):
        p = os.path.join(OUT, name + ".png"); fn().save(p); print(p)
