# Storyboard: at ("Why is @ in every email address?")

Rough plan, one row per scene (docs/SCRIPT.md section 4). 9 scenes, 196 words, timeline 69.37 s after the real Kokoro run (af_heart, speed 1.0).
Check with real frames: `npm run storyboard -- at` (out/at-storyboard.jpg).

| id | type | backdrop | subject (middle) | foreground / stickers | on-screen text | cue word |
|---|---|---|---|---|---|---|
| hook | hook | interior | title band "WHY IS THERE AN / @ IN EVERY / EMAIL?" | envelope sticker (own drawing), lower left, below the captions | no sub chip (the caption already says "yours too") | symbol |
| shop | clipping | desk | recreated shop ledger, "@ 10 cents" marked | | ACCOUNTS, stamp EACH inside the lower right of the ledger, note "illustration, not a real ledger" | loaves, each |
| theories | list | interior | two cards: AD "a monks' shortcut", 1536 "jars of wine"; nobody wins or loses (contested) | | card text | monks, letter |
| typewriter | cutout | desk (set) | @ keycap sticker | stamp LATE 1800s on the lined paper at the top left, above the headline, clear of the headline, the @ and the captions | "Its own / key." | late, own, typewriters |
| bbn | map | city | US map, pin on Cambridge MA, 1971 | | label CAMBRIDGE 1971, tag "BBN · ARPANET" | cambridge |
| pick | cutout | interior | terminal + @ keycap | stamp "@ = AT" under the terminal | "Never in / a name." | never, name, meant |
| first | cutout | desk | two terminals side by side | stamp SIDE BY SIDE under them | "Entirely / forgettable." | entirely, forgettable, sitting |
| names | world | map | whole world, dot burst | pins SNAIL (Rome), LITTLE DOG (Moscow), LITTLE MOUSE (Taipei) | labels | everyone, italians, russians, taiwan |
| outro | text | city | kinetic words | | "An old shop / symbol.", footer "@ · email since 1971" | old, symbol |

Notes
- The origin of the shape is contested, so the narration says "people still argue" and "some say" / "others point to". The list has no winner and no struck card.
- No real face: Tomlinson is named, not shown. Stickers are own drawings (scripts/make-at-stickers.py).
- "@" is spoken "at" by the general pronunciation rule; captions keep "@".
- Stamps blend with multiply, so they sit on light paper (key face, empty desk), not on the dark keyboards.
- Open late-cue warnings (17 Dec 2026, layout check): shop stamp EACH settles after the scene ends (still in its slam at the last frame) and pick stamp "@ = AT" settles 12 frames before the cut. Left as is because this pass only validated hello; before the next at render, cue them earlier or lengthen the line.
