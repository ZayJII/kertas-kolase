# Changelog

## kertas-kolase 0.3.0 (16 Dec 2026), big audit
- Round 3: kinetic word chips (KineticText, used by text and cutout scenes) are clipped to their own line band and drop in from just above it. A word stays hidden until it has fully entered its band, so a later line no longer falls across the line before it, the frame top or the picture below. Before, in ok2 scene lost, "THE" from "The word stuck." landed beside "HE LOST." and "WORD" was cut at the top edge. Map labels below a pin (side "b") now put the year lower (baseline 104 instead of 80), so the tilted KINDERHOOK label in ok2 scene vanburen no longer covers the top of 1840. Side labels left and right are unchanged.
- Round 2: real faces get a portrait cut (scripts/cutpaper_portrait.py): YuNet face landmarks, then paper pieces for coat, collar, cravat, hair and whiskers, a skin face and crown, and cut brows, eyes, nose and mouth on the landmarks. The first generic cut turned the face into a blob; it is no longer used for faces. cutout-photo.py takes --crop and --portrait, keeps the original in assets/originals/, and npm run stickers no longer overwrites picture stickers. make-cutpaper-stickers.py no longer changes the working directory on import.
- Round 2, ok2: scene lost shows Van Buren as a paper portrait (public domain Brady daguerreotype) instead of the generic gentleman; all O.K. buttons stay inside the frame. The world scene no longer pushes to Boston (camTo removed). Route maps put the start label right and the destination label below the pin, and the map tag is centred, so nothing is cut at the frame edge.
- Script and storyboard rules (docs/SCRIPT.md): how to pick a topic that fits 55 to 70 s of timeline, the beat structure, per-scene narration length, cue words that must be spoken, and one rough frame per scene (content/<slug>/storyboard.md, npm run storyboard).
- Timeline numbers live in one place, src/lib/durations.ts (lead 0.2 s, tail 0.25 s, min scene 1.8 s, reel 55 to 70 s), used by Remotion, npm run check and render.mjs. The docs said 0.35 s tail; the code value 0.25 s stays.
- npm run check now prints the timeline and fails outside 55 to 70 s, warns about cue words the narration never says, and fails on stickers without a cut-paper file or a licence record. render.mjs refuses a video that is out of range, archived or a test, voiced with silent timing, or stale (each has its own --allow flag; stale used to hide behind --allow-slop). Stills are always allowed.
- Layout: the clipping stamp no longer covers the source note, the cutout stamp in ok2 sits on the left, off the gentleman's face (props stamp.size and stamp.rot), list cards end 660 px above the bottom so captions never touch them, map labels flip to stay inside the map, the map tag keeps 70 px from the edge, and a world scene without camTo now holds the whole world instead of pushing to Boston. Text and cutout lines take cues[]. Demo-only cue defaults (okay, oll, correct) are gone; the demos set them.
- Faces and licences (docs/ASSETS.md): real faces only from public domain, CC0, CC BY, CC BY-SA, our own or with permission, always cut into paper. assets/cutouts.json holds a record per sticker.
- Photo cut-outs: scripts/cutout-photo.py (rembg background removal in .venv-cutout, or a green plate, or existing transparency) with a licence gate; make-cutpaper-stickers.py has a generic stylizer for any sticker (colour clusters to house papers, or brightness bands for black-and-white photos, plus ink feature lines). Example: vanburen_brady (public domain).
- Voice levels: every scene is levelled to -16 LUFS (two-pass loudnorm, linear). Before, scenes ranged from -16 to -21 LUFS. Audio version is part of the scene cache key.
- Music bed is 75 s now (was 55 s and looped through its own fade-out in longer reels).
- Demos: ok2 grows to 10 scenes, 67.6 s (new: the rivals' Jackson jab, the loss, a century of guesses and Allen Walker Read, a callback outro), sources in docs/SOURCES.md. ok is archived as v1. layout-test shows every scene type for layout stills.
- Docs synced: README (title band, not a cream strip), TTS.md (KK_* names), METHOD.md (our method, quoting the vox-style guide as a source), STYLES, WORKFLOW, SOURCES. Unused theme colours and the unused KineticText chips prop removed; mustard and marker colours named in CP.
- package.json: "type": "module", version 0.3.0, scripts storyboard, stickers, setup:cutout.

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
