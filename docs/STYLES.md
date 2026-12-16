# The look: digital cut-paper collage

papercutdrop has exactly one look. There is no style field, no variant and no automatic style pick.

## What it looks like
- Background: dusty blue matte construction paper (`textures/cutpaper-blue.png`) with fine fibre grain.
- Depth: stacked cut-paper moon, stars, clouds and hills behind the content (`src/cutpaper/CutPaper.tsx`). No foreground scraps.
- Paper pieces: slightly irregular scissor-cut edges, a thin lighter cut rim, soft drop shadows onto the sheet below, fibre grain on every face.
- Text pieces: cream construction paper; title lines sit on a cream cut-paper strip; word chips are scissor-cut.
- Stickers: flat cut-paper versions in `public/cutouts-cutpaper-art/` (same file names as `public/cutouts/`, which are the source drawings). Make them again with `python3 scripts/make-cutpaper-stickers.py`.
- Maps: cut-paper sheets, slate teal ocean, cream land, cream border, fibre.
- Accents: stamps, pins, map years and routes, list strikes and "gone" labels are coral #C9573C. The list winner card, map tag, chart circle and marker highlights are mustard. The caption chip stays yellow.
- Transitions: two cut-paper sheets (cream, then slate teal) slide off upward between scenes.
- Motion: stop-motion (quantised to 12 or 15 fps), falling and bouncing pieces, small wobble.

## Palette
| name | hex |
|---|---|
| dusty blue | #556F86 (light #7892A3) |
| khaki | #A3926A |
| slate teal | #44646B (mid #5B7A7C) |
| sage green | #8F977E |
| cream | #E7D6BC (light #F1E6D2) |
| coral | #C9573C |
| ink | #1D2A33 |

Layout, fonts, captions, scene structure and timing come from the original pipeline. Narration is Kokoro only.

## Removed looks
These came along in the copy from vox-reels and were removed so nothing mixes with the collage: blueprint (Coret Cetak Biru), the older torn-paper vox look, the older papercut variant, the karton (cardboard) variant, and the adaptive style pick between vox and blueprint (`scripts/style-choose.mjs`).
