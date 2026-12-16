#!/usr/bin/env python3
"""Draw flat paper-cut illustrations on a GREEN plate (assets/green/*.png), then chroma-key them into
sticker PNGs (public/cutouts/*.png). Fully our own drawings, so no licence. Replace any plate with a stock or
generated image on green and re-run the key step to swap art."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.insert(0, os.path.dirname(__file__))
from chromakey import key, sticker

GREEN = (0, 255, 0)
S = 2  # supersample
rng = np.random.default_rng(5)

def font(size):
    for p in ["/usr/share/fonts/truetype/sand-box/google/Archivo Black/ArchivoBlack-Regular.ttf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]:
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()

def paper_shade(im, amt=14):
    """subtle paper grain on the artwork so it doesn't look vector-flat (green plate untouched)."""
    a = np.asarray(im).astype(np.int16)
    n = rng.normal(0, amt, a.shape[:2])[..., None]
    mask = ((np.abs(a - np.array(GREEN)).sum(axis=2)) > 60)[..., None]
    a = np.where(mask, np.clip(a + n, 0, 255), a)
    return Image.fromarray(a.astype(np.uint8))

def gentleman():
    W, H = 700 * S, 860 * S
    im = Image.new("RGB", (W, H), GREEN); d = ImageDraw.Draw(im)
    cx = W // 2
    s = lambda *v: [x * S for x in v]
    # coat / shoulders
    d.polygon(s(60, 860, 90, 620, 250, 560, 450, 560, 610, 620, 640, 860), fill=(34, 42, 66))
    d.polygon(s(250, 560, 350, 700, 450, 560, 400, 540, 300, 540), fill=(24, 30, 48))
    # shirt + collar + cravat
    d.polygon(s(285, 545, 350, 760, 415, 545), fill=(244, 240, 228))
    d.polygon(s(300, 545, 350, 640, 400, 545, 350, 575), fill=(196, 40, 34))
    d.polygon(s(250, 560, 300, 520, 330, 600, 290, 640), fill=(250, 248, 240))
    d.polygon(s(450, 560, 400, 520, 370, 600, 410, 640), fill=(250, 248, 240))
    # lapels
    d.polygon(s(250, 560, 330, 780, 300, 860, 200, 700), fill=(48, 58, 88))
    d.polygon(s(450, 560, 370, 780, 400, 860, 500, 700), fill=(48, 58, 88))
    # neck + head
    d.rectangle(s(315, 470, 385, 560), fill=(214, 160, 128))
    d.ellipse(s(235, 250, 465, 540), fill=(228, 176, 142))
    # ears
    d.ellipse(s(218, 380, 258, 450), fill=(214, 160, 128)); d.ellipse(s(442, 380, 482, 450), fill=(214, 160, 128))
    # hair + big side-whiskers (1830s)
    d.pieslice(s(225, 235, 475, 430), 180, 360, fill=(150, 140, 126))
    d.polygon(s(232, 330, 262, 330, 270, 500, 300, 520, 255, 520, 225, 440), fill=(176, 168, 154))
    d.polygon(s(468, 330, 438, 330, 430, 500, 400, 520, 445, 520, 475, 440), fill=(176, 168, 154))
    # face: brows, eyes, nose, mouth
    d.line(s(285, 372, 328, 362), fill=(110, 100, 90), width=7 * S); d.line(s(372, 362, 415, 372), fill=(110, 100, 90), width=7 * S)
    for ex in (305, 395): d.ellipse(s(ex - 8, 392, ex + 8, 410), fill=(30, 28, 28))
    d.polygon(s(350, 400, 332, 455, 368, 455), fill=(205, 150, 118))
    d.line(s(318, 490, 350, 500, 382, 490), fill=(150, 80, 70), width=6 * S)
    # top hat
    d.ellipse(s(170, 250, 530, 310), fill=(14, 14, 16))               # brim
    d.rectangle(s(238, 60, 462, 280), fill=(18, 18, 22))              # crown
    d.ellipse(s(238, 40, 462, 90), fill=(30, 30, 36))                 # top
    d.rectangle(s(238, 228, 462, 268), fill=(196, 40, 34))            # band
    im = paper_shade(im)
    return im

def button():
    W = H = 700 * S
    im = Image.new("RGB", (W, H), GREEN); d = ImageDraw.Draw(im)
    s = lambda *v: [x * S for x in v]
    d.ellipse(s(20, 20, 680, 680), fill=(196, 40, 34))
    d.ellipse(s(60, 60, 640, 640), fill=(244, 236, 214))
    d.ellipse(s(90, 90, 610, 610), outline=(21, 19, 17), width=8 * S)
    d.text((W // 2, 335 * S), "O.K.", font=font(205 * S), fill=(21, 19, 17), anchor="mm")
    d.text((W // 2, 520 * S), "CLUB 1840", font=font(64 * S), fill=(196, 40, 34), anchor="mm")
    return paper_shade(im, 8)

def newspaper():
    W, H = 700 * S, 860 * S
    im = Image.new("RGB", (W, H), GREEN); d = ImageDraw.Draw(im)
    s = lambda *v: [x * S for x in v]
    d.polygon(s(40, 60, 640, 20, 670, 820, 70, 850), fill=(232, 220, 190))
    d.text((W // 2, 130 * S), "THE POST", font=font(110 * S), fill=(21, 19, 17), anchor="mm")
    d.line(s(70, 200, 640, 180), fill=(21, 19, 17), width=6 * S)
    d.rectangle(s(90, 240, 340, 440), fill=(120, 112, 100))
    for k in range(7):
        y = 250 + k * 30
        d.line(s(360, y, 630, y - 4), fill=(60, 56, 50), width=9 * S)
    for k in range(10):
        y = 470 + k * 32
        d.line(s(90, y, 630, y - 5), fill=(80, 74, 66), width=8 * S)
    return paper_shade(im, 10)


def hanger(d, s, cx, top):
    """wire hanger: hook + shoulders"""
    d.arc(s(cx - 40, top, cx + 40, top + 80), 200, 20, fill=(70, 70, 76), width=9 * S)
    d.line(s(cx, top + 78, cx, top + 120), fill=(70, 70, 76), width=9 * S)
    d.line(s(cx, top + 120, cx - 270, top + 215), fill=(70, 70, 76), width=9 * S)
    d.line(s(cx, top + 120, cx + 270, top + 215), fill=(70, 70, 76), width=9 * S)

def dress(long_sleeves):
    """vintage dress on a hanger (no figure). long_sleeves=True: ~1900 style; False: sleeveless 1915 style."""
    W, H = 760 * S, 1000 * S
    im = Image.new("RGB", (W, H), GREEN); d = ImageDraw.Draw(im)
    s = lambda *v: [x * S for x in v]
    cx = 380
    hanger(d, s, cx, 20)
    body = (36, 44, 78) if long_sleeves else (196, 40, 34)
    trim = (232, 220, 190)
    dark = (24, 30, 54) if long_sleeves else (150, 26, 22)
    # bodice
    d.polygon(s(cx - 150, 236, cx - 40, 224, cx, 250, cx + 40, 224, cx + 150, 236, cx + 100, 480, cx - 100, 480), fill=body)
    if long_sleeves:
        # long sleeves down to the cuff, hang at the sides
        d.polygon(s(cx - 150, 236, cx - 225, 262, cx - 300, 620, cx - 235, 636, cx - 150, 330), fill=body)
        d.polygon(s(cx + 150, 236, cx + 225, 262, cx + 300, 620, cx + 235, 636, cx + 150, 330), fill=body)
        for x0 in (-300, 235):
            d.polygon(s(cx + x0, 620, cx + x0 + 65, 636, cx + x0 + 62, 668, cx + x0 - 3, 652), fill=trim)
        d.rectangle(s(cx - 40, 224, cx + 40, 262), fill=trim)       # high collar
        for k in range(5): d.ellipse(s(cx - 6, 285 + k * 36, cx + 6, 297 + k * 36), fill=trim)  # buttons
    else:
        # deep neckline, bare shoulder straps only (it's the garment, nothing else)
        d.polygon(s(cx - 150, 236, cx - 118, 228, cx - 100, 300, cx - 140, 330), fill=body)
        d.polygon(s(cx + 150, 236, cx + 118, 228, cx + 100, 300, cx + 140, 330), fill=body)
        d.polygon(s(cx - 40, 224, cx, 330, cx + 40, 224, cx + 20, 224, cx, 280, cx - 20, 224), fill=trim)
    # belt + skirt
    d.rectangle(s(cx - 104, 470, cx + 104, 510), fill=dark)
    d.polygon(s(cx - 104, 508, cx + 104, 508, cx + 290, 960, cx - 290, 960), fill=body)
    for k in range(6):
        x = -240 + k * 96
        d.polygon(s(cx + x * 0.35, 520, cx + x * 0.35 + 8, 520, cx + x + 14, 955, cx + x - 14, 955), fill=dark)
    d.rectangle(s(cx - 290, 928, cx + 290, 960), fill=trim if long_sleeves else (232, 220, 190))
    return paper_shade(im)

def razor():
    """classic double-edge safety razor, upright (a drawing, not a specific product)"""
    W, H = 520 * S, 1000 * S
    im = Image.new("RGB", (W, H), GREEN); d = ImageDraw.Draw(im)
    s = lambda *v: [x * S for x in v]
    cx = 260
    # head
    d.rounded_rectangle(s(cx - 190, 60, cx + 190, 150), 26 * S, fill=(176, 180, 188))
    d.rectangle(s(cx - 190, 118, cx + 190, 150), fill=(120, 124, 134))
    for k in range(9): d.rectangle(s(cx - 160 + k * 40, 78, cx - 146 + k * 40, 104), fill=(82, 86, 96))
    d.rectangle(s(cx - 170, 150, cx + 170, 176), fill=(206, 210, 216))   # blade edge
    d.polygon(s(cx - 80, 176, cx + 80, 176, cx + 36, 250, cx - 36, 250), fill=(150, 154, 162))
    # handle: gold bands + knurling
    d.rounded_rectangle(s(cx - 36, 240, cx + 36, 900), 30 * S, fill=(196, 150, 54))
    for y in range(290, 880, 34):
        d.rectangle(s(cx - 36, y, cx + 36, y + 10), fill=(150, 108, 30))
    d.rectangle(s(cx - 36, 240, cx - 18, 900), fill=(228, 190, 96))
    d.ellipse(s(cx - 44, 880, cx + 44, 940), fill=(150, 108, 30))
    return paper_shade(im)

def magazine():
    """generic 1915-style fashion magazine cover (made up masthead, not a real cover)"""
    W, H = 640 * S, 840 * S
    im = Image.new("RGB", (W, H), GREEN); d = ImageDraw.Draw(im)
    s = lambda *v: [x * S for x in v]
    d.polygon(s(30, 30, 610, 14, 626, 820, 46, 834), fill=(238, 228, 202))
    d.rectangle(s(60, 56, 590, 186), fill=(36, 44, 78))
    d.text((325 * S, 106 * S), "FASHION", font=font(88 * S), fill=(238, 228, 202), anchor="mm")
    d.text((325 * S, 160 * S), "MONTHLY", font=font(34 * S), fill=(255, 217, 59), anchor="mm")
    # cover art: sleeveless dress silhouette on a yellow disc
    d.ellipse(s(150, 230, 500, 580), fill=(255, 217, 59))
    d.polygon(s(325 - 56, 290, 325 + 56, 290, 325 + 40, 400, 325 + 110, 560, 325 - 110, 560, 325 - 40, 400), fill=(196, 40, 34))
    d.polygon(s(325 - 56, 290, 325 - 30, 280, 325, 320, 325 + 30, 280, 325 + 56, 290, 325 + 40, 340, 325 - 40, 340), fill=(238, 228, 202))
    d.text((325 * S, 650 * S), "SUMMER 1915", font=font(64 * S), fill=(21, 19, 17), anchor="mm")
    d.line(s(110, 700, 540, 696), fill=(21, 19, 17), width=5 * S)
    d.text((325 * S, 752 * S), "Styles - Society - Etiquette", font=font(34 * S), fill=(90, 80, 60), anchor="mm")
    return paper_shade(im, 10)

if __name__ == "__main__":
    os.makedirs("assets/green", exist_ok=True); os.makedirs("public/cutouts", exist_ok=True)
    for name, fn in [("gentleman", gentleman), ("button", button), ("newspaper", newspaper), ("dress_long", lambda: dress(True)), ("dress_sleeveless", lambda: dress(False)), ("razor", razor), ("magazine", magazine)]:
        im = fn()
        im.resize((im.width // S, im.height // S), Image.NEAREST).save(f"assets/green/{name}.png")  # the green plate
        keyed = key(im, GREEN)
        keyed = keyed.convert("RGBa").resize((keyed.width // S, keyed.height // S), Image.LANCZOS).convert("RGBA")
        out = sticker(keyed, 14)
        out = out.crop(out.getbbox()); out.save(f"public/cutouts/{name}.png"); print(name, out.size)
