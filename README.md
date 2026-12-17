# kertas-kolase

Script-driven 9:16 explainer reels in one look: the **digital cut-paper collage**. Built in [Remotion](https://www.remotion.dev/). Flat matte construction paper, fine fibre grain, slightly irregular scissor-cut edges with a thin lighter rim, soft drop shadows between stacked layers, mustard marker highlights. You write a `script.json`; the pipeline turns it into a vertical reel with a Kokoro voice-over.

Private repo: https://github.com/ZayJII/kertas-kolase, branch master.

## For agents

Read [`AGENTS.md`](AGENTS.md) first. It is the only required read: hard rules, file map, pipeline, the checks before and after render, reel status and open issues, and a table of which doc to open for which task. `CLAUDE.md` points to the same file.

## Setup

Needs Node 18+, Python 3.10+, and ffmpeg on PATH.

```bash
npm install
python3 -c "import PIL"   # Pillow, used by storyboard and analyze contact sheets (install with pip if missing)
npm run textures          # regenerate textures/sfx/cutouts/music (already committed)
bash scripts/setup-tts.sh # one-time: local TTS venv + Kokoro weights (~350 MB, gitignored)
```

**Kokoro is the only narrator.** It is free, local and CPU only, so no API key or account is needed. Pick the voice per reel in `script.json`: `"voice": {"provider": "kokoro", "kokoro": {"voice": "af_heart", "speed": 1.0}}`.

**Small machines (about 1.5 CPU, 6 GB RAM):** rendering uses one worker (`KK_CONCURRENCY=n` raises it on a bigger machine; 3 workers ran Chrome out of memory on a 16 GB box with other jobs running) and alignment uses `KK_THREADS` (default 2) threads. Run `npm run tts` and `render.mjs` one after the other, never together.

## Credits and licenses

- **Remotion**: the renderer (its own license terms apply if you monetise).
- **Kokoro-82M**: Apache-2.0 code and weights, via [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx).
- **Maps**: `us-atlas` (US Census Bureau boundaries, ISC) and `world-atlas` (Natural Earth, public domain) via TopoJSON.
- **Fonts**: Google Fonts, SIL Open Font License: Anton (titles and captions), Special Elite, Playfair Display, Oswald. Chosen 16 Dec 2026, see `docs/STYLES.md`.
- **Textures, SFX, music, demo stickers**: generated in this repo (`scripts/make-*.py`); no third-party stock.
- **Photo stickers**: only public domain, CC0, CC BY, CC BY-SA, own or with permission, recorded in `assets/cutouts.json` and turned into cut paper (`docs/ASSETS.md`). `vanburen_brady`: Mathew Brady studio, public domain, Wikimedia Commons. Background removal: rembg (MIT) with u2net_human_seg; face landmarks for portrait cut-outs: YuNet (OpenCV Zoo, MIT); both in a separate `.venv-cutout`.

Demo facts and source notes: `docs/SOURCES.md`.

## What is not in this repo

`node_modules/`, `.venv*` (`.venv-tts`, `.venv-cutout`), `models/`, `out/` (renders, stills, storyboards), `public/vo/` (generated voice-over), `.env*`, and `__pycache__/` are gitignored. Keep the repo free of keys and of large media caches.

What a fresh clone needs, and how to get it:

| missing | needed for | how to get it |
|---|---|---|
| `node_modules/` | everything in Remotion | `npm install` |
| Pillow for the system `python3` | `npm run storyboard`, `npm run analyze` (contact sheets) | install Pillow with pip if `python3 -c "import PIL"` fails |
| `.venv-tts/`, `models/kokoro-v1.0.onnx`, `models/voices-v1.0.bin` | `npm run tts` | `bash scripts/setup-tts.sh` |
| faster-whisper `small.en` model | word timings in `npm run tts` | downloaded on the first TTS run into `~/.cache/huggingface` |
| `public/vo/<slug>/*.mp3` | video renders and listening | `npm run tts -- <slug>`. `timing.json` and `reel.json` are committed, so `npm run check`, stills and storyboards work without the audio |
| `.venv-cutout/`, rembg model in `~/.rembg`, `models/face_detection_yunet_2023mar.onnx` | photo and face cut-outs only | `npm run setup:cutout` (see `docs/ASSETS.md`) |
| `out/` | nothing, it is output | created by stills, storyboards, renders and `npm run analyze` |

## Origin

Copied from vox-reels, branch `grok/dua-gaya`, commit `1261c1c`, on 16 Dec 2026, with its own history. vox-reels stays a separate project and is not changed from here. The source method notes are archived in `docs/archive/METHOD.md`.
