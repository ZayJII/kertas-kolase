# Script -> scenes workflow

The assistant writes `content/<slug>/script.json`. Everything else is derived.

```
content/<slug>/script.json   <- you/assistant edit this only
        | npm run check -- <slug>          structure + slop score, VO and on-screen text (docs/HUMANIZER.md)
        | node scripts/humanize.mjs <slug> --fix   deterministic slop cleanup, then rewrite leftovers
        | npm run tts -- <slug>            VO mp3 + word timestamps  -> timing.json, reel.json
        | node scripts/render.mjs <slug> --stills=all     quick look
        | node scripts/render.mjs <slug> --draft          half-res video
        | node scripts/render.mjs <slug>                  final 1080x1920 -> out/<slug>.mp4
```


## Duration (rule, 16 Dec 2026)

A finished reel must be at least 55 seconds and at most 70 seconds.

Judge this from the video timeline, not from word count. Each scene lasts 0.2 s lead + narration length + 0.25 s tail (at least 1.8 s), and the narration length already includes pauses inside the voice. Sheet wipes and sound effects play during the scene and do not add time. The numbers live in `src/lib/durations.ts`; `npm run check` prints the timeline and fails outside the range, and `render.mjs` refuses such a video. How to pick a topic that fits, the script structure and the storyboard: docs/SCRIPT.md.

## script.json
```json
{ "slug": "ok", "title": "...", "format": {"width":1080,"height":1920,"fps":30},
  "topic": "origin of a word",            // subject note only; the look is always the cut-paper collage
  "voice": {"provider":"kokoro","kokoro":{"voice":"af_heart","speed":1.0}},
  "scenes": [ {"id":"hook","type":"hook","vo":"spoken text","props":{...}} ] }
```
Scene length = narration length + 0.2 s lead + 0.25 s tail (min 1.8 s). Add `props.backdrop` (night|city|desk|hills|interior|map) to force a backdrop, or a top-level `"backdrop"` for the whole reel; otherwise it is picked from the scene (docs/BACKDROPS.md). Add `props.sfx` (`[{"name":"slap","at":0}]`, names from `public/sfx`) to change sounds.

## Scene types and props
| type | props | notes |
|---|---|---|
| `hook` | `kicker`, `lines[]`, `sub`, `accentCue`, `size` | title on a slate teal band; the `sub` chip slaps down in place at 1 s; marker sound on the cue word (no cue: at 2 s) |
| `map` | `focus{label,lat,lon,year,side}`, `from{...,side}`, `zoom`, `route`, `tag`, `pinCue` | US paper-cut map, camera zoom, pin drops on the spoken place name. With `from`: start label right, destination label below (override with `side`; a label below the pin keeps its year clear of the tilted label); side labels flip if they would leave the map. The tag is centred at the bottom |
| `clipping` | `source,date,headline,body,highlight,stamp,note,highlightCue,stampCue` | scissor-cut newspaper sheet, mustard marker highlight, coral stamp on the lower right edge (the note keeps to the left of it). Cues default to the highlight text and the stamp's last word. Keep real quotes verbatim or label as a recreation |
| `list` | `items[{big,small,fate,winner,cue,fateCue}]`, `bigSize`, `gap` | cards fall in on the spoken word; losers get struck out, the winner turns mustard. The stack ends 660 px above the frame bottom, clear of the captions |
| `chart` | `title,bars[{label,value,color,highlight}],max,unit,note,barCues[]` | paper-strip bar chart, bars grow on their cue words, circled highlight |
| `text` | `lines[]`, `cues[]`, `accent[]`, `footer` | kinetic word chips; line i drops on `cues[i]` (default: its first word). Each line is clipped to its own band and a word shows only once it is inside that band, so a line never crosses the line above it. Words in `accent[]` (written as in the line, with its punctuation) are coral chips. The `footer` chip slaps down in place once the last headline word has landed |
| `world` | `pins[{label,lat,lon,cue,side}]`, `scatter[[lat,lon]]`, `scatterCue`, `camCue`, `camFrom`, `camTo` | Natural Earth world map (dark), pins pop on spoken names, dot burst on a cue, camera pushes to `camTo` (no `camTo`: it holds the whole world) |
| `cutout` | `lines[]`, `cues[]`, `accent[]`, `size`, `figures[{src,x,y,w,rot,depth,cue,at,blur,flip}]`, `stamp{text,cue,x,y,size,rot}` | cut-paper stickers fall in with parallax depth, stamp slams with thud + shake. Never put the stamp over a face |

Any scene also accepts `cutouts[{src,x,y,w,rot,depth,at,blur}]`: stickers layered behind (depth <= 1) or in front (depth > 1) of the content.
`clipping` types its `body` out with typewriter sounds; the `highlight` phrase is marked after it has been typed.

Other regions: swap `public/geo/states-10m.json` and the projection in `src/components/MapZoom.tsx` (e.g. a world topojson with `geoNaturalEarth1`).
New scene type: add a component in `src/scenes/index.tsx`, register it in `registry`, add the name to `TYPES` in `scripts/validate-script.mjs`.

## Look and feel layers (automatic on every scene)
One look, the cut-paper collage (docs/STYLES.md): an adaptive cut-paper backdrop per scene (docs/BACKDROPS.md), camera push-in + drift (15 fps ticks), light vignette, VO captions with pop, light fibre grain, cut-paper sheets sliding between scenes, music bed ducked low under VO.

## Cut-outs
Scripts name a sticker `cutouts/<name>.png`; reels show its cut-paper version from `public/cutouts-cutpaper-art/`. Every sticker needs a licence record in `assets/cutouts.json` (`npm run check` fails without one).
- Demo drawings: `npm run textures` draws `assets/green/`, keys them to `public/cutouts/`; `npm run stickers` makes the cut-paper set.
- Anything else (a photo, a picture on green, a PNG with transparency): `.venv-cutout/bin/python3 scripts/cutout-photo.py in.png name --license ... --source ...`. It removes the background, cuts the picture into paper pieces (portrait mode for faces), and writes the licence record. One-time setup: `npm run setup:cutout`.
- Real faces only from public domain, CC0, CC BY, CC BY-SA, our own pictures or with permission. Rules: docs/ASSETS.md.

## Sound
`public/sfx`: slap (things landing), pop (pins), thud (stamp), rip (sheet wipe), type (typewriter), tick, marker (highlight), whoosh.
`public/music/bed.mp3`: generated by `scripts/make-music.py` (96 BPM Am-F-C-G). Set `"music": "none"` or `"musicVolume": 0.1` in script.json to change it.

## Narration and on-screen text rules (humanised)
On-screen text (every scene prop shown in the video, in script.json and reel.json, and the captions) follows the same rule as narration: no AI punctuation such as long dashes (em, en, horizontal bar, figure dash, minus, "--", or a hyphen used as a dash like "o.k.- all correct -and"), and no AI-sounding phrasing. Labels and short chips are not flagged just for being short. npm run check fails and render refuses while a dash remains; node scripts/humanize.mjs <slug> --fix swaps dashes for commas or periods in VO and on-screen props, keeping script.json and reel.json in step.

Casual spoken phrasing, varied sentence lengths, no dashes, no "X isn't Y, it's Z" (or Indonesian "bukan X, tapi Z"), no tidy triplets, no poetic closers, no stock openers or significance puffery. `npm run check -- <slug>` and `npm run lint:selftest` enforce this. `node scripts/render.mjs <slug>` refuses a slop score of 20 or more unless you pass `--allow-slop`. See docs/HUMANIZER.md.
Spell sounds the way the TTS should say them. Put the displayed text (e.g. `O.K.`) in `props`.

## Voice: Kokoro only (see docs/TTS.md)
Narration is always the local Kokoro-82M voice. `--silent` skips the audio and estimates word timings, for layout passes only.

## One look
Every reel is the digital cut-paper collage: adaptive cut-paper backdrops, layered paper shapes, slate teal and coral word chips, cream paper cards, fibre grain, lighter cut rims, soft shadows. There is no style or variant setting. See docs/STYLES.md.

## Revisions (from the article's fix-list idea)
Keep a numbered list of the fixes, apply only those edits to `script.json`, re-run tts only if `vo` text changed (cached by hash), re-render. Layout problems found on a finished reel, and the rules that stop them, are recorded in `docs/FIX-RULES.md` (analysis before and after render: `docs/ANALYSIS.md`).
