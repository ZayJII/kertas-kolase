#!/usr/bin/env python3
"""Turn a photo or picture into a kertas-kolase cut-paper sticker, and record where it came from.

usage (run with the cut-out venv, see scripts/setup-cutout.sh):
  .venv-cutout/bin/python3 scripts/cutout-photo.py <image> <name> --license <id> --source <url or note> [--author "..."]
        [--mask auto|alpha|green|rembg] [--model u2net_human_seg] [--k 9] [--outline 16] [--note "..."]

Writes:
  public/cutouts/<name>.png              the keyed source (transparent background, cream sticker rim)
  public/cutouts-cutpaper-art/<name>.png the flat cut-paper version that reels show (scripts/make-cutpaper-stickers.py, generic path)
  assets/cutouts.json                    one record per sticker: licence, source, author, date, how it was made

Licence ids allowed (docs/ASSETS.md): own, public-domain, cc0, cc-by, cc-by-sa, permission (needs --note saying who allowed it).
Anything else (unknown, a random download, cc-by-nc, cc-by-nd, editorial only) is refused.
Real faces are always turned into flat paper pieces; the photo itself is never shown in a reel.
"""
import os, sys, json, argparse, datetime
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
ALLOWED = ("own", "public-domain", "cc0", "cc-by", "cc-by-sa", "permission")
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
    a = ap.parse_args()
    lic = a.license.lower()
    if lic not in ALLOWED:
        sys.exit("refused: licence '%s' is not allowed. Allowed: %s (docs/ASSETS.md)" % (a.license, ", ".join(ALLOWED)))
    if lic == "permission" and not a.note:
        sys.exit("refused: --license permission needs --note saying who gave permission and when")
    if lic in NEEDS_CREDIT and not a.author:
        sys.exit("refused: %s needs --author for the credit line" % lic)
    if not a.name.replace("_", "").replace("-", "").isalnum():
        sys.exit("name must be letters, digits, _ or -")
    img = Image.open(a.src)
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
    art, used = mk.stylize_generic(np.asarray(keyed.convert("RGBA")).astype(int), k=a.k)
    art_out = os.path.join(REPO, "public", "cutouts-cutpaper-art", a.name + ".png")
    art.save(art_out)
    reg_path = os.path.join(REPO, "assets", "cutouts.json")
    reg = json.load(open(reg_path)) if os.path.exists(reg_path) else {}
    reg[a.name] = {"license": lic, "source": a.source, "author": a.author, "note": a.note,
                   "made": "scripts/cutout-photo.py (" + how + ", generic cut-paper, k=" + str(a.k) + ")",
                   "added": datetime.date.today().isoformat()}
    json.dump(dict(sorted(reg.items())), open(reg_path, "w"), indent=1, ensure_ascii=False); open(reg_path, "a").write("\n")
    print("ok", os.path.relpath(src_out, REPO), os.path.relpath(art_out, REPO), "papers:", ", ".join(used))
    print("use in script.json as: cutouts/" + a.name + ".png")

if __name__ == "__main__":
    main()
