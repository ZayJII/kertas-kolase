#!/usr/bin/env python3
"""Code-generated documentary bed (own composition, no licence): 96 BPM, Am-F-C-G, soft pad + pluck arp + muted kick/shaker.
Output: public/music/bed.mp3 (needs ffmpeg). Change KEY/BPM/BARS at the top for a different mood."""
import numpy as np, wave, subprocess, os
SR = 44100; BPM = 96; BARS = 30  # 75 s: longer than the longest reel (70 s), so the bed never loops through its fade-out
beat = 60 / BPM; bar = 4 * beat; N = int(BARS * bar * SR) + SR
rng = np.random.default_rng(11)
mix = np.zeros(N)
def note(m): return 440 * 2 ** ((m - 69) / 12)
CH = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [48, 52, 55]), (55, [55, 59, 62])]  # Am F C G (root, triad)
def add(buf, x, at):
    i = int(at * SR); buf[i:i + len(x)] += x[: len(buf) - i]
for b in range(BARS):
    root, tri = CH[(b // 2) % 4]; t0 = b * bar
    # pad: additive sine stack with slow swell, two detuned copies
    L = int(2.0 * bar * SR) if b % 2 == 0 else 0
    if L:
        t = np.arange(L) / SR; env = np.sin(np.pi * np.clip(t / (2 * bar), 0, 1)) ** 1.5
        pad = np.zeros(L)
        for m in tri + [root - 12]:
            for det in (-1.003, 1.003):
                f = note(m) * det
                for h, a in ((1, 1), (2, .35), (3, .12)): pad += a * np.sin(2*np.pi*f*h*t)
        add(mix, pad * env * 0.045, t0)
    # pluck arp (8ths)
    for k in range(8):
        m = (tri + [tri[1] + 12])[[0, 1, 2, 3, 2, 1, 2, 3][k]] + 12
        tt = np.arange(int(.5 * SR)) / SR
        pl = (np.sin(2*np.pi*note(m)*tt) + .4*np.sin(4*np.pi*note(m)*tt)) * np.exp(-tt * 7)
        add(mix, pl * (0.05 if k % 2 == 0 else 0.032), t0 + k * beat / 2)
    # kick on 1 and 3 (soft), shaker on offbeats
    for k in (0, 2):
        tt = np.arange(int(.3 * SR)) / SR
        add(mix, np.sin(2*np.pi*(48 + 70*np.exp(-tt*28))*tt) * np.exp(-tt * 12) * 0.16, t0 + k * beat)
    for k in range(8):
        tt = np.arange(int(.05 * SR)) / SR
        n = rng.normal(0, 1, len(tt)); n = np.diff(n, prepend=0)
        add(mix, n * np.exp(-tt * 70) * (0.035 if k % 2 else 0.018), t0 + k * beat / 2)
mix = mix[: int(BARS * bar * SR)]
fade = int(2.5 * SR); mix[-fade:] *= np.linspace(1, 0, fade)
mix /= np.abs(mix).max(); mix *= 0.9
os.makedirs("public/music", exist_ok=True)
with wave.open("/tmp/kertas-kolase_bed.wav", "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/kertas-kolase_bed.wav", "-c:a", "libmp3lame", "-b:a", "96k", "public/music/bed.mp3"], check=True)
print("music ok", round(len(mix) / SR, 1), "s")
