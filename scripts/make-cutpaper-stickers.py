#!/usr/bin/env python3
"""Cut-paper collage stickers for kertas-kolase.

Reads the original sticker art in public/cutouts/*.png, splits each
into flat colour regions, and redraws them as flat construction-paper pieces: muted retro palette, fine fibre grain,
thin lighter cut rims and soft shadows between pieces. Output: public/cutouts-cutpaper-art/<name>.png, same size.
public/cutouts is never written. The seven demo drawings have hand-tuned piece maps; every other file (a photo cut-out,
a new drawing) goes through stylize_generic, which posterizes it into flat paper pieces in the house palette.
Photos come in through scripts/cutout-photo.py, which also records the licence (docs/ASSETS.md).
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(os.path.dirname(HERE), "public")  # textures and cutouts live under public/
import numpy as np
from PIL import Image
from scipy import ndimage

def trace(mask):
    """Moore boundary tracing of the outer contour of a binary mask (largest component assumed). Returns list of (x,y)."""
    m = np.pad(mask, 1)
    ys, xs = np.where(m)
    i = np.lexsort((xs, ys))[0]
    start = (ys[i], xs[i])
    nb = [(-1,0),(-1,1),(0,1),(1,1),(1,0),(1,-1),(0,-1),(-1,-1)]  # N NE E SE S SW W NW (clockwise)
    contour = [start]
    cur = start
    # backtrack direction: came from west
    bdir = 6
    prev = None
    for _ in range(10_000_000):
        found = False
        for k in range(8):
            d = (bdir + 1 + k) % 8  # start searching clockwise from next after backtrack
            ny, nx = cur[0] + nb[d][0], cur[1] + nb[d][1]
            if m[ny, nx]:
                # backtrack = direction opposite to d, from new pixel? standard: bdir = (d + 4) ...
                bdir = (d + 4 + 1) % 8
                prev = cur
                cur = (ny, nx)
                found = True
                break
        if not found:
            break
        if cur == start and prev == contour[1] if len(contour) > 1 else False:
            break
        contour.append(cur)
        if len(contour) > 2 and cur == start:
            break
    return [(x - 1, y - 1) for y, x in contour]

def rdp(pts, eps):
    if len(pts) < 3: return pts
    p = np.array(pts, float)
    def rec(a, b):
        if b - a < 2: return []
        s, e = p[a], p[b]
        d = e - s; L = np.hypot(*d)
        seg = p[a+1:b]
        if L < 1e-9:
            dist = np.hypot(*(seg - s).T)
        else:
            dist = np.abs(d[0] * (seg[:,1] - s[1]) - d[1] * (seg[:,0] - s[0])) / L
        k = np.argmax(dist)
        if dist[k] > eps:
            k = a + 1 + k
            return rec(a, k) + [k] + rec(k, b)
        return []
    idx = [0] + rec(0, len(p) - 1) + [len(p) - 1]
    return [pts[i] for i in idx]

def outer_contour(mask, eps=2.0, close=2):
    m = ndimage.binary_fill_holes(mask)
    if close: m = ndimage.binary_closing(m, iterations=close)
    lab, n = ndimage.label(m)
    if n > 1:
        sz = ndimage.sum(m, lab, range(1, n+1)); m = lab == (np.argmax(sz) + 1)
    c = trace(m)
    # split closed loop at farthest point to run open RDP robustly
    p = np.array(c)
    k = np.argmax(np.hypot(*(p - p[0]).T))
    a = rdp(c[:k+1], eps); b = rdp(c[k:] + [c[0]], eps)
    return a[:-1] + b[:-1], m

# ---- drawing helpers ----
CP=dict(blue=(85,111,134), blueLight=(120,146,163), cream=(231,214,188), creamLight=(241,230,210),
        sage=(143,151,126), khaki=(163,146,106), teal=(68,100,107), tealMid=(91,122,124), coral=(201,87,60), ink=(29,42,51),
        mustard=(221,190,104), skin=(208,172,143), hair=(172,164,150), slate=(124,138,150))
FIB=np.asarray(Image.open(f"{ROOT}/textures/cutpaper-fibre.png").convert("L")).astype(float)

def fibre_for(H,W,ox=0,oy=0):
    t=np.tile(FIB,(H//1024+2,W//1024+2))[oy:oy+H, ox:ox+W]
    return t

def apply_fibre(rgb, strength=0.55):
    H,W=rgb.shape[:2]
    f=fibre_for(H,W)/255.0
    base=rgb/255.0
    ov=np.where(base<0.5, 2*base*f[...,None], 1-2*(1-base)*(1-f[...,None]))
    out=base*(1-strength)+ov*strength
    return out*255

def hexc(c): return np.array(c,float)

def split_border(A, thick=20):
    rgb=A[...,:3]; a=A[...,3]; op=a>128
    mx=rgb.max(-1); mn=rgb.min(-1)
    light=(mn>170)&((mx-mn)<60)
    borderzone=ndimage.distance_transform_edt(op)<thick
    lab,k=ndimage.label(light&op)
    edge=set(np.unique(lab[borderzone&light&op]).tolist())-{0}
    border=np.isin(lab,list(edge))
    return op, border

def clean(m, minpx=60, close=1):
    if close: m=ndimage.binary_closing(m, iterations=close)
    m=ndimage.binary_opening(m, iterations=1)
    lab,n=ndimage.label(m)
    if n==0: return m
    sz=ndimage.sum(m,lab,range(1,n+1))
    keep=[i+1 for i,s in enumerate(sz) if s>=minpx]
    return np.isin(lab,keep)

def poly_mask(shape, pts, ss=3):
    H,W=shape
    im=Image.new("L",(W*ss,H*ss),0)
    ImageDraw.Draw(im).polygon([(x*ss,y*ss) for x,y in pts], fill=255)
    return np.asarray(im.resize((W,H), Image.LANCZOS)).astype(float)/255

def wobble_poly(pts, amp=1.6, seed=1, step=38):
    """subdivide long edges and nudge points slightly: scissor-cut irregularity"""
    rng=np.random.default_rng(seed)
    out=[]
    n=len(pts)
    for i in range(n):
        x0,y0=pts[i]; x1,y1=pts[(i+1)%n]
        L=np.hypot(x1-x0,y1-y0)
        k=max(1,int(L/step))
        for j in range(k):
            t=j/k
            out.append((x0+(x1-x0)*t, y0+(y1-y0)*t))
    out=np.array(out,float)
    out+= rng.normal(0,amp,out.shape)
    return [tuple(p) for p in out]

def pieces_from_mask(mask, eps=2.2, minpx=80, amp=1.4, seed=1, holes=False):
    """Return list of alpha arrays (float 0..1), one per connected component, polygonised."""
    lab,n=ndimage.label(mask)
    res=[]
    for i in range(1,n+1):
        comp=lab==i
        if comp.sum()<minpx: continue
        c,_=outer_contour(comp, eps)
        c=wobble_poly(c, amp, seed+i)
        a=poly_mask(mask.shape, c)
        if holes:
            filled=ndimage.binary_fill_holes(comp)
            hole=filled&~ndimage.binary_fill_holes(comp) 
        res.append(a)
    return res

def over(dst_rgb, dst_a, src_rgb, src_a):
    a = src_a + dst_a * (1 - src_a)
    rgb = (src_rgb * src_a[..., None] + dst_rgb * dst_a[..., None] * (1 - src_a[..., None])) / np.maximum(a[..., None], 1e-6)
    return rgb, a

def shadow_of(alpha, dx=5, dy=9, blur=7, strength=0.38):
    sh = ndimage.shift(alpha, (dy, dx), order=1, mode="constant")
    return ndimage.gaussian_filter(sh, blur) * strength

def rim_of(alpha, px=3):
    m = alpha > 0.5
    inner = ndimage.binary_erosion(m, iterations=px)
    rim = (m & ~inner).astype(float)
    return ndimage.gaussian_filter(rim, 0.6)

class Canvas:
    def __init__(s, H, W):
        s.rgb = np.zeros((H, W, 3)); s.a = np.zeros((H, W)); s.H = H; s.W = W
    def piece(s, mask, color, shadow=True, rim=True, soft=1.0, fibre=0.6):
        al = mask.astype(float)
        if soft: al = ndimage.gaussian_filter(al, soft)
        al = np.clip((al - 0.35) / 0.3, 0, 1)
        if shadow and s.a.max() > 0:
            sh = shadow_of(al)
            s.rgb = s.rgb * (1 - sh[..., None] * s.a[..., None])
        col = np.ones((s.H, s.W, 3)) * np.array(color, float)
        if rim:
            r = rim_of(al, 3)
            light = np.clip(np.array(color, float) * 0.55 + np.array(CP["creamLight"], float) * 0.45 + 18, 0, 255)
            col = col * (1 - r[..., None] * 0.8) + light * r[..., None] * 0.8
        col = apply_fibre(col, fibre)
        s.rgb, s.a = over(s.rgb, s.a, col, al)
    def image(s):
        return Image.fromarray(np.dstack([np.clip(s.rgb, 0, 255), np.clip(s.a * 255, 0, 255)]).astype(np.uint8), "RGBA")

def load(n):
    return np.asarray(Image.open(os.path.join(ROOT, "cutouts", n + ".png")).convert("RGBA")).astype(int)

def lum(rgb): return rgb.mean(-1)
def sat(rgb): return rgb.max(-1) - rgb.min(-1)

def big(m, minpx):
    lab, n = ndimage.label(m)
    if n == 0: return m
    sz = ndimage.sum(m, lab, range(1, n + 1))
    return np.isin(lab, [i + 1 for i, v in enumerate(sz) if v >= minpx])
# ---- generic path: any sticker without a hand-tuned branch above (photos, new drawings) ----
PALETTE = ["ink", "teal", "blue", "blueLight", "sage", "khaki", "coral", "mustard", "skin", "hair", "cream"]

def kmeans(X, k, iters=12, seed=3):
    rng = np.random.default_rng(seed)
    C = X[rng.choice(len(X), k, replace=False)].astype(float)
    for _ in range(iters):
        d = ((X[:, None, :] - C[None]) ** 2).sum(-1)
        lab = d.argmin(1)
        for j in range(k):
            if (lab == j).any(): C[j] = X[lab == j].mean(0)
    return C, lab

def nearest_paper(c):
    """closest palette paper to an rgb colour (weighted rgb distance, luminance counts most)"""
    best, bd = None, 1e18
    for n in PALETTE:
        p = np.array(CP[n], float)
        d = 2 * (p[0] - c[0]) ** 2 + 4 * (p[1] - c[1]) ** 2 + 3 * (p[2] - c[2]) ** 2
        if d < bd: best, bd = n, d
    return best

TONE_RAMP = ("ink", "teal", "skin", "cream")
TONE_CUTS = (0.07, 0.42, 0.72)  # normalised brightness where one paper ends and the next starts

def stylize_generic(A, k=9, minpx=None, tones=None):
    """Posterize any RGBA cut-out into k flat construction-paper pieces in the house palette.
    The opaque area becomes a cream backing piece (the white sticker rim of a real cut-out), every colour cluster
    becomes one paper piece with a cut rim and shadow, biggest pieces first. Faces end up as flat paper shapes,
    never photographic."""
    H, W = A.shape[:2]; rgb = A[..., :3].astype(float); op = A[..., 3] > 128
    minpx = minpx or max(40, int(op.sum() * 0.002))
    # tones=None: decide from the picture (low colour = photo tonal cut); True/False forces it
    photo = A.shape[0] * A.shape[1] > 0 and (sat(rgb)[op].mean() < 22 if tones is None else tones)
    small = ndimage.median_filter(rgb, size=(7, 7, 1) if photo else (5, 5, 1))
    if photo:
        # black-and-white or washed-out photo: cut it by brightness bands instead of colour, dark to light,
        # into a fixed tonal ramp of papers. Mid-light tones become skin paper, so faces stay readable.
        L = ndimage.gaussian_filter(small.mean(-1), 2.0)
        ramp = TONE_RAMP
        lo, hi = np.percentile(L[op], [2, 98])
        Ln = np.clip((L - lo) / max(hi - lo, 1), 0, 1)
        lab = np.digitize(Ln, TONE_CUTS)
        names = list(ramp)
    else:
        X = small[op]
        if len(X) > 60000: X = X[np.random.default_rng(1).choice(len(X), 60000, replace=False)]
        C, _ = kmeans(X, k)
        d = ((small[..., None, :] - C[None, None]) ** 2).sum(-1); lab = d.argmin(-1)
        names = [nearest_paper(c) for c in C]
    # clusters that land on the same paper become one piece; then a majority vote over a blur
    # removes speckle, so every region reads as one cut shape
    uniq = sorted(set(names), key=names.index)
    votes = np.stack([ndimage.gaussian_filter(np.isin(lab, [j for j, n in enumerate(names) if n == u]).astype(float), 3.0 if photo else 2.5) for u in uniq], -1)
    paper = votes.argmax(-1)
    cv = Canvas(H, W)
    cv.piece(op, CP["cream"], shadow=False)
    inner = ndimage.binary_erosion(op, iterations=6)
    order = sorted(range(len(uniq)), key=lambda j: -int(((paper == j) & inner).sum()))
    used = {}
    for j in order:
        m = (paper == j) & inner
        m = big(ndimage.binary_opening(m, iterations=1), minpx)
        if not m.any(): continue
        used[uniq[j]] = int(m.sum())
        cv.piece(m, CP[uniq[j]], rim=m.sum() > minpx * 4)
    if photo:
        # fine dark lines (eyes, brows, mouth, buttons) on the light papers, cut as small ink pieces on top
        Lf = ndimage.gaussian_filter(rgb.mean(-1), 1.2)
        local = Lf - ndimage.gaussian_filter(Lf, 9)
        light = np.isin(paper, [uniq.index(n) for n in ("skin", "cream") if n in uniq])
        feat = big(ndimage.binary_opening(light & inner & (local < -0.09 * max(hi - lo, 1)), iterations=1), max(12, minpx // 8))
        if feat.any(): cv.piece(feat, CP["ink"], shadow=False, rim=False, soft=0.7); used["ink lines"] = int(feat.sum())
    return cv.image(), used

# hand-tuned pieces for the demo drawings made by scripts/make-cutouts.py; anything else goes through stylize_generic
HAND = ("dress_long", "dress_sleeveless", "gentleman", "razor", "button", "magazine", "newspaper")

def build_sticker(n, generic=False):
    if generic or n not in HAND:
        return stylize_generic(load(n))[0]
    A = load(n); H, W = A.shape[:2]; rgb = A[..., :3]
    op, border = split_border(A); inner = op & ~border
    L = lum(rgb); S = sat(rgb); R, G, B = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    creamish = (rgb.min(-1) > 170) & (S < 62)
    red = (R > 120) & (R - G > 60) & (R - B > 60)
    dark = (L < 105) & ~red
    yy, xx = np.mgrid[0:H, 0:W]
    cv = Canvas(H, W)
    if n in ("dress_long", "dress_sleeveless"):
        dress = inner & ~creamish
        # hanger outline strokes: grey lines above the dress, fold them into the cream hanger
        dress_rows = np.where((inner & ~creamish & (yy > 200)).sum(1) > 40)[0]
        top = dress_rows.min()
        dress = dress & (yy >= top - 4)
        light = inner & creamish
        cv.piece(op, CP["cream"], shadow=False)
        cv.piece(big(dress, 300), CP["teal"] if n == "dress_long" else CP["coral"])
        cv.piece(big(light, 60), CP["creamLight"])
    elif n == "gentleman":
        cv.piece(op, CP["cream"], shadow=False)
        rest = inner & ~creamish & ~red & ~dark
        # side whiskers: grey hair at the sides of the face
        face = big(rest, 400)
        skin = face & (R - B > 38)
        whisk = face & ~skin
        coat = inner & dark
        # hat crown + brim is the dark blob above y ~ 285 but includes hair; separate by rows
        hat = coat & (yy < 286)
        body = coat & (yy >= 286)
        cv.piece(big(body, 300), CP["teal"])
        cv.piece(big(whisk, 200), CP["hair"], rim=False)
        cv.piece(big(skin, 300), CP["skin"])
        # facial features: dark small bits in the face zone, mouth
        feat = inner & dark & (yy > 286) & (yy < 530)
        cv.piece(big(feat, 60, ), CP["ink"], shadow=False, rim=False)
        mouth = inner & red & (yy > 440) & (yy < 530)
        cv.piece(big(mouth, 50), (170, 96, 80), shadow=False, rim=False)
        cv.piece(big(inner & creamish, 60), CP["creamLight"])  # collar + shirt
        cv.piece(big(inner & red & (yy >= 530), 100), CP["coral"], rim=False)  # cravat
        cv.piece(big(hat, 300), CP["ink"])
        cv.piece(big(inner & red & (yy < 286), 100), CP["coral"], rim=False)  # hat band
    elif n == "razor":
        cv.piece(op, CP["cream"], shadow=False)
        head_zone = yy < 128
        metal = inner & head_zone
        cv.piece(big(metal, 200), CP["slate"])
        slots = inner & dark & head_zone
        cv.piece(big(slots, 20), CP["ink"], shadow=False, rim=False)
        handle = inner & ~head_zone & ~dark & (yy < 846)
        cv.piece(big(handle, 300), CP["khaki"])
        grip = inner & dark & ~head_zone & (yy < 834)
        cv.piece(big(grip, 100), (124, 106, 72), shadow=False, rim=False)
        knob = inner & dark & (yy >= 834)
        cv.piece(big(knob, 100), (124, 106, 72), rim=False)
    elif n == "button":
        cv.piece(op, CP["cream"], shadow=False)
        rr = np.hypot(yy - (H - 1) / 2, xx - (W - 1) / 2)
        cv.piece(big(inner & creamish & (rr < W * 0.40), 200), CP["creamLight"], shadow=False, rim=False)
        cv.piece(big(inner & red & (rr > W * 0.36), 200), CP["coral"])
        ring_line = inner & dark & (rr > W * 0.30) & (rr < W * 0.37)
        cv.piece(big(ring_line, 200), CP["ink"], shadow=False, rim=False)
        cv.piece(big(inner & dark & (rr <= W * 0.30), 200), CP["ink"], shadow=False, rim=False)
        cv.piece(big(inner & red & (rr <= W * 0.36), 100), CP["coral"], shadow=False, rim=False)
    elif n in ("magazine", "newspaper"):
        cv.piece(op, CP["cream"], shadow=False)
        page_inset = ndimage.binary_erosion(op, iterations=26)
        if n == "magazine":
            yellow = inner & (R > 200) & (G > 170) & (B < 140)
            header = inner & dark & (yy < 200)
            cv.piece(big(header, 500), CP["ink"])
            letters = inner & creamish & (yy < 200)
            cv.piece(big(letters, 60), CP["creamLight"], shadow=False, rim=False)
            monthly = yellow & (yy < 200)
            cv.piece(big(monthly, 30), CP["mustard"], shadow=False, rim=False)
            cv.piece(big(yellow & (yy >= 200), 500), CP["mustard"])
            cv.piece(big(inner & red, 50), CP["coral"])
            collar = inner & creamish & (yy >= 200) & (yy < 400)
            cv.piece(big(collar, 60), CP["creamLight"], shadow=False, rim=False)
            txt = inner & (L < 150) & ~dark & (yy > 680) | (inner & dark & (yy > 200))
            cv.piece(big(inner & dark & (yy > 200), 30), CP["ink"], shadow=False, rim=False)
            sub = inner & (L >= 105) & (L < 165) & (S < 60) & (yy > 680)
            cv.piece(big(sub, 30), (92, 84, 66), shadow=False, rim=False)
        else:
            photo = inner & (L >= 105) & (L < 170) & (xx < 320) & (yy > 220) & (yy < 445)
            cv.piece(big(photo, 500), CP["sage"])
            lines = inner & (L >= 100) & ~photo & (yy > 170)
            cv.piece(big(lines, 40), (74, 80, 86), shadow=False, rim=False)
            txt = inner & dark
            cv.piece(big(txt, 30), CP["ink"], shadow=False, rim=False)
    return cv.image()


if __name__ == "__main__":
    # usage: make-cutpaper-stickers.py [name ...] [--generic] [--out DIR]
    #   names default to every public/cutouts/*.png. --generic forces the generic stylizer (to preview it on a demo drawing).
    args = sys.argv[1:]
    generic = "--generic" in args
    out = os.path.join(ROOT, "cutouts-cutpaper-art")
    if "--out" in args: out = os.path.abspath(os.path.join(os.path.dirname(HERE), args[args.index("--out") + 1])); args = [a for a in args if a not in ("--out", out)]
    names = [a for a in args if not a.startswith("--") and not os.path.isabs(a) and "/" not in a] or [f[:-4] for f in sorted(os.listdir(os.path.join(ROOT, "cutouts"))) if f.endswith(".png")]
    os.makedirs(out, exist_ok=True)
    # stickers made from pictures by cutout-photo.py (portrait cuts) are re-cut by that script, not here; skip them unless named
    import json
    reg_path = os.path.join(os.path.dirname(ROOT), "assets", "cutouts.json")
    reg = json.load(open(reg_path)) if os.path.exists(reg_path) else {}
    named = [a for a in args if not a.startswith("--")]
    for n in [n for n in names if n not in named and str(reg.get(n, {}).get("made", "")).startswith("scripts/cutout-photo.py")]:
        print(n, "skipped: made by scripts/cutout-photo.py, re-cut it with that script (docs/ASSETS.md)")
    names = [n for n in names if n in named or not str(reg.get(n, {}).get("made", "")).startswith("scripts/cutout-photo.py")]
    for n in names:
        build_sticker(n, generic).save(os.path.join(out, f"{n}.png")); print(n, "generic" if generic or n not in HAND else "hand-tuned")
