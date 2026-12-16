# The look: digital cut-paper collage

kertas-kolase has exactly one look. There is no style field, no variant and no automatic style pick.

## What it looks like
- Background: adaptive. Each scene gets one of six cut-paper backdrops (night, city, desk, hills, interior, map) picked from the scene and the topic. Rules and pieces: docs/BACKDROPS.md. The moon and clouds are only the night backdrop.
- Depth: every backdrop is a stack of cut-paper pieces with shadows that grow with depth, settle-in, parallax and a tiny hand-moved jitter (`src/cutpaper/Backdrops.tsx`). No foreground scraps.
- Paper pieces: slightly irregular scissor-cut edges, a thin lighter cut rim, soft drop shadows onto the sheet below, fibre grain on every face.
- Text pieces: word chips are scissor-cut. Hook title lines sit on a slate teal cut-paper band that runs the full frame width, with a thin coral strip along its lower edge; the title letters are cream. The hook kicker sits on a coral strip.
- Stickers: flat cut-paper versions in `public/cutouts-cutpaper-art/` (same file names as `public/cutouts/`, which are the keyed sources). Make them again with `npm run stickers`. Photos, including real faces, are always cut into paper pieces too, never shown as photos (docs/ASSETS.md).
- Maps: cut-paper sheets, slate teal ocean, cream land, cream border, fibre.
- Accents: stamps, pins, map years and routes, list strikes and "gone" labels are coral #C9573C. The list winner card, map tag, chart circle and marker highlights are mustard. Captions: every word sits on a slate teal chip, the active word on a coral chip, cream letters. Kinetic word chips (outro, text scenes) are slate teal with cream letters, accent words on coral.
- Transitions: two cut-paper sheets (cream, then one in the previous backdrop's base colour) slide off upward between scenes.
- Motion: stop-motion (quantised to 12 or 15 fps), falling and bouncing pieces, small wobble.

## Fonts (chosen 16 Dec 2026, poster condensed)
The user picked option 4, poster condensed, from the font study. Keep these until the user asks for a change.
| role | font |
|---|---|
| titles, captions, kinetic words, map labels, stamps, list letters (`fonts.display`) | Anton |
| typewriter: hook subtitle, clipping body and notes, list quotes (`fonts.typewriter`) | Special Elite |
| newspaper headline (`fonts.serif`) | Playfair Display 900 |
| labels: kicker, list fates, chart labels (`fonts.condensed`) | Oswald 600/700 |

All four are Google Fonts under the SIL Open Font License, loaded with `@remotion/google-fonts` in `src/lib/theme.ts`. Anton replaced Archivo Black. The hook title is drawn at 1.12 times its old size and captions at 97 px, as in the chosen preview.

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
| mustard (winner card, map tag, chart circle) | #DCBD62 |
| marker swipe | #E2C25E |

Layout, fonts, captions, scene structure and timing come from the original pipeline. Narration is Kokoro only.

New pictures from an AI image generator must follow this look. Prompts, palette words and the check against the existing stickers: docs/IMAGE-PROMPTS.md.

## Removed looks
These came along in the copy from vox-reels and were removed so nothing mixes with the collage: blueprint (Coret Cetak Biru), the older torn-paper vox look, the older papercut variant, the karton (cardboard) variant, and the adaptive style pick between vox and blueprint (`scripts/style-choose.mjs`).
