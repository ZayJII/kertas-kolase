# Changelog

## Unreleased (16 Dec 2026)
- Pronunciation rules for Kokoro (scripts/pronounce.py, used by say_local.py): 10x and 10× are spoken "ten times", spelled abbreviations (FBI, USA, O.W., N.G.) are said letter by letter, O.K. stays "okay", and years in a year context, money, percent, ordinals, No. 5, #1, clock times, fractions, units, degrees, decades, roman numerals, titles, vs., e.g. and & are read the natural way. The pronounce map in script.json still wins, names are not guessed, and captions keep one entry per written script word. Scene cache key includes the rules version. Self test: python3 scripts/pronounce.py --self-test. Rules in docs/TTS.md.
- Duration rule: a finished reel is at least 55 seconds and at most 70 seconds, measured from the timeline (scene lead, narration including pauses, and tail), not from word count.
- Fonts, poster condensed (user choice, option 4 of the font study): Anton replaces Archivo Black for titles, captions, kinetic words, map labels and stamps. Special Elite, Playfair Display 900 and Oswald stay. Hook title on a full width slate teal band with a coral strip below, cream letters, coral kicker. Captions on slate teal chips, active word on coral. Kinetic word chips slate teal, accent on coral. Recorded in docs/STYLES.md.

## kertas-kolase 0.2.0 (16 Dec 2026)
- Adaptive backdrops: six cut-paper backdrops (night, city, desk, hills, interior, map) picked per scene from the scene type, its words and the topic, with no repeats back to back. props.backdrop or a top-level backdrop overrides. The moon and clouds are now only the night backdrop. Rules in docs/BACKDROPS.md; npm run check prints the picks and rejects unknown names.
- New paper effects on backdrops: shadows that grow with depth, cut-out holes with their own rim, settle-in at scene start, depth parallax, tiny hand-moved jitter. The sheet wipe uses the previous backdrop's colour.
- Fixed: escaped template strings (\${) in KineticText, Highlight, Torn, Paper and Scraps meant word chips never fell in, the marker swipe never animated, card wobble, grain and vignette were dead. They work now.
- One SVG per backdrop stack instead of one per piece (less Chrome memory).
- Renamed leftovers: Torn to CutCard, TearWipe to SheetWipe; removed tornClip, Scraps, Halftone, the tone system and its off-palette wipe colours, and the unused paper, crumple and halftone textures. /tmp/vox-* scratch files and VOX_* env names are now kertas-kolase / KK_* (VOX_THREADS still read).
- Own node_modules (it was a symlink to vox-reels-dua's).
- BackdropTour composition and npm run demo:backdrops for a quick look at all six.

## kertas-kolase 0.1.0 (16 Dec 2026)
- New local repo, copied from vox-reels branch grok/dua-gaya, commit 1261c1c, on 16 Dec 2026. Own history, no remote. vox-reels stays a separate project.
- One look only: the digital cut-paper collage (dusty blue construction paper, fibre grain, scissor-cut edges, lighter rims, soft shadows; dusty blue, khaki, slate teal, sage, cream, coral #C9573C).
- Removed: blueprint (Coret Cetak Biru) and rough.js, the older torn-paper vox look, the older papercut variant, the karton (cardboard) variant, and the adaptive style pick (scripts/style-choose.mjs, npm run style). Old style/variant fields are ignored.
- Removed demo content for other looks; kept ok and ok2.
- Kept: humanizer checks on narration, on-screen text and captions (dash punctuation is an error), Kokoro-only narration, render pipeline, small-machine defaults.

## History carried over from vox-reels
- 1261c1c: Humanizer checks on-screen text and captions too: long dashes, double hyphen and hyphen-as-dash are errors in VO and props.
- 06e6287: The vox style renders the cut-paper collage by default.
- 0.3.0: Humanizer slop detection and score. 0.2.0 and 0.1.0: pipeline, scene types, ok and ok2 demos.
