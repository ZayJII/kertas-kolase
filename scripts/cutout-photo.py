#!/usr/bin/env python3
"""Turn a photo or picture into a kertas-kolase cut-paper sticker, and record where it came from.

usage (run with the cut-out venv, see scripts/setup-cutout.sh):
  .venv-cutout/bin/python3 scripts/cutout-photo.py <image> <name> --license <id> --source <url or note> [--author "..."]
        [--mask auto|alpha|green|rembg] [--model u2net_human_seg] [--k 9] [--outline 16] [--note "..."]
        [--crop x0,y0,x1,y1] [--portrait auto|on|off]

  --crop     fractions of the picture to keep before cutting (0,0,1,0.55 = top 55%, head and shoulders)
  --portrait auto (default): when a face is found, cut it with scripts/cutpaper_portrait.py so brows, eyes, nose,
             mouth, hair and coat stay readable. off: the generic cut (fine for objects, bad for faces).

Writes:
  public/cutouts/<name>.png              the keyed source (transparent background, cream sticker rim)
  public/cutouts-cutpaper-art/<name>.png the flat cut-paper version that reels show (scripts/make-cutpaper-stickers.py, generic path)
  assets/cutouts.json                    one record per sticker: licence, source, author, date, how it was made

Licence ids allowed (docs/ASSETS.md): own, public-domain, cc0, cc-by, cc-by-sa, permission (needs --note saying who allowed it),
ai-generated (needs --note naming the tool, the date and the prompt file, docs/IMAGE-PROMPTS.md).
Anything else (unknown, a random download, cc-by-nc, cc-by-nd, editorial only) is refused.
Real faces are always turned into flat paper pieces; the photo itself is never shown in a reel.
"""
import os, sys, json, argparse, datetime
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
ALLOWED = ("own", "public-domain", "cc0", "cc-by", "cc-by-sa", "permission", "ai-generated")
NEEDS_CREDIT = ("cc-by", "cc-by-sa")

def get_mask(img, how, model):
    rgba = img.convert("RGBA"); a = np.asarray(rgba)[..., 3]
    if how == "auto":
        how = "alpha" if (a < 250).mean() > 0.02 else "rembg"
    if how == "alpha":
        return rgba, how
    if how == "green":
        from chromakey import key
        return key(img), how
    from rembg import remove, new_session
    out = remove(img.convert("RGB"), session=new_session(model), post_process_mask=True)
    return out, how + ":" + model

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src"); ap.add_argument("name")
    ap.add_argument("--license", required=True); ap.add_argument("--source", required=True)
    ap.add_argument("--author", default=""); ap.add_argument("--note", default="")
    ap.add_argument("--mask", default="auto", choices=["auto", "alpha", "green", "rembg"])
    ap.add_argument("--model", default="u2net_human_seg"); ap.add_argument("--k", type=int, default=9)
    ap.add_argument("--outline", type=int, default=16)
    ap.add_argument("--crop", default=""); ap.add_argument("--portrait", default="auto", choices=["auto", "on", "off"])
    a = ap.parse_args()
    lic = a.license.lower()
    if lic not in ALLOWED:
        sys.exit("refused: licence '%s' is not allowed. Allowed: %s (docs/ASSETS.md)" % (a.license, ", ".join(ALLOWED)))
    if lic == "permission" and not a.note:
        sys.exit("refused: --license permission needs --note saying who gave permission and when")
    if lic == "ai-generated":
        import re
        n = a.note
        if not (re.search(r"tool\s*:\s*[^,;]+", n, re.I) and re.search(r"\b\d{4}-\d{2}-\d{2}\b", n) and re.search(r"prompt\s*:\s*\S+\.(txt|md)\b", n, re.I)):
            sys.exit("refused: --license ai-generated needs --note naming the tool, the date and the prompt file, e.g. 'tool: <generator>, 2026-12-17, prompt: assets/prompts/%s.txt' (docs/IMAGE-PROMPTS.md)" % a.name)
    if lic in NEEDS_CREDIT and not a.author:
        sys.exit("refused: %s needs --author for the credit line" % lic)
    if not a.name.replace("_", "").replace("-", "").isalnum():
        sys.exit("name must be letters, digits, _ or -")
    src_abs = os.path.abspath(a.src)
    img = Image.open(src_abs)
    if a.crop:
        x0, y0, x1, y1 = [float(v) for v in a.crop.split(",")]
        W0, H0 = img.size; img = img.crop((int(x0 * W0), int(y0 * H0), int(x1 * W0), int(y1 * H0)))
    keyed, how = get_mask(img, a.mask, a.model)
    from chromakey import sticker
    al = np.asarray(keyed)[..., 3]
    if (al > 128).mean() < 0.01:
        sys.exit("mask is empty: try --mask green, --mask rembg or another --model")
    keyed = sticker(keyed, a.outline)
    keyed = keyed.crop(keyed.getbbox())
    src_out = os.path.join(REPO, "public", "cutouts", a.name + ".png")
    keyed.save(src_out)
    import importlib
    mk = importlib.import_module("make-cutpaper-stickers")
    A = np.asarray(keyed.convert("RGBA"))
    face = None
    if a.portrait != "off":
        from cutpaper_portrait import detect_face, stylize_portrait
        face = detect_face(A)
        if a.portrait == "on" and face is None: sys.exit("no face found: use --portrait off, or a sharper, more frontal picture")
    if face:
        art, used = stylize_portrait(A.astype(int), face, outline=a.outline); how += ", portrait cut"
    else:
        art, used = mk.stylize_generic(A.astype(int), k=a.k); how += ", generic cut k=" + str(a.k)
    art_out = os.path.join(REPO, "public", "cutouts-cutpaper-art", a.name + ".png")
    art.save(art_out)
    reg_path = os.path.join(REPO, "assets", "cutouts.json")
    reg = json.load(open(reg_path)) if os.path.exists(reg_path) else {}
    reg[a.name] = {"license": lic, "source": a.source, "author": a.author, "note": a.note,
                   "made": "scripts/cutout-photo.py (" + how + (", crop " + a.crop if a.crop else "") + ")", "original": os.path.relpath(src_abs, REPO) if src_abs.startswith(REPO) else a.src,
                   "added": datetime.date.today().isoformat()}
    json.dump(dict(sorted(reg.items())), open(reg_path, "w"), indent=1, ensure_ascii=False); open(reg_path, "a").write("\n")
    print("ok", os.path.relpath(src_out, REPO), os.path.relpath(art_out, REPO), used)
    print("use in script.json as: cutouts/" + a.name + ".png")

if __name__ == "__main__":
    main()
