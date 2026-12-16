#!/usr/bin/env python3
"""Tile scene stills into one labelled storyboard sheet. Called by scripts/storyboard.mjs with a job JSON:
{"cells": [{"file", "label"}], "out": "...jpg", "title": "..."}"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

J = json.load(open(sys.argv[1]))
CW, CH, PAD, LAB, COLS = 324, 576, 16, 40, 5
def font(sz):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"]:
        if os.path.exists(p): return ImageFont.truetype(p, sz)
    return ImageFont.load_default()
cells = J["cells"]; rows = (len(cells) + COLS - 1) // COLS
W = COLS * (CW + PAD) + PAD; H = 60 + rows * (CH + LAB + PAD) + PAD
sheet = Image.new("RGB", (W, H), (29, 42, 51)); d = ImageDraw.Draw(sheet)
d.text((PAD, 16), J["title"], fill=(241, 230, 210), font=font(26))
for i, c in enumerate(cells):
    x = PAD + (i % COLS) * (CW + PAD); y = 60 + (i // COLS) * (CH + LAB + PAD)
    if os.path.exists(c["file"]):
        sheet.paste(Image.open(c["file"]).convert("RGB").resize((CW, CH), Image.LANCZOS), (x, y))
    d.text((x, y + CH + 8), c["label"], fill=(241, 230, 210), font=font(17))
sheet.save(J["out"], quality=88)
