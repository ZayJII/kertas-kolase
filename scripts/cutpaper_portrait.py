#!/usr/bin/env python3
"""Portrait mode for photo stickers: a real face cut as flat paper that stays recognisable.

Used by scripts/cutout-photo.py when a face is found (YuNet face detector, OpenCV, model in models/, MIT licence).
Layers, back to front, each one a construction-paper piece with a cut rim, fibre and a soft shadow:
  cream sticker backing > coat (slate teal) > shirt and collar (light cream) > cravat (ink)
  > hair and whiskers (grey paper, from the bright tones around the face) > face (skin paper, the cheek on its shadow side darker)
  > cut features placed on the detected landmarks: brows, eyes, nose shade and nostrils, mouth.
The features are drawn shapes, not photo pixels, so the face reads like the hand-made gentleman sticker.
"""
import os, sys, importlib
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE)
mk = importlib.import_module("make-cutpaper-stickers")
CP, Canvas, big = mk.CP, mk.Canvas, mk.big
MODEL = os.path.join(REPO, "models", "face_detection_yunet_2023mar.onnx")
MODEL_URL = "https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx"
SKIN_SHADE = (178, 136, 110)
HAIR_LIGHT = (204, 199, 188)  # white hair and whiskers; CP hair grey reads as a hood
LIP = (166, 92, 76)

def detect_face(rgba):
    """Largest face as dict(box=(x,y,w,h), eyes=[(x,y),(x,y)], nose=(x,y), mouth=[(x,y),(x,y)]) or None."""
    import cv2
    if not os.path.exists(MODEL):
        import urllib.request
        os.makedirs(os.path.dirname(MODEL), exist_ok=True); urllib.request.urlretrieve(MODEL_URL, MODEL)
    a = rgba[..., 3:4] / 255.0
    rgb = (rgba[..., :3] * a + 128 * (1 - a)).astype(np.uint8)[:, :, ::-1].copy()
    h, w = rgb.shape[:2]
    det = cv2.FaceDetectorYN.create(MODEL, "", (w, h), 0.6)
    n, f = det.detect(rgb)
    if f is None or len(f) == 0: return None
    f = max(f, key=lambda r: r[2] * r[3])
    p = [(float(f[i]), float(f[i + 1])) for i in range(4, 14, 2)]
    return dict(box=tuple(float(v) for v in f[:4]), eyes=sorted(p[:2]), nose=p[2], mouth=sorted(p[3:5]))

def shape(H, W, draw_fn, ss=3):
    im = Image.new("L", (W * ss, H * ss), 0); d = ImageDraw.Draw(im); draw_fn(d, ss)
    return np.asarray(im.resize((W, H), Image.LANCZOS)).astype(float) / 255 > 0.5

def smooth(m, s):
    return ndimage.gaussian_filter(m.astype(float), s) > 0.5

def stylize_portrait(A, face, outline=16):
    H, W = A.shape[:2]
    rgb = A[..., :3].astype(float); op = A[..., 3] > 128
    inner = ndimage.binary_erosion(op, iterations=outline + 2)
    L = ndimage.gaussian_filter(ndimage.median_filter(rgb.mean(-1), 5), 1.5)
    lo, hi = np.percentile(L[inner], [2, 98]); Ln = np.clip((L - lo) / max(hi - lo, 1), 0, 1)
    x, y, w, h = face["box"]; cx, cy = x + w / 2, y + h / 2
    (ex1, ey1), (ex2, ey2) = face["eyes"]; nx, ny = face["nose"]; (mx1, my1), (mx2, my2) = face["mouth"]
    yy, xx = np.mgrid[0:H, 0:W]
    eye_d = max(ex2 - ex1, 1)
    # face oval from the landmarks: eyes near the top third, chin a bit below the box
    fcx, fcy = (ex1 + ex2) / 2, (ey1 + ey2) / 2 + h * 0.16
    rx, ry = w * 0.52, h * 0.58
    oval = ((xx - fcx) / rx) ** 2 + ((yy - fcy) / ry) ** 2 <= 1
    chin = fcy + ry
    head_zone = (yy < chin + h * 0.05) & (((xx - fcx) / (w * 1.25)) ** 2 + ((yy - fcy) / (h * 1.15)) ** 2 <= 1)
    cv = Canvas(H, W)
    cv.piece(op, CP["cream"], shadow=False)
    body = inner & ~head_zone
    # coat: the dark part of the body, one big teal piece, deep folds in ink
    coat = smooth(body & (Ln < 0.55), 5)
    cv.piece(big(coat, 400), CP["teal"])
    # shirt and collar: bright cloth under the chin
    shirt = smooth(body & (Ln > 0.62) & (yy > chin - h * 0.1), 3)
    cv.piece(big(shirt, 150), CP["creamLight"])
    # cravat: dark band right under the chin, centred on the face
    crav = smooth(inner & (Ln < 0.22) & (yy > chin - h * 0.08) & (yy < chin + h * 0.38) & (np.abs(xx - fcx) < w * 0.55), 3)
    cv.piece(big(crav, 150), CP["ink"])
    # hair and whiskers: light tones around the face, outside the oval
    # the crown above the face oval counts as face (a bald dome reads as skin; hair at the sides stays hair)
    eye_y = (ey1 + ey2) / 2
    dome = (yy < eye_y) & (((xx - fcx) / (w * 0.60)) ** 2 + ((yy - eye_y) / (h * 0.95)) ** 2 <= 1) & (Ln > 0.30)
    face_shape = smooth((oval | dome) & inner, 4)
    face_shape = ndimage.binary_fill_holes(face_shape)
    hair = smooth(inner & head_zone & ~face_shape & (Ln > 0.40), 3.5)
    hair = ndimage.binary_fill_holes(hair) & ~face_shape
    cv.piece(big(hair, 200), HAIR_LIGHT)
    # face: skin paper on the face shape (only where the person is), shadow side a darker skin
    skin = face_shape
    cv.piece(skin, CP["skin"])
    # shadow side: only the cheek on the darker side, above the mouth line (a shadow on the jaw reads as a beard)
    upper = yy < (my1 + my2) / 2 - eye_d * 0.05
    shade = smooth(skin & upper & (Ln < 0.30), 9) & ndimage.binary_erosion(skin, iterations=10)
    cv.piece(big(shade, 400), SKIN_SHADE, rim=False)
    # features, cut on the landmarks
    def feat(draw_fn, color, soft=0.6):
        m = shape(H, W, draw_fn); cv.piece(m, color, shadow=False, rim=False, soft=soft)
    ew, eh = eye_d * 0.26, eye_d * 0.11
    for (ex, ey), side in (((ex1, ey1), -1), ((ex2, ey2), 1)):
        # brow: a thin tilted strip above the eye
        bx0, bx1 = ex - ew * 1.15, ex + ew * 1.15; by = ey - eye_d * 0.30
        tilt = -eye_d * 0.025 * side  # outer end a touch lower: calm, not angry
        feat(lambda d, s, bx0=bx0, bx1=bx1, by=by, tilt=tilt: d.polygon([(bx0 * s, (by + tilt) * s), (bx1 * s, (by - tilt) * s), (bx1 * s, (by - tilt + eye_d * 0.055) * s), (bx0 * s, (by + tilt + eye_d * 0.055) * s)], fill=255), CP["ink"])
        # eye: an ink dot, like the hand-made stickers
        feat(lambda d, s, ex=ex, ey=ey: d.ellipse([(ex - eh * 1.15) * s, (ey - eh * 1.15) * s, (ex + eh * 1.15) * s, (ey + eh * 1.15) * s], fill=255), CP["ink"])
    # nose: a shade wedge from the brow line down to the tip, then two nostrils
    top = (ey1 + ey2) / 2 + eye_d * 0.05; sidex = 1 if nx >= (ex1 + ex2) / 2 else -1
    feat(lambda d, s: d.polygon([((nx - eye_d * 0.04 * sidex) * s, top * s), ((nx + eye_d * 0.10 * sidex) * s, (ny + eye_d * 0.02) * s), ((nx - eye_d * 0.12 * sidex) * s, (ny + eye_d * 0.06) * s)], fill=255), SKIN_SHADE)
    for k in (-1, 1):
        feat(lambda d, s, k=k: d.ellipse([(nx + k * eye_d * 0.11 - eye_d * 0.05) * s, (ny + eye_d * 0.05) * s, (nx + k * eye_d * 0.11 + eye_d * 0.05) * s, (ny + eye_d * 0.10) * s], fill=255), CP["ink"])
    # mouth: a thin lip strip between the corners, slightly curved
    mid = ((mx1 + mx2) / 2, (my1 + my2) / 2 + eye_d * 0.03)
    th = eye_d * 0.05
    feat(lambda d, s: d.polygon([(mx1 * s, my1 * s), (mid[0] * s, (mid[1] - th) * s), (mx2 * s, my2 * s), (mid[0] * s, (mid[1] + th * 1.3) * s)], fill=255), LIP)
    return cv.image(), {"mode": "portrait", "face": [round(v) for v in face["box"]]}
