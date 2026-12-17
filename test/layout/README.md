# Layout fixtures

Frozen reel.json copies (word timing kept, no audio) for `npm run layout:selftest` (scripts/layout-check.mjs --self-test). Each fixture must produce exactly the findings listed in expected.json (scene:kind, notes excluded).

| fixture | what it is | must find |
|---|---|---|
| at-bad | at with the problems fixed in commit 175303b put back: stamps pick and first at y 1190 (FIX-RULES 1), hook envelope at x 640 y 70 and sub "yours too" (FIX-RULES 2) | still fails: F1, the repeated sub, and the old typewriter stamp. The hook title, sub chip and sticker findings of FIX-RULES 2 and 5 no longer appear because the hook now shrinks a tall title by itself, and the clipping stamp stays on its paper |
| at-before-fix | at as of 17 Dec 2026, before the O5 to O7 fixes | the old typewriter stamp only (FIX-RULES 6); the hook title and clipping stamp are fixed in the engine |
| ok2-before-fix | ok2 as of 17 Dec 2026, before the sub chip and clipping fixes | the sub chip that repeats the narration (error since the fix) |
| at-fixed, ok2-fixed | at and ok2 after the fixes of 17 Dec 2026 | the same late-cue warnings as at and ok2 |
| hello-before-fix | the first hello reel.json, 17 Dec 2026 | headline over the bell and girls stickers, late letter stamp, late rivals fates, late girls stamp |
| hello-bad | synthetic hello with one problem per new check: long kicker, bell figure under the captions, long clipping stamp and body, four list cards at 150, five outro lines, small stamp on the dark cords | title-side, sticker-caption, stamp-text, card-caption, text-caption, stamp-dark |
| hello | the live reel | nothing |
| at, ok2 | the live reels in content/ | warnings only, all true findings checked on stills: at shop and pick late-cue, theories empty-stage, typewriter stamp-safe, pick stamp-busy; ok2 world (scatter dots) and clipping late-cue, others card-top, guesses empty-stage |
| checks-bad | synthetic, made by make-fixtures.mjs: one scene per new check of 17 Dec 2026 (scene id = the code it must trigger), silent timing | each scene its own code; a few scenes also trip a neighbour check (stamp-frame also stamp-subject, map-edge also map-clip, card-top also card-caption, clip-caption also card-top, empty-list also static) |
| checks-good | the same 21 scenes with the problem removed | nothing |

The older fixtures gained the new codes too (empty-stage, stamp-busy, stamp-safe, card-top, late-cue on scatter dots); each was checked on a still before it went into expected.json.
Regenerate the synthetic pair with `node test/layout/make-fixtures.mjs` after changing it. The pixel pass has its own fixtures in test/visual/, the ear check in test/asr/cases.json.

When the engine layout changes on purpose (src/), update the model in scripts/layout-check.mjs first, then the fixtures. Do not edit expected.json just to make a failing run pass.
