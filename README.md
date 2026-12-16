# kertas-kolase

Script-driven 9:16 explainer reels in one look: the **digital cut-paper collage**. Built in [Remotion](https://www.remotion.dev/).

Flat matte construction paper, fine fibre grain, slightly irregular scissor-cut edges with a thin lighter rim, soft drop shadows between stacked layers. Palette: dusty blue, khaki, slate teal, sage green, cream, coral #C9573C, with mustard marker highlights. Paper shapes, cream text pieces, flat cut-paper stickers, cut-paper maps, and voice-over-driven pacing. You write a `script.json`; the pipeline turns it into a vertical reel.

There is no style choice in this repo. Every reel renders the cut-paper collage. Old `"style"` or `"variant"` fields in a script or reel are ignored.

## Origin

Copied from vox-reels, branch `grok/dua-gaya`, commit `1261c1c`, on 16 Dec 2026. At that commit the default vox look was the approved cut-paper collage, and the humanizer checked narration, on-screen text and captions for long dashes. kertas-kolase is a separate local repo with its own history. vox-reels stays a separate project and is not changed from here.

Demo content: `content/ok` and `content/ok2` ("Why do we say OK?"). Voice-over audio and renders are not in the repo; generate them locally.

## Setup

Needs Node 18+, Python 3.10+, and ffmpeg on PATH.

```bash
npm install
npm run textures          # regenerate textures/sfx/cutouts/music (already committed)
bash scripts/setup-tts.sh # one-time: local TTS venv + Kokoro weights (~350 MB, gitignored)
```

**Kokoro is the only narrator.** It is free, local and CPU only, so no API key or account is needed. Pick the voice per reel in `script.json`: `"voice": {"provider": "kokoro", "kokoro": {"voice": "af_heart", "speed": 1.1}}`.

**Small machines (about 1.5 CPU, 6 GB RAM):** rendering uses one worker (`KK_CONCURRENCY=n` raises it on a bigger machine; 3 workers ran Chrome out of memory on a 16 GB box with other jobs running) and alignment uses `KK_THREADS` (default 2) threads. The old `VOX_THREADS` name still works. Run `npm run tts` and `render.mjs` one after the other, never together.

## Workflow

Edit only `content/<slug>/script.json`. Everything else is derived.

```bash
npm run check -- ok2                            # structure lint + AI-slop score + dash check (VO, on-screen text, captions)
node scripts/humanize.mjs ok2 --fix             # deterministic slop cleanup, then rewrite leftovers
npm run tts -- ok2                              # VO + word timings, Kokoro only, writes timing.json and reel.json
node scripts/render.mjs ok2 --stills=clipping   # preview still in out/
node scripts/render.mjs ok2 --draft             # half-res video
node scripts/render.mjs ok2                     # final 1080x1920, out/ok2.mp4
npm run demo:backdrops                          # all six backdrops in turn, out/backdrop-tour.mp4
npm run studio                                  # live Remotion preview
```

`render.mjs` refuses to render if any dash punctuation remains in narration or on-screen text, or if the slop score is at or above the refuse line (pass `--allow-slop` to override the score only). Scene length follows the narration, plus a short lead and tail.

## Text rules (humanizer)

Narration, on-screen text and captions must not use long dashes or dashes used as punctuation, and must not sound AI-written: casual spoken phrasing, varied sentence length, no contrast-reveal ("X isn't Y, it's Z"), no tidy triplets, no poetic closers. Dash punctuation is an error: `npm run check` fails and render refuses while a dash remains. See `docs/HUMANIZER.md`.

## Scene types

| type | what it is |
|---|---|
| `hook` | big title on a cream cut-paper strip, kicker chip, subtitle, optional stickers |
| `map` | cut-paper US map (slate teal ocean, cream land), camera zoom, pin / route |
| `world` | cut-paper world map, pins on spoken cues, scatter dots |
| `clipping` | scissor-cut newspaper sheet with typewriter, mustard marker highlight, coral stamp |
| `list` | falling cut-paper cards; optional coral strike-out / mustard winner |
| `chart` | cut-paper bar chart, bars can grow on spoken cues |
| `text` | kinetic words on scissor-cut paper chips |
| `cutout` | flat cut-paper stickers with parallax depth, optional coral stamp |

Every scene also gets an adaptive cut-paper backdrop (night, city, desk, hills, interior or map, picked from the scene; see `docs/BACKDROPS.md`), a slow camera push, captions synced to the VO, light grain, a cut-paper sheet transition, and a ducked music bed. Full prop lists are in `docs/WORKFLOW.md`. The look is described in `docs/STYLES.md`.

## Credits and licenses

- **Remotion**: the renderer (its own license terms apply if you monetise).
- **Kokoro-82M**: Apache-2.0 code and weights, via [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx).
- **Maps**: `us-atlas` (US Census Bureau boundaries, ISC) and `world-atlas` (Natural Earth, public domain) via TopoJSON.
- **Fonts**: Google Fonts, SIL Open Font License: Anton (titles and captions), Special Elite, Playfair Display, Oswald. Chosen 16 Dec 2026, see `docs/STYLES.md`.
- **Textures, SFX, music, stickers**: generated in this repo (`scripts/make-*.py`); no third-party stock.

Demo facts and source notes: `docs/SOURCES.md`. TTS details: `docs/TTS.md`.

## What is not in this repo

`node_modules/`, `.venv*`, `models/`, `out/` (renders), `public/vo/` (generated voice-over), `.env*`, and `__pycache__/` are gitignored. Keep the repo free of keys and of large media caches.
