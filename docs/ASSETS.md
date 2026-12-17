# Stickers, faces and licences

Rules of 16 Dec 2026.

## Faces of real people

A real person's face may be used only when the picture is one of:
- **public domain** (for example an 1850s daguerreotype, or a US federal government work), checked on the file's own page;
- **a Wikimedia Commons file whose licence allows reuse and changes**: CC0, CC BY or CC BY-SA, with the author credited;
- **our own** photo or drawing, or one we have **written permission** for.

Never a random download from the internet, a news photo, a stock photo without a licence for this use, or anything marked NC (non-commercial), ND (no derivatives) or editorial only. If the licence is unclear, do not use it.

Every real face is turned into a flat cut-paper sticker. The photo itself never appears in a reel. That keeps the one look, and it keeps the picture honest: a paper portrait, not a fake photo.

Generic figures (like `gentleman`) are drawings, not portraits. Do not caption a generic figure as a real person.

## Licence record

Every sticker has a record in `assets/cutouts.json`:

```json
"vanburen_brady": { "license": "public-domain", "source": "https://commons.wikimedia.org/wiki/File:...", "author": "Mathew Brady (studio), c. 1855-58", "note": "cropped to head and shoulders", "made": "scripts/cutout-photo.py (...)", "added": "2026-12-16" }
```

Allowed `license` values: `own`, `public-domain`, `cc0`, `cc-by`, `cc-by-sa`, `permission` (with a note saying who allowed it and when), `ai-generated` (with a note naming the tool, the date and the prompt file, for example `tool: <generator>, 2026-12-17, prompt: assets/prompts/<name>.txt`; see docs/IMAGE-PROMPTS.md). `npm run check` fails when a script uses a sticker with no record or another licence, or when its cut-paper file is missing. CC BY and CC BY-SA need a credit line in the video description, taken from `author` and `source`.

## Pipeline

`public/cutouts/<name>.png` is the keyed source (transparent background, cream sticker rim). `public/cutouts-cutpaper-art/<name>.png` is the flat cut-paper version that reels show. Scripts always name the source, `cutouts/<name>.png`; the `Cutout` component swaps in the cut-paper file.

| input | command |
|---|---|
| our own drawing (demo set) | `npm run textures` draws `assets/green/*.png`, keys them to `public/cutouts/`; `python3 scripts/make-cutpaper-stickers.py` makes the cut-paper set |
| any picture on solid green | `.venv-cutout/bin/python3 scripts/cutout-photo.py in.png name --mask green --license own --source "..."` |
| PNG that already has transparency | same, `--mask alpha` (auto detects it) |
| a photo with a background | same, background removed by rembg (`--mask rembg`, default model `u2net_human_seg` for people; try `--model isnet-general-use` for objects) |
| example, the Van Buren sticker | `.venv-cutout/bin/python3 scripts/cutout-photo.py assets/originals/vanburen_brady.jpg vanburen_brady --crop 0,0,1,0.55 --license public-domain --source "https://commons.wikimedia.org/wiki/File:Martin_Van_Buren_by_Mathew_Brady_c1855-58.jpg" --author "Mathew Brady (studio), c. 1855-58"` |

`cutout-photo.py` refuses a missing or disallowed licence, writes both PNGs and the licence record, and prints the name to use in script.json. One-time setup for the photo path: `bash scripts/setup-cutout.sh` (a separate `.venv-cutout`, about 650 MB with OpenCV, a 176 MB rembg model in `~/.rembg` and the 230 KB YuNet face model in `models/`, all outside git).

How the cut-paper version is made:
- **The seven demo drawings** have hand-tuned piece maps in `scripts/make-cutpaper-stickers.py`.
- **Faces (portrait mode, `scripts/cutpaper_portrait.py`)**: when `cutout-photo.py` finds a face (YuNet detector, OpenCV), the picture is not posterized. It is rebuilt from paper: a slate teal coat, light cream shirt and collar, ink cravat, light grey hair and whiskers from the bright tones round the head, a skin-paper face and crown with a darker skin shadow side, and cut features placed on the detected landmarks (brows, ink-dot eyes, nose shade and nostrils, a lip strip). The face reads like the hand-made gentleman, and it is still that person's head shape, hair and clothes. `--portrait off` skips it.
- **Everything else** goes through `stylize_generic`: colour clusters matched to the nearest house paper, or brightness bands for black-and-white pictures. Good for objects, bad for faces, which is why faces get portrait mode.
- Crop a portrait to head and shoulders (`--crop 0,0,1,0.55`). Keep the downloaded original in `assets/originals/` so the sticker can be cut again.
- `npm run stickers` re-cuts only drawings; stickers made by `cutout-photo.py` are skipped (re-run `cutout-photo.py` with the original from `assets/originals/`).
- Always look at the still before using a new face in a scene. If the face is not clearly readable, do not use it.

Example: `vanburen_brady` (Martin Van Buren, Mathew Brady studio, c. 1855-58, public domain, Wikimedia Commons), cut in portrait mode from `assets/originals/vanburen_brady.jpg`. Used in ok2 scene `lost`.

Own drawings for the `at` reel: `scripts/make-at-stickers.py` draws `assets/green/at_keycap.png`, `at_terminal.png` and `at_envelope.png` on green, then each is cut with `.venv-cutout/bin/python3 scripts/cutout-photo.py assets/green/<name>.png <name> --mask green --portrait off --license own --source "own drawing, scripts/make-at-stickers.py"`.

## AI generated pictures

Prompts for AI image generators, when to use them instead of the code paths, what is forbidden, and the steps after generation are in docs/IMAGE-PROMPTS.md. An AI image is saved on green in `assets/green/`, cut with `cutout-photo.py --mask green --portrait off --license ai-generated`, and its prompt is kept in `assets/prompts/`. Never generate a real person's face.

## Other assets
Textures, sound effects, music and the demo drawings are generated by scripts in this repo. Maps come from us-atlas (ISC) and world-atlas (Natural Earth, public domain). Fonts are Google Fonts under the OFL. Details: docs/SOURCES.md and the README credits.

## Placement

Keep every sticker inside the 1080x1920 frame and clear of the headline chips. `npm run check` warns when a sticker's box (x, y, w and the PNG's own height) hangs off the frame.

Optional `"subject": [x0, y0, x1, y1]` in the licence record marks the part of the sticker a stamp must never cover, as fractions of the image (at_keycap: the @ glyph, `[0.23, 0.13, 0.77, 0.66]`). Add it when one part carries the meaning, such as a glyph, a face or a date, and leave it out when the whole sticker is the picture. `npm run layout` then flags any stamp that covers more than 5% of it, from the slam peak to the end of the scene.
