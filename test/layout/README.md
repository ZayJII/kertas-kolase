# Layout fixtures

Frozen reel.json copies (word timing kept, no audio) for `npm run layout:selftest` (scripts/layout-check.mjs --self-test). Each fixture must produce exactly the findings listed in expected.json (scene:kind, notes excluded).

| fixture | what it is | must find |
|---|---|---|
| at-bad | at with the problems fixed in commit 175303b put back: stamps pick and first at y 1190 (FIX-RULES 1), hook envelope at x 640 y 70 and sub "yours too" (FIX-RULES 2) | F1, F2 and the open at issues |
| at-open | at as of 17 Dec 2026 | open issues FIX-RULES 5, 6, 7 only, nothing on the fixed parts |
| ok2-ref | ok2 as of 17 Dec 2026 | no error; warnings for the clipping stamp off its paper (same Clipping.tsx issue as FIX-RULES 7) and the sub chip that repeats the narration |

When the engine layout changes on purpose (src/), update the model in scripts/layout-check.mjs first, then the fixtures. Do not edit expected.json just to make a failing run pass.
