#!/usr/bin/env bash
# One-time: a separate venv for photo cut-outs (rembg background removal, CPU only). About 600 MB, gitignored.
# The u2net_human_seg model (~170 MB) is downloaded by rembg on first use into ~/.u2net.
# Not needed for drawings on a green plate or PNGs that already have transparency.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 -m venv .venv-cutout
.venv-cutout/bin/pip install -q "rembg[cpu]" scipy pillow numpy
.venv-cutout/bin/python3 -c "import rembg, scipy; print('cut-out venv ready: .venv-cutout')"
