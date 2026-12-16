#!/usr/bin/env python3
"""Kokoro-82M TTS (local, CPU, free) with word timings. usage: say_local.py <jobs.json> <out.json>
jobs.json: {"voice": {...}, "pronounce": {...}, "outDir": "...", "jobs": [{"id","text","delivery"?}]}
Writes mp3 per job to outDir/<id>.mp3 and out.json {id: {"words":[{w,start,end}], "voEnd": s}}.
Word timings come from forced alignment of the audio with faster-whisper (small.en, int8) matched back to the script words."""
import sys, json, re, os, subprocess, difflib, time
import numpy as np, soundfile as sf

jobs_path, out_path = sys.argv[1:3]
J = json.load(open(jobs_path)); V = J.get("voice", {}); PRON = J.get("pronounce", {})
os.makedirs(J["outDir"], exist_ok=True)

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pronounce import spoken_words as _spoken_words

def spoken_text(text):
    """pronounce map from script.json first, then the general rules in scripts/pronounce.py (docs/TTS.md).
    Returns spoken words, the script-word index each came from, and the script words."""
    return _spoken_words(text, PRON)

def sentences(txt):
    return [s for s in re.split(r"(?<=[.!?])\s+", txt.strip()) if s]

def pace(s, base):
    """Sentence pacing: questions slower, exclamations quicker, short beats heavier."""
    nwords = len(s.split())
    sp = base
    if s.endswith("?"): sp *= 0.96
    elif s.endswith("!"): sp *= 1.04
    if nwords <= 2: sp *= 0.88
    pause = 0.34 if s.endswith("?") else 0.26 if s.endswith(".") and nwords > 2 else 0.2
    return max(0.7, min(1.3, sp)), pause

def stitch(make, sr, text):
    base = float(V.get("speed", 1.0)); parts = []; sents = sentences(text)
    for i, s in enumerate(sents):
        sp, pause = pace(s, base)
        parts.append(np.asarray(make(s, sp), dtype=np.float32).squeeze())
        if i < len(sents) - 1:
            parts.append(np.zeros(int(pause * sr), dtype=np.float32))
    return np.concatenate(parts), sr

# ---------------------------------------------------------------- engine
from kokoro_onnx import Kokoro
root = os.path.join(os.path.dirname(__file__), "..", "models")
K = Kokoro(os.path.join(root, "kokoro-v1.0.onnx"), os.path.join(root, "voices-v1.0.bin"))
SR = 24000
# Every scene is levelled to the same loudness so the voice does not jump between scenes (measured before: -16 to -21 LUFS).
# Two-pass ffmpeg loudnorm in linear mode: one plain gain per scene, no pumping. Timing is untouched.
VO_LUFS, VO_TP = -16.0, -1.5
def level_filter(wav_path):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", wav_path, "-af", f"loudnorm=I={VO_LUFS}:TP={VO_TP}:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
    m = json.loads(r.stderr[r.stderr.rindex("{"):r.stderr.rindex("}") + 1])
    return (f"loudnorm=I={VO_LUFS}:TP={VO_TP}:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
            f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")

def synth(text, delivery=None):
    return stitch(lambda s, sp: K.create(s, voice=V.get("voice", "af_heart"), speed=sp, lang="en-us")[0], SR, text)

# ---------------------------------------------------------------- alignment
from faster_whisper import WhisperModel
ASR = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=int(os.environ.get("KK_THREADS", os.environ.get("VOX_THREADS", "2"))))
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())

def align(wav, sr, spoken, origin, words):
    y = wav if sr == 16000 else np.interp(np.linspace(0, len(wav), int(len(wav) * 16000 / sr), endpoint=False), np.arange(len(wav)), wav).astype(np.float32)
    segs, _ = ASR.transcribe(y, language="en", beam_size=5, word_timestamps=True)
    hw = [w for s in segs for w in s.words]
    a = [norm(x) for x in spoken]; b = [norm(w.word) for w in hw]
    sm = difflib.SequenceMatcher(None, a, b, autojunk=False)
    st = [None] * len(spoken); en = [None] * len(spoken)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            st[blk.a + k] = hw[blk.b + k].start; en[blk.a + k] = hw[blk.b + k].end
    dur = len(wav) / sr
    # interpolate unmatched words inside gaps proportionally to length
    i = 0
    while i < len(spoken):
        if st[i] is None:
            j = i
            while j < len(spoken) and st[j] is None: j += 1
            t0 = en[i - 1] if i > 0 else 0.0; t1 = st[j] if j < len(spoken) else dur
            lens = [max(1, len(spoken[k])) for k in range(i, j)]; tot = sum(lens); t = t0
            for k, L in zip(range(i, j), lens):
                st[k] = t; t += (t1 - t0) * L / tot; en[k] = t
            i = j
        else: i += 1
    out = []
    for wi, w in enumerate(words):
        idx = [k for k, o in enumerate(origin) if o == wi]
        out.append({"w": w, "start": round(min(st[k] for k in idx), 3), "end": round(max(en[k] for k in idx), 3)})
    return out, sum(1 for x in st if x is not None), len(hw)

result = {}
for job in J["jobs"]:
    t0 = time.time()
    spoken, origin, words = spoken_text(job["text"])
    tts_text = " ".join(spoken)
    wav, sr = synth(tts_text, job.get("delivery"))
    peak = np.abs(wav).max() or 1.0; wav = wav / peak * 0.92
    tmp = "/tmp/_say_local.wav"; sf.write(tmp, wav, sr)
    mp3 = os.path.join(J["outDir"], f"{job['id']}.mp3")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-af", level_filter(tmp), "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "128k", mp3], check=True)
    ws, matched, nh = align(wav, sr, spoken, origin, words)
    result[job["id"]] = {"words": ws, "voEnd": ws[-1]["end"], "audioDur": round(len(wav) / sr, 3)}
    print(f"kokoro {job['id']}: {len(wav)/sr:.1f}s audio in {time.time()-t0:.1f}s, aligned {matched}/{len(spoken)} words", file=sys.stderr, flush=True)
json.dump(result, open(out_path, "w"))
