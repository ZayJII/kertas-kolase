# Fix rules for the next reel

Written 16 Dec 2026 from the reel `at` ("Why is @ in every email address?"), including the finished video `out/at.mp4`. Layout findings from finished reels are recorded here as problem, fix, rule. The condensed checks are in AGENTS.md.

Caption band: captions sit with `bottom = SAFE.bottom + 40` (SAFE.bottom is 380), so a one-line caption occupies about y 1378 to 1500 of the 1080x1920 frame. A wrapped second line grows upward from there. Keep stamps, stickers and titles out of that band, including while a stamp is at 2.2x.

## Found and fixed on `at`

### 1. Cutout stamp covered the captions, including during the slam

- Where: `pick` stamp "@ = AT" and `first` stamp "SIDE BY SIDE", both at `y: 1190`.
- Problem: the settled stamp sat on the captions. The slam starts at `scale(2.2 - 1.2 * st)` in `src/scenes/index.tsx`, so the stamp is more than twice as big at the start and reaches farther down.
- Fix: raised `pick` to `y: 890` and `first` to `y: 810` (commit `175303b`). After the video, both stamps stay above the captions during the slam and after it settles.
- Rule: place a cutout stamp so its box at 2.2x scale stays above the caption band, and clear of faces and map labels. Judge the slam frame, not only the settled frame. Default stamp `y` is 1100, which is too low once the slam grows. Checked by `npm run layout` (error stamp-caption).

### 2. Hook sticker was hidden, and the sub chip was covered

- Where: hook, envelope sticker at `x: 640, y: 70`, plus `sub: "yours too"`.
- Problem: the sticker sat up in the title area and was not readable as a sticker. The sub line "yours too" was always covered, and the caption already says "yours too".
- Fix: moved the envelope to `x: 40, y: 1530`, lower left, below the captions, and removed the sub (commit `175303b`).
- Rule: a hook sticker must be fully visible and must not sit on the title. Do not add a sub chip that repeats the caption or that the title covers. If the caption already says those words, leave the sub out. Checked by `npm run layout` (errors sticker-title and sub-caption, warning sub-repeat).

### 3. Storyboard no longer matched the script

- Problem: after the hook layout changed, `content/at/storyboard.md` still described the old envelope position and the removed sub chip.
- Fix: storyboard updated to the lower-left envelope and no sub chip (commit `027e119`).
- Rule: when a layout prop changes, update `content/<slug>/storyboard.md` in the same change.

### 4. `@` must be spoken "at"

- Problem: a symbol can be skipped or read wrong by the voice.
- Fix: `scripts/pronounce.py` speaks `@` as "at", including `@name` and `name@host.net`. Captions keep the written `@`. Rules VERSION 2. The script `pronounce` map still wins for years and acronyms: `1536` "fifteen thirty six", `1971` "nineteen seventy one", `BBN` "bee bee en", `ARPANET` "arpa net".
- Rule: already in `docs/TTS.md`. Captions show the written symbol. Only the spoken text changes.

## Found in the `at` video and not fixed yet

These are still in `out/at.mp4`. Do not treat them as accepted.

### 5. Hook captions cover the title when the title has several lines

- Where: hook, title lines "@ IN EVERY" and "EMAIL?" under the kicker. Frames around 1.0 s and 2.2 s.
- Problem: the caption chips ("EVERY EMAIL ADDRESS", then "@ IN IT.") sit on the bottom of "EMAIL?" and cover the lower part of those letters. The gaps between chips also show the coral strip of the title.
- Why it showed up here: `at` has two title lines. The ok2 hook has one short line, "O.K.?", so its captions sit below the title with space.
- Rule: a hook title must end above the caption band. If the title needs two or more lines, shrink the title or use fewer lines so the last line stays above the captions. Check a hook frame while a caption is on screen. Do not assume the ok2 hook layout is safe for a longer title. Checked by `npm run layout` (error title-caption).

### 6. Stamp covers the sticker it is meant to label

- Where: `typewriter`, stamp "LATE 1800s" at `x: 430, y: 1060`.
- Problem: the stamp covers the bottom of the @ keycap. The stamp text and the caption stay readable.
- Rule: a stamp may sit near a sticker, but it must not cover the sticker's subject (here the @ on the key). Check the slam frame too, because the stamp is 2.2x at the start. Checked by `npm run layout` for stickers with a `subject` box in assets/cutouts.json (error stamp-subject); at_keycap has one. At the slam peak "LATE 1800s" also covers the caption "SOME TYPEWRITERS GAVE" (error stamp-caption).

### 7. Clipping stamp hangs off the paper

- Where: `shop`, stamp "EACH".
- Problem: the stamp sits on the bottom-right corner of the ledger and hangs slightly off the paper. "EACH" is still readable.
- Why it was left: the position is fixed in `src/components/Clipping.tsx` (`right: 6, bottom: -34`). `script.json` cannot move it. Changing that file also changes ok2.
- Rule: a clipping stamp must stay on its paper. If it hangs off, the fix is in `Clipping.tsx`, and every reel that uses a clipping stamp must be checked afterwards, including ok2. Do not change it for one reel alone. Checked by `npm run layout` (warning stamp-paper). The ok2 stamp "ALL CORRECT" hangs off the same way.

## Also kept from making `at`

- A disputed origin stays disputed. The narration says people still argue, and the list has no winner and no struck card. Do not state one origin of `@` as fact. Sources: `docs/SOURCES.md`.
- `at` is 69.37 s, only 0.63 s under the 70 s limit. Leave room under 70 s when adding a beat.
