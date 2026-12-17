#!/usr/bin/env python3
"""Pronunciation check after TTS: compares what the speech recogniser hears in the Kokoro audio with the words the script
meant to be spoken, by sound (espeak phonemes), so a misread word, a skipped symbol or a number read the wrong way shows up
before anyone listens. Local only: faster-whisper small.en (the model scripts/say_local.py already uses) and espeak-ng
from the TTS venv. No network, no paid API.

usage: .venv-tts/bin/python3 scripts/asr-check.py <slug>        (npm run asr -- <slug>)
         transcribes public/vo/<slug>/<scene>.mp3 for every voiced scene whose audio changed since the last run (cache:
         the scene hash in content/<slug>/timing.json), compares, writes content/<slug>/asr.json, prints one line per issue
       .venv-tts/bin/python3 scripts/asr-check.py <slug> --compare-only   re-compare stored transcripts (after a rule change)
       .venv-tts/bin/python3 scripts/asr-check.py --self-test              runs test/asr/cases.json (no audio needed)
npm run tts runs this at its end (only scenes whose audio changed). npm run validate reads asr.json and never transcribes:
a missing or stale entry is the warning asr-missing.
Numbers: the plain transcript writes digits, which hides how a number was read, so scenes with a number get a second pass
with PROMPT (numbers as words); only number blocks are judged from it. Extra rules: a dropped negation, and spelled letters
heard as an ordinary word, are issues even when the sound is close. Evidence: test/asr/cases.json (Kokoro-voiced misreads
plus every scene of at, ok2, hello, ok with 0 issues).

How a word is judged: the spoken form of the script (scripts/pronounce.py, the same text Kokoro got) and the transcript,
also passed through pronounce.py so "1880" or "BBN" become words, are turned into phonemes and aligned word by word. A block
that differs is fine when its joined phonemes are similar enough (SIMILAR); else every script word in it is an issue.
Homophones and respellings pass on purpose ("know yuse" sounds like "no use", "Read" like "Reed"). What it cannot hear:
stress, a vowel that is only a little off, or a name the recogniser itself does not know (it writes the closest word).
"""
import sys, os, json, re, difflib

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..")
sys.path.insert(0, HERE)
from pronounce import spoken_words

# Joined-phoneme similarity a differing block needs to pass. Measured 17 Dec 2026 on every scene of at, ok2, hello, ok:
# clean differences score 0.67 and up ("kay why" heard as "KY" 0.67, "ahoy" as "a high" 0.75, "korrect" as "correct" 0.77);
# Kokoro-voiced misreads score 0.0 to 0.44 (skipped "@" 0.0, "1839" read digit by digit 0.44, dropped "fifty" 0.0). The two
# close misreads (BBN heard "Bibbon" 0.73, "didn't" heard "did" 0.75) are caught by the letter and negation rules, not by
# this number. Short-word exception: "at" heard as "app" 0.5 (one short word, only the final consonant differs).
SIMILAR = 0.6
VERSION = "2"
# style prompt: makes the recogniser write numbers as words, so "one eight three nine" and "eighteen thirty nine" stay apart
PROMPT = "Numbers are spelled out in words: eighteen thirty nine, fifty thousand, one point four million, nineteen hundred."  # bump when the comparison changes, so stored results are recomputed

_backend = None
def phon(text):
    global _backend
    if _backend is None:
        from phonemizer.backend.espeak.wrapper import EspeakWrapper
        import espeakng_loader
        EspeakWrapper.set_library(espeakng_loader.get_library_path()); EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
        from phonemizer.backend import EspeakBackend
        _backend = EspeakBackend("en-us", preserve_punctuation=False, with_stress=False)
    return _backend.phonemize([text], strip=True)[0]

_cache = {}
def key(word):
    """reduced phoneme string of one word: length marks dropped, close vowels merged (accent and recogniser noise)"""
    w = re.sub(r"[^a-z0-9']", "", word.lower())
    if not w: return ""
    if w not in _cache:
        # the article "a" said on its own phonemizes as the letter name; voiced and voiceless pairs merge (a final t or d,
        # s or z is the least reliable thing a recogniser hears)
        p = "ə" if w == "a" else phon(w).replace("ː", "").replace(" ", "")
        for a, b in (("ɚ", "əɹ"), ("ɐ", "ə"), ("ʌ", "ə"), ("ɔ", "ɑ"), ("ɒ", "ɑ"), ("ɾ", "t"), ("ᵻ", "ɪ"), ("i", "ɪ"), ("oʊ", "o"), ("ɛ", "e"),
                     ("d", "t"), ("b", "p"), ("ɡ", "k"), ("g", "k"), ("z", "s"), ("v", "f"), ("ð", "θ"), ("ʒ", "ʃ"), ("dʒ", "tʃ")):
            p = p.replace(a, b)
        _cache[w] = p
    return _cache[w]

LETTER_NAMES = {"ay", "bee", "see", "dee", "ee", "ef", "gee", "aitch", "eye", "jay", "kay", "el", "em", "en", "oh", "pee", "cue", "ar",
                "ess", "tee", "you", "vee", "double-you", "ex", "why", "zee"}
NEGATION = {"not", "no", "never", "none", "nothing", "nobody", "nor"}
NUMBER_WORDS = set("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen "
                   "eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion "
                   "trillion point".split())

def bare(w): return re.sub(r"[^a-z0-9'-]", "", w.lower().replace("’", "'"))
def is_neg(w): w = bare(w); return w in NEGATION or w.endswith("n't")
def is_num(w): w = bare(w); return w in NUMBER_WORDS or any(ch.isdigit() for ch in w)

def compare(vo, pron, heard, heard_num=None):
    """issues for one scene. heard: words of the plain transcript; heard_num: words of the transcript made with the
    number-words prompt (PROMPT), used only for blocks holding a number, where the plain transcript writes digits and so
    cannot tell "eighteen thirty nine" from "one eight three nine"."""
    out = [x for x in _compare(vo, pron, heard) if not x["num"]]
    # the prompted pass sometimes drops a whole stretch (at bbn came back empty): then it says nothing about numbers
    if heard_num is not None and len(heard_num) < 0.8 * len(heard): heard_num = None
    if heard_num is not None:
        seen = {x["words"] for x in out}
        out += [x for x in _compare(vo, pron, heard_num) if x["num"] and x["words"] not in seen]
    else: out += [x for x in _compare(vo, pron, heard) if x["num"]]
    for x in out: x.pop("num")
    return out

def _compare(vo, pron, heard):
    """issues for one scene: script words whose sound is not in the transcript. heard: list of recognised words"""
    exp, origin, words = spoken_words(vo, pron or {})
    got = spoken_words(" ".join(heard), pron or {})[0] if heard else []
    ek = [key(x) for x in exp]; gk = [key(x) for x in got]
    keep = [i for i, k in enumerate(ek) if k]; gkeep = [j for j, k in enumerate(gk) if k]
    a = [ek[i] for i in keep]; b = [gk[j] for j in gkeep]
    issues = []
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag == "equal" or tag == "insert": continue
        ea, gb = "".join(a[i1:i2]), "".join(b[j1:j2])
        score = difflib.SequenceMatcher(None, ea, gb, autojunk=False).ratio() if gb else 0.0
        if os.environ.get("ASR_DEBUG"): print("dbg block", repr(" ".join(exp[keep[i]] for i in range(i1, i2))), "->", repr(" ".join(got[gkeep[j]] for j in range(j1, j2))), round(score, 2), file=sys.stderr)
        sp = [exp[keep[i]] for i in range(i1, i2)]; hd = [got[gkeep[j]] for j in range(j1, j2)]
        bad = score < SIMILAR
        # sound-alike but meaning flipped: a dropped "not" or "n't" ("didn't" heard as "did" scores 0.75)
        if any(is_neg(w) for w in sp) and not any(is_neg(w) for w in hd): bad = True
        # letters read as a word: the script spells letters out ("bee bee en") and the recogniser wrote an ordinary word
        # ("Bibbon", 0.73); clean audio comes back as capitals ("NG", "KY") or letter names
        if all(bare(w) in LETTER_NAMES for w in sp) and not all(re.fullmatch(r"[A-Z.]{1,6}", w.strip(",.?!;:")) or bare(w) in LETTER_NAMES for w in hd): bad = True
        if not bad: continue
        # one short word heard as another short word with the same start and only the final consonant changed: the
        # recogniser's language model, not the voice ("The at was right there" comes back as "The app was right there")
        if i2 - i1 == 1 and j2 - j1 == 1 and len(ea) <= 3 and len(gb) == len(ea) and ea[:-1] == gb[:-1]: continue
        idx = sorted({origin[keep[i]] for i in range(i1, i2)})
        issues.append({"words": " ".join(words[k] for k in idx), "spoken": " ".join(exp[keep[i]] for i in range(i1, i2)),
                       "heard": " ".join(hd), "score": round(score, 2), "num": any(is_num(w) for w in sp)})
    return issues

def transcribe(mp3, threads, prompt=None):
    from faster_whisper import WhisperModel
    global _asr
    if "_asr" not in globals():
        _asr = WhisperModel("small.en", device="cpu", compute_type="int8", cpu_threads=threads)
    # decode with ffmpeg to 16 kHz mono float (the PyAV build in the venv does not match faster-whisper's decoder call)
    import subprocess, numpy as np
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", mp3, "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
    # deterministic decoding: temperature 0 only (the default falls back to sampling on hard segments, so two runs could
    # disagree), no conditioning on earlier text, no word timestamps (not needed here)
    segs, _ = _asr.transcribe(np.frombuffer(pcm, dtype=np.float32), language="en", beam_size=5, temperature=0.0, condition_on_previous_text=False, initial_prompt=prompt)
    return " ".join(s.text for s in segs).split()

def run(slug, compare_only=False):
    d = os.path.join(ROOT, "content", slug)
    script = json.load(open(os.path.join(d, "script.json"))); timing = json.load(open(os.path.join(d, "timing.json")))
    path = os.path.join(d, "asr.json")
    old = json.load(open(path)) if os.path.exists(path) else {"scenes": {}}
    out = {"model": "faster-whisper small.en int8", "compare": VERSION, "similar": SIMILAR, "scenes": {}}
    threads = int(os.environ.get("KK_THREADS", "4")); n_issue = 0
    for sc in script["scenes"]:
        t = timing.get("scenes", {}).get(sc["id"])
        if not t or not t.get("audio"): continue
        prev = old.get("scenes", {}).get(sc["id"])
        if prev and prev.get("hash") == t["hash"] and prev.get("heard") is not None and "heard_num" in prev:
            heard, heard_num = prev["heard"], prev["heard_num"]
        elif compare_only: continue
        else:
            mp3 = os.path.join(ROOT, "public", t["audio"])
            if not os.path.exists(mp3): print("no audio " + t["audio"] + " (npm run tts -- " + slug + ")", file=sys.stderr); continue
            heard = prev["heard"] if prev and prev.get("hash") == t["hash"] and prev.get("heard") is not None else transcribe(mp3, threads)
            # second pass only when the script has a number to hear (the prompt makes other words less reliable:
            # "at." came back as "it.", a phrase was dropped)
            heard_num = transcribe(mp3, threads, PROMPT) if any(is_num(w) for w in spoken_words(sc["vo"], script.get("pronounce", {}))[0]) else None
        iss = compare(sc["vo"], script.get("pronounce", {}), heard, heard_num)
        out["scenes"][sc["id"]] = {"hash": t["hash"], "heard": heard, "heard_num": heard_num, "issues": iss}
        n_issue += len(iss)
        for x in iss: print("pron-asr  " + sc["id"] + "  \"" + x["words"] + "\" spoken \"" + x["spoken"] + "\", heard \"" + x["heard"] + "\" (sound match " + str(x["score"]) + ")")
    json.dump(out, open(path, "w"), indent=1, ensure_ascii=False)
    print("asr " + slug + ": " + str(len(out["scenes"])) + " scene(s), " + str(n_issue) + " issue(s), content/" + slug + "/asr.json")

def self_test():
    cases = json.load(open(os.path.join(ROOT, "test", "asr", "cases.json")))
    bad = 0
    for c in cases:
        hn = c.get("heard_num"); got = [x["words"] for x in compare(c["vo"], c.get("pronounce", {}), c["heard"].split(), hn.split() if hn is not None else None)]
        ok = got == c["issues"]; bad += not ok
        print(("ok   " if ok else "FAIL ") + c["name"] + ("" if ok else "  got " + json.dumps(got) + " want " + json.dumps(c["issues"])))
    print(str(len(cases) - bad) + "/" + str(len(cases)) + " asr cases passed")
    return 1 if bad else 0

if __name__ == "__main__":
    a = sys.argv[1:]
    if not a: print(__doc__); sys.exit(1)
    if a[0] == "--self-test": sys.exit(self_test())
    run(a[0], "--compare-only" in a)
