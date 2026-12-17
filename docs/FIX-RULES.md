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
- Rule: a hook sticker must be fully visible and must not sit on the title. Do not add a sub chip that repeats the caption or that the title covers. If the caption already says those words, leave the sub out. Checked by `npm run layout` (errors sticker-title, sub-caption and sub-repeat).

### 3. Storyboard no longer matched the script

- Problem: after the hook layout changed, `content/at/storyboard.md` still described the old envelope position and the removed sub chip.
- Fix: storyboard updated to the lower-left envelope and no sub chip (commit `027e119`).
- Rule: when a layout prop changes, update `content/<slug>/storyboard.md` in the same change.

### 4. `@` must be spoken "at"

- Problem: a symbol can be skipped or read wrong by the voice.
- Fix: `scripts/pronounce.py` speaks `@` as "at", including `@name` and `name@host.net`. Captions keep the written `@`. Rules VERSION 2. The script `pronounce` map still wins for years and acronyms: `1536` "fifteen thirty six", `1971` "nineteen seventy one", `BBN` "bee bee en", `ARPANET` "arpa net".
- Rule: already in `docs/TTS.md`. Captions show the written symbol. Only the spoken text changes.

## Found in the `at` video, fixed 17 Dec 2026

These were in `out/at.mp4`. The layout is fixed now; the videos `out/at.mp4` and `out/ok2.mp4` still show the old layout until the user asks for a new render.

### 5. Hook captions cover the title when the title has several lines (fixed)

- Where: hook, title lines "@ IN EVERY" and "EMAIL?" under the kicker. "@ IN EVERY" also wrapped, so the title had three rows.
- Problem: the caption chips sat on the bottom of "EMAIL?" and covered the lower part of those letters. Title bottom y 1475, caption top y 1378.
- Why it showed up here: `at` has two title lines, and the first one wrapped. The ok2 hook has one short line, "O.K.?", so its captions sit below the title with space.
- Fix: the hook now picks its title size itself (`src/lib/hookFit.ts`, used by `Hook` in `src/scenes/index.tsx`). It starts from `props.size` (default 330) and steps down by 2 until the bottom of the last title line, with its paper backing and the sub chip, is at or above y 1362 in the layout model, which leaves room for the camera push. `at` gets size 278 instead of 330 and keeps its three rows. ok2 and layout-test stay at 330.
- Rule: a hook title, with its backing, must end above the caption band, whatever the number of lines. Do not set a smaller `size` by hand for this; the hook shrinks the title only when needed. Checked by `npm run layout` (error title-caption), which uses the same fitted size.

### 6. Stamp covers the sticker it is meant to label (fixed)

- Where: `typewriter`, stamp "LATE 1800s" at `x: 430, y: 1060`, size 90.
- Problem: the stamp covered the bottom of the @ keycap (32% of the @ at the slam peak). At the slam peak it also covered the wrapped caption "SOME TYPEWRITERS GAVE" (two caption rows reach up to about y 1238).
- Fix: in `content/at/script.json` the stamp moved to `x: 260, y: 160`, size 52. It sits on the lined paper at the top left, above the headline. A first try put it between the headline and the keycap (`x: 360, y: 640`, size 64): that cleared the @ and the captions, but the second headline line "KEY." drops in later and landed on the stamp. The stills at every caption showed it, the layout check does not model headlines. reel.json regenerated with `npm run tts -- at` (voice cached, unchanged).
- Rule: a stamp may sit near a sticker, but it must not cover the sticker's subject (here the @ on the key), at the slam peak or settled. It must also clear every caption, including a wrapped second row. Check the slam frame too, because the stamp is about 1.84x at the first visible pose. When the space under a sticker is taken by the captions, put the stamp above the sticker or make it smaller, and check the late still too, because a headline line can arrive after the stamp. Checked by `npm run layout` (errors stamp-subject for stickers with a `subject` box in assets/cutouts.json, and stamp-caption).

### 7. Clipping stamp hangs off the paper (fixed)

- Where: `at` `shop`, stamp "EACH"; ok2 `clipping`, stamp "ALL CORRECT".
- Problem: the stamp sat on the bottom-right corner of the sheet and hung off the paper: 41% of EACH and 38% of ALL CORRECT were outside.
- Fix: in `src/components/Clipping.tsx` the stamp moved from `right: 6, bottom: -34` to `right: 84, bottom: 24`, its font went from 64 to 52 px, and it scales around its bottom centre (`transformOrigin: "50% 100%"`), so the slam grows upward and sideways, not down past the paper edge. Both stamps now stay inside the sheet at the slam peak and settled. The smaller stamp also keeps the ok2 peak clear of the quote line "like sparks, upward." and the note.
- Rule: a clipping stamp must stay on its paper at every slam frame, peak included. The position is fixed in `Clipping.tsx`, so a change there must be checked on every reel with a clipping stamp (at, ok2, layout-test, ok). Do not change it for one reel alone. Checked by `npm run layout` (error stamp-paper, checked on every slam frame from stampAt + 2).

### 8. ok2 hook sub chip repeated the narration (fixed)

- Where: ok2 hook, `sub: "a hundred times a day"`.
- Problem: the narration says "You say it like a hundred times a day", so the sub chip repeated a caption (rule 2).
- Fix: removed the sub from `content/ok2/script.json`. The hook still has the kicker, the big "O.K.?" and the newspaper sticker, so it does not look empty. reel.json regenerated with `npm run tts -- ok2`; only cache hashes changed, the voice and word timing are the same.
- Rule: no sub chip that repeats the narration or a caption. Leave it out. Checked by `npm run layout` (error sub-repeat).

## Found on `hello` (17 Dec 2026, stills only, no video)

### 9. Hook title ran into the captions under the camera push-in

- Where: hello hook, first title "HELLO ON / THE PHONE?".
- Problem: hookFit measured the title at rest. The scene camera scales up to 1.07x, so at the late hook captions the backing bottom reached y 1405, below the caption top at 1378. The first title also ran past the 70 px side safe zone and wrapped as "THE / PHONE?".
- Fix: src/lib/hookFit.ts now wraps title rows at 900 px (HOOK_WRAP) and shrinks the title until the backing clears every hook caption at its first and last frame under the camera. The title row div has `maxWidth: HOOK_WRAP + 40`. hello also uses the shorter title "HELLO?". at keeps size 278 and ok2 330; at's wrapped rows "@ IN / EVERY" now start inside the side safe zone instead of at x 20.
- Rule: a hook fit or check must include the scene camera and the side safe zone. Checked by `npm run layout` (hook-caption at caption first and last frames, title-side).

### 10. Cutout headline covered the top of its sticker

- Where: hello bell and girls, figures at y 640.
- Problem: the headline is centred in y 240 to 920 and the stickers sat inside it.
- Fix: moved the figures to y 770 and 780.
- Rule: a cutout figure starts below its headline block. Checked by `npm run layout` (headline-sticker: more than 4% of the figure or 2% of its subject).

### 11. Stamps and list fates landed at the very end of the scene

- Where: hello girls stamp (0 frames before the cut), letter stamp (4), rivals fates (8).
- Problem: the detail appears and the scene cuts before anyone can read it.
- Fix: earlier cues (letter stampCue "heard", rivals fateCue "lost") and a longer girls line ("The name stuck around for decades.").
- Rule: a stamp, fate, map tag or chart bar must be settled at least 20 frames before the scene ends. Checked by `npm run layout` (late-cue warning: stamp settled at +16, fate +6, tag pin+30, bar at its cue). at shop and pick and ok2 clipping still warn; see their storyboards.

### 12. Wrapped caption touched the chart card

- Where: hello spread, caption "ABOUT FIFTY / THOUSAND".
- Problem: the chart region ended at bottom 560 while every other card region uses CAPTION_CLEAR (660), so the card reached y 1265 and a wrapped caption (top about 1238) touched it.
- Fix: ChartScene region bottom is CAPTION_CLEAR in src/scenes/index.tsx; the card now ends at about y 1218.
- Rule: every card region ends at CAPTION_CLEAR. Checked by `npm run layout` (card-caption for chart and list, text-caption for text lines and footer).

### 13. Chart sat empty for 3.5 s

- Where: hello spread, first bar cued on "1880".
- Problem: the empty axes waited for the year while the narration had already said the number.
- Fix: barCues[0] is "fifty".
- Rule: cue a bar on its number or the first word about it, not on a later label. Eye only: look at the scene's key frames.

### 14. Stamp on dark sticker paper was hard to read

- Where: hello girls stamp over the switchboard cords, bell stamp over the handset.
- Problem: stamps blend with multiply, so red on dark blue nearly vanishes.
- Fix: moved the girls stamp onto the cream panel (y 850) and the bell stamp onto the tan body (x 425).
- Rule: a stamp sits on light paper. Checked by `npm run layout` only for clearly dark paper (stamp-dark: mean luminance under 0.45 on more than 30% of the stamp). Busy mixed paper is stamp-busy (model, sticker pixels: 35% or more dark pixels under the stamp) and stamp-busy-px (`npm run validate -- <slug> --pixels`, real rendered pixels, 40%). at pick "@ = AT" on the terminal screen bars is a kept true finding.

### 15. Clipping stamp can cover the last body line or the note

- Where: hello-bad fixture, a long body and a long stamp.
- Problem: the clipping stamp position is fixed, so a longer body or note runs under it.
- Fix: keep the body short and the stamp short ("NO BELL").
- Rule: the stamp stays off the clipping text and note. Checked by `npm run layout` (stamp-text, from stampAt + 4, body wrapped at 848 px including the caret).

### 16. Sticker under the captions

- Rule: a caption covering more than 15% of a figure warns, covering its marked subject is an error (sticker-caption).

### 17. The check timed cued figures wrong

- Where: scripts/layout-check.mjs sticker-caption, found 17 Dec 2026 while closing the check gaps.
- Problem: a figure with a `cue` was timed from its fixed `at` fallback, not from the cue word, so a figure landing late could be judged against the wrong caption.
- Fix: the model times figures like CutoutScene (cue word first, then `at`, then 4 + 6 per figure).
- Rule: every timing in the model comes from the same rule as the engine; when a scene starts using a cue, the model must too.

### 18. Dead air and parts the check never modelled

- Where: hello spread before its fix (empty chart card for 110 frames), at theories (104) and ok2 guesses (134, backdrop only until the first list card), ok2 world (scatter dots 3 frames before the cut).
- Problem: nothing in the check measured how long a scene shows nothing new, and maps, tags, lists, charts, footers and clipping cards were only partly modelled, so these needed the eye.
- Fix: new gate codes empty-stage, static, map-*, tag-side, list-fit, chart-fit, card-top, clip-caption, headline-side, footer-side, stamp-headline, stamp-frame, stamp-safe, and more late-cue sources (docs/ANALYSIS.md). One bad and one good fixture scene per code (test/layout/make-fixtures.mjs).
- Rule: a finding the eye had to catch becomes a gate code with a fixture, so the next reel does not need the eye for it.


- A disputed origin stays disputed. The narration says people still argue, and the list has no winner and no struck card. Do not state one origin of `@` as fact. Sources: `docs/SOURCES.md`.
- `at` is 69.37 s, only 0.63 s under the 70 s limit. Leave room under 70 s when adding a beat.
- Use a fact the sources share. hello's first print of "hello" is dated 18 Oct 1826 by some and 18 Jan 1826 by others, so only the year is said. Phone counts differ by source, so the narration rounds ("about fifty thousand", "around 1.4 million") and skips 1910.
- AI stickers drift to modern objects (rotary dials, USB plugs, headphones). Check era details on every try and keep failed tries in assets/prompts/<name>.txt.
