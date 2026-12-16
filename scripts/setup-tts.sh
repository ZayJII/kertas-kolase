#!/usr/bin/env bash
# One-time setup of the narrator: Kokoro-82M (Apache-2.0), local, CPU only, no key, no account.
# Also installs faster-whisper, used only to align the audio with the script words (word timings for captions and cues).
set -euo pipefail
cd "$(dirname "$0")/.."
if command -v uv >/dev/null; then
  uv venv -q --allow-existing .venv-tts
  PIP="uv pip install -q -p .venv-tts/bin/python"
else
  python3 -m venv .venv-tts
  .venv-tts/bin/pip install -q --upgrade pip
  PIP=".venv-tts/bin/pip install -q"
fi
$PIP kokoro-onnx soundfile numpy faster-whisper
mkdir -p models
B=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
[ -f models/kokoro-v1.0.onnx ] || curl -fsSL -o models/kokoro-v1.0.onnx $B/kokoro-v1.0.onnx
[ -f models/voices-v1.0.bin ] || curl -fsSL -o models/voices-v1.0.bin $B/voices-v1.0.bin
echo "tts setup ok (kokoro only)"
