# Narration: Kokoro only

Decision 16 Dec 2026: the pipeline has one narrator, **Kokoro-82M** via kokoro-onnx. It is free, runs offline on the CPU and needs no key or account. Earlier experiments (ElevenLabs, edge-tts, Supertonic, Qwen3-TTS) were removed from the code so a reel cannot silently use another voice.

Setup once: `bash scripts/setup-tts.sh` (creates `.venv-tts`, downloads about 350 MB of Kokoro files into `models/`, both git-ignored).
Run: `npm run tts -- <slug>`. `--silent` skips audio and estimates word timing, for layout passes only. Any other `--provider` or `voice.provider` is refused.

Voice settings in script.json: `"voice": {"provider": "kokoro", "kokoro": {"voice": "af_heart", "speed": 1.1}}`. Voices that were tried: `af_heart` (default, female), `af_bella`, `am_michael`, `bf_emma`.

## How it works (`scripts/say_local.py`)
1. The pronunciation map (`pronounce` in script.json) turns on-screen text into speakable text (`O.K.` -> `okay`, `1839` -> `eighteen thirty nine`).
2. Kokoro speaks sentence by sentence: questions a little slower with a longer pause, exclamations a bit quicker, one or two word lines slower for weight, pauses sized by punctuation.
3. Word timings: Kokoro returns none, so the audio is force-aligned with faster-whisper (small.en, int8) and matched back to the script words (difflib). Unmatched words are interpolated. The demos align 100% of words.
4. Output: mp3 per scene, `timing.json` and `reel.json` (script + timing). Scenes are cached by a hash of the text, the Kokoro settings and the pronunciation map.

## Small machines
The target is a VM with about 1.5 CPU and 6 GB RAM. `VOX_THREADS` (default 2) caps the alignment and ONNX threads. The Kokoro and Whisper models together stay well under 2 GB of RAM. Run TTS and rendering one after the other, never together (render.mjs uses one worker unless `VOX_CONCURRENCY` is set).

Measured on the 8-core dev box: about 3 to 4 s of work per scene of 5 to 9 s audio, including the alignment.

## Licence
Kokoro-82M: Apache-2.0 code and weights, fine for YouTube. Judge the mp3s by ear and change `voice.kokoro.voice` if you prefer another voice.
