#!/usr/bin/env python3
"""Writes scripts/font-metrics.json for npm run layout (scripts/layout-check.mjs).

Per font: units per em, CSS "line-height: normal" as a ratio of the font size, and the advance width of each
printable ASCII character (plus a few symbols) as a ratio of the font size. Fonts are the Google Fonts sources of
the faces in src/lib/theme.ts: Anton (display), Oswald 700 (kicker), Special Elite (typewriter), Playfair Display 900
(clipping headline). Run it only when a
font in theme.ts changes. Needs fonttools (pip install fonttools) and network access; downloads to /tmp.
"""
import json, os, urllib.request
from fontTools.ttLib import TTFont

FONTS = {
    "anton": ("https://github.com/google/fonts/raw/main/ofl/anton/Anton-Regular.ttf", None),
    "oswald700": ("https://github.com/google/fonts/raw/main/ofl/oswald/Oswald%5Bwght%5D.ttf", 700),
    "specialelite": ("https://github.com/google/fonts/raw/main/apache/specialelite/SpecialElite-Regular.ttf", None),
    "playfair900": ("https://github.com/google/fonts/raw/main/ofl/playfairdisplay/PlayfairDisplay%5Bwght%5D.ttf", 900),
}
CHARS = [chr(c) for c in range(32, 127)] + list("·@’“”")
out = {}
for name, (url, wght) in FONTS.items():
    path = "/tmp/kk-font-" + name + ".ttf"
    if not os.path.exists(path):
        urllib.request.urlretrieve(url, path)
    font = TTFont(path)
    if wght is not None:
        from fontTools.varLib.instancer import instantiateVariableFont
        font = instantiateVariableFont(font, {"wght": wght})
    upm = font["head"].unitsPerEm
    hhea, os2 = font["hhea"], font["OS/2"]
    if os2.fsSelection & 128:  # USE_TYPO_METRICS
        lh = (os2.sTypoAscender - os2.sTypoDescender + os2.sTypoLineGap) / upm
    else:
        lh = (hhea.ascent - hhea.descent + hhea.lineGap) / upm
    cmap, hmtx = font.getBestCmap(), font["hmtx"]
    adv = {}
    for ch in CHARS:
        g = cmap.get(ord(ch))
        if g:
            adv[ch] = round(hmtx[g][0] / upm, 4)
    asc = (os2.sTypoAscender if os2.fsSelection & 128 else hhea.ascent) / upm
    out[name] = {"lineHeight": round(lh, 4), "ascent": round(asc, 4), "capHeight": round(getattr(os2, "sCapHeight", 0) / upm, 4), "advance": adv, "fallback": round(sum(adv.values()) / len(adv), 4)}
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), "font-metrics.json")
with open(dst, "w") as f:
    json.dump(out, f, indent=1, ensure_ascii=False)
print("wrote", dst)
