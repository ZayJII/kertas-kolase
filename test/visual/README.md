# Visual fixtures

`npm run visual:selftest` (scripts/visual-check.mjs --self-test) renders the frame before each cutout stamp lands for the reels below and must find exactly the findings in expected.json (scene:code). It reuses the reel.json fixtures of test/layout and the live reels in content/. Stills only, about 30 s.

| reel | must find | why |
|---|---|---|
| at | pick:stamp-busy-px | "@ = AT" on the terminal screen bars (63% dark), true finding, see content/at/storyboard.md |
| ok2, hello | nothing | clean stamps |
| hello-before-fix | girls:stamp-busy-px | HELLO GIRLS on the switchboard cords before the fix |
| hello-bad | girls:stamp-dark-px | small stamp on the dark cords |
| checks-bad, checks-good | the busy stamp only, nothing | synthetic one-problem-per-check reels from test/layout/make-fixtures.mjs |
