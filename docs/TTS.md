# Narration: Kokoro only

Decision 16 Dec 2026: the pipeline has one narrator, **Kokoro-82M** via kokoro-onnx. It is free, runs offline on the CPU and needs no key or account. Earlier experiments (ElevenLabs, edge-tts, Supertonic, Qwen3-TTS) were removed from the code so a reel cannot silently use another voice.

Setup once: `bash scripts/setup-tts.sh` (creates `.venv-tts`, downloads about 350 MB of Kokoro files into `models/`, both git-ignored).
Run: `npm run tts -- <slug>`. `--silent` skips audio and estimates word timing, for layout passes only. Any other `--provider` or `voice.provider` is refused.

Voice settings in script.json: `"voice": {"provider": "kokoro", "kokoro": {"voice": "af_heart", "speed": 1.0}}`. Voices that were tried: `af_heart` (default, female), `af_bella`, `am_michael`, `bf_emma`.

## How it works (`scripts/say_local.py`)
1. The pronunciation step turns the narration into speakable text: the `pronounce` map in script.json first, then the general rules in `scripts/pronounce.py` (`O.K.` -> `okay`, `1839` -> `eighteen thirty nine`, `10x` -> `ten times`). See Pronunciation below.
2. Kokoro speaks sentence by sentence: questions a little slower with a longer pause, exclamations a bit quicker, one or two word lines slower for weight, pauses sized by punctuation.
3. Word timings: Kokoro returns none, so the audio is force-aligned with faster-whisper (small.en, int8) and matched back to the script words (difflib). Unmatched words are interpolated. The demos align 100% of words.
4. Output: mp3 per scene, `timing.json` and `reel.json` (script + timing), then the pronunciation check by ear (below). Scenes are cached by a hash of the text, the Kokoro settings and the pronunciation map.

## Pronunciation

Decision 16 Dec 2026: Kokoro must say what the writer means, not read symbols literally. `scripts/pronounce.py` rewrites the text that is sent to Kokoro. The script text in script.json is never changed, so captions and on-screen text keep the written form ("10x" stays "10x" on screen and is spoken "ten times").

Order for every script word (split on spaces):
1. The per-script `pronounce` map in script.json always wins (ok2: `1839` eighteen thirty nine, `1840` eighteen forty, `1963` nineteen sixty three, `O.K.` okay, `O.W.` oh double-you, `K.Y.` kay why, `Read` Reed, for the linguist Allen Walker Read).
2. Otherwise the general rules below.
3. Otherwise the word goes to Kokoro as written.

General rules:
- Multipliers: `10x`, `3X`, `10×` and `10 x` become "ten times", "three times". `1x` is "once", `2x` is "twice", `2.5x` is "two point five times". A lone `x` (Model X, X-ray) is left alone.
- Spelling letters: abbreviations that are spelled out are sent as letter names (ay, bee, see ... double-you ... zee). Listed all-caps abbreviations: FBI, CIA, USA, UK, US, EU, UN, NYC, BBC, CNN, IBM, ATM, USB, DNA, GPS, CEO, TV, DJ, IQ, VIP and similar (full list `SPELL_CAPS` in the script). Dotted abbreviations of two or three letters are spelled: `O.W.` oh double-you, `N.G.` en gee, `K.Y.` kay why, `U.S.` you ess. Acronyms read as words (NASA, NATO, laser, UNICEF) are not listed and stay as written.
- Read as a word: `O.K.`, `o.k.` and `OK` become "okay", as in this project. `e.g.` becomes "for example", `i.e.` "that is", `vs.`/`vs` "versus". `etc.` and `Ph.D.` stay, Kokoro already reads them correctly.
- Years: a four digit number from 1000 to 2099 is read as a year only in a year context (after in, since, by, from, until, came, the year, a month, or a day after a month, or before AD/BC): `in 1839` eighteen thirty nine, `1840` eighteen forty, `1905` nineteen oh five, `1900` nineteen hundred, `2005` two thousand five, `1066` ten sixty six. Plain counts stay as written, and "more than 1900 people" is not treated as a year.
- Plain numbers, decimals and comma numbers are left to Kokoro, which reads them correctly.
- Percent: `50%` fifty percent, `3.5%` three point five percent.
- Money: `$5` five dollars, `$1` one dollar, `$5.50` five dollars and fifty cents, `$0.99` ninety nine cents, `$1.5 million` one point five million dollars, `$2 billion` two billion dollars. Same for £ and €.
- Ordinals: `1st` first, `3rd` third, `21st` twenty first, `100th` one hundredth.
- Number signs: `No. 5` number five, `#1` number one.
- Clock: `10:30` ten thirty, `3:05` three oh five, `7:00` seven o'clock, `5 pm` 5 pee em, `6 am` 6 ay em.
- Fractions: `1/2` a half, `1/3` a third, `2/3` two thirds, `1/4` a quarter, `3/4` three quarters. `24/7` twenty four seven. Dates like `7/3/1839` and `9/11` are left as written.
- Units right after a number: km, kg, cm, mm, ml, km/h, mph, ft, lb, lbs, GB, MB, KB, TB become the full word (5 km: 5 kilometers, 1 kg: 1 kilogram).
- Degrees: `20°C` twenty degrees Celsius, `°F` Fahrenheit.
- Decades: `1990s` nineteen nineties, `2000s` two thousands, `'80s` eighties.
- Roman numerals: after War, `World War II` two, `World War I` one. After a ruler's name, `Henry VIII` the eighth, `Louis XIV` the fourteenth. Part II, Chapter IV stay as written.
- Titles: `Mr.` mister, `Mrs.` missus, `Ms.` miss, `Dr.` doctor, `Prof.` professor before a name; `Jr.` junior, `Sr.` senior; `Mt.` mount before a name.
- `&` becomes "and".
- The at sign: `@` alone is spoken "at" ("20 loaves @ 10 cents"), a handle `@name` is "at name", an address `name@host.net` is "name at host dot net". Captions keep the written `@`. Added 16 Dec 2026 for the `at` reel; rules version 2.
- Names of people and places are never guessed. If Kokoro misreads a name, add it to the `pronounce` map of that script.

Captions: one script word can become several spoken words (`10x` becomes two, `FBI` three). Each spoken word remembers the script word it came from, and the alignment merges them back, so `timing.json` still has exactly one entry per script word, with the written form. Checked in the self test and on the audio samples.

Checks and preview:
- `python3 scripts/pronounce.py --self-test` runs the examples above.
- `python3 scripts/pronounce.py "It grew 10x."` prints the spoken text.
- `python3 scripts/pronounce.py --script ok2` prints each scene's narration and the text sent to Kokoro.

Cache (VERSION is 2 since the @ rule; ok2's spoken text did not change, but its next `npm run tts -- ok2` re-voices the scenes once): `VERSION` in `scripts/pronounce.py` is part of the scene cache key in `tts.mjs`. Bump it when a rule changes the spoken text, so the next `npm run tts -- <slug>` re-voices the scenes. Existing VO files are not touched until then.

## Pronunciation by ear (`scripts/asr-check.py`, added 17 Dec 2026)

npm run tts ends with it; `npm run asr -- <slug>` runs it alone (`--compare-only` re-judges stored transcripts after a rule change). Local only: faster-whisper small.en (int8, deterministic: temperature 0, no conditioning) and espeak-ng phonemes from .venv-tts. It transcribes every scene whose audio changed, compares the spoken text with what it heard by sound, and writes `content/<slug>/asr.json` (committed). npm run validate reports each issue as pron-asr and a missing or stale file as asr-missing; it never transcribes.

- A differing block passes when its joined phonemes are similar enough (SIMILAR 0.6) after merging vowels and voicing, so respellings and homophones pass ("know yuse", "Read" as Reed).
- Scenes with a number get a second pass with a prompt that makes the recogniser write numbers as words; only number blocks are judged from it, because the plain pass writes digits and hides "one eight three nine" for 1839.
- Always an issue: a dropped negation ("didn't" heard as "did"), and spelled letters heard as an ordinary word (BBN heard as "Bibbon").
- Evidence and self test: `npm run asr:selftest` (test/asr/cases.json): Kokoro-voiced misreads (skipped @, year digit by digit, acronym as a word, dropped negation, dropped number word) are caught, and every scene of at, ok2, hello and ok passes. Cost about 15 s per reel on 4 threads.
- It cannot hear stress, a vowel that is only a little off, or a name the recogniser does not know. Listen to any scene it flags.

## Small machines
The target is a VM with about 1.5 CPU and 6 GB RAM. `KK_THREADS` (default 2) caps the alignment and ONNX threads. The Kokoro and Whisper models together stay well under 2 GB of RAM. Run TTS and rendering one after the other, never together (render.mjs uses one worker unless `KK_CONCURRENCY` is set).

Measured on the 8-core dev box: about 3 to 4 s of work per scene of 5 to 9 s audio, including the alignment.

## Licence
Kokoro-82M: Apache-2.0 code and weights, fine for YouTube. Judge the mp3s by ear and change `voice.kokoro.voice` if you prefer another voice.
