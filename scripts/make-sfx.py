#!/usr/bin/env python3
"""Tiny synthesized SFX (own work, no licence). Output: public/sfx/*.wav"""
import numpy as np, wave
SR = 44100
rng = np.random.default_rng(3)

def save(name, x):
    x = x / max(1e-9, np.abs(x).max()) * 0.8
    with wave.open(f"public/sfx/{name}.wav", "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())

def lp(x, k):  # crude one-pole low-pass
    y = np.zeros_like(x); a = k
    for i in range(1, len(x)): y[i] = y[i-1] + a * (x[i] - y[i-1])
    return y

# paper slap: short noise burst with fast decay + low thump
t = np.arange(int(.22 * SR)) / SR
slap = lp(rng.normal(0, 1, len(t)), .35) * np.exp(-t * 28) + .6 * np.sin(2*np.pi*70*t) * np.exp(-t * 22)
save("slap", slap)
# whoosh: band noise swelling then fading
t = np.arange(int(.5 * SR)) / SR
env = np.sin(np.pi * np.clip(t / .5, 0, 1)) ** 2
w = lp(rng.normal(0, 1, len(t)), .12) * env
save("whoosh", w)
# marker: scratchy swipe
t = np.arange(int(.3 * SR)) / SR
m = lp(rng.normal(0, 1, len(t)), .5) * (np.sin(2*np.pi*14*t) * .4 + .6) * np.exp(-t * 3) * np.clip(t * 40, 0, 1)
save("marker", m)

# pop: pin drop
t = np.arange(int(.18 * SR)) / SR
f = 700 * np.exp(-t * 14) + 180
save("pop", np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t * 20))
# thud: stamp
t = np.arange(int(.5 * SR)) / SR
thud = np.sin(2*np.pi*(52 + 60*np.exp(-t*30))*t) * np.exp(-t * 9) + .5 * lp(rng.normal(0, 1, len(t)), .4) * np.exp(-t * 60)
save("thud", thud)
# rip: paper tear, bursts of high noise
t = np.arange(int(.5 * SR)) / SR
n = rng.normal(0, 1, len(t)); n = n - lp(n, .25)       # high-pass-ish
env = np.exp(-t * 3.2) * (0.55 + 0.45 * (rng.random(len(t) // 400 + 1).repeat(400)[:len(t)]))
env *= np.clip(t * 60, 0, 1)
save("rip", n * env)
# type: typewriter keystrokes, ~30 per second for 4 s
total = int(4.0 * SR); out = np.zeros(total); pos = 0.0
while pos < 3.9:
    i = int(pos * SR); k = int(.03 * SR)
    tt = np.arange(k) / SR
    click = (rng.normal(0, 1, k) * np.exp(-tt * 180) + .7 * np.sin(2*np.pi*(900 + rng.integers(0, 300))*tt) * np.exp(-tt * 140)) * (0.6 + .4 * rng.random())
    out[i:i + k] += click[: total - i]
    pos += 0.028 + rng.random() * 0.02
save("type", out)
# tick: tiny UI tick
t = np.arange(int(.05 * SR)) / SR
save("tick", np.sin(2*np.pi*1800*t) * np.exp(-t * 120))
print("sfx ok")
