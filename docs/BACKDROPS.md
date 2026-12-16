# Adaptive backdrops

The cut-paper collage behind each scene changes with what the scene is about. The moon and clouds are one option out of six, used only when the scene fits it.

Code: `src/lib/backdrop.ts` (the rules, shared by Remotion and `npm run check`) and `src/cutpaper/Backdrops.tsx` (the paper pieces).

## The six backdrops
| name | base sheet | pieces | fits |
|---|---|---|---|
| `night` | dusty blue #556F86 | crescent moon, small stars, clouds, four hill ridges (last one coral) | night, sleep, dreams, space, ghosts, mystery |
| `city` | light khaki #C3B189 | coral sun, flat cream cloud strips, far skyline (dusty blue light), near buildings with cut-out windows, street with cream dashes | cities, towns, named places, politics, elections, money, business |
| `desk` | khaki #A3926A (kraft desk) | folded ruled sheet with coral margin, blue index card, note cards, envelope with coral seal, coral pencil | words, letters, writing, newspapers, books, school, numbers |
| `hills` | pale dusty blue #9CB0B9 | coral sun, cream clouds, layered sage / teal / khaki hills, cut pines | nature, farms, weather, plants, animals, outdoors |
| `interior` | light sage #AAB197 | window with sky behind cut-out panes, framed picture, cream rail, wainscot, floor, oval rug, potted plant | home, family, rooms, everyday habits, friends |
| `map` | slate teal mid #5B7A7C (sea) | cut-paper land, wave strips, coral dashed route, compass rose | world, countries, travel, languages, spread |

All pieces use the collage palette only (dusty blue, khaki, slate teal, sage, cream, coral #C9573C and their light or dark tints). Coral stays an accent: one or two pieces per backdrop.

## How a backdrop is picked
1. `props.backdrop` on a scene always wins (one of the six names).
2. A top-level `"backdrop"` in script.json sets every scene that has no `props.backdrop`.
3. Otherwise each backdrop gets a score:
   - scene type bonus: `world` +4 map, `map` +4 city, `clipping` +4 desk, `chart` +2 desk, `list` +1 desk, `cutout` +1 interior;
   - +1 for each of its keywords found in the scene (narration plus the visible props; cue words, asset paths and style keys do not count);
   - +0.5 for each keyword in the reel `title` and `topic`.
   The highest score wins. Ties follow the order night, city, desk, hills, interior, map. A scene with no score at all gets `interior`.
4. Two scenes in a row never share a backdrop. The one with the weaker score for it moves to its next best backdrop (score 1 or more) that differs from both neighbours, else to the first of interior, hills, desk, city, map that differs. Scenes set by rule 1 or 2 never move.
5. `night` is never a fallback. It only shows up when the scene words or the topic are about night, sleep, space and the like, or when it is set by hand.

Keywords live in `KEYWORDS` in `src/lib/backdrop.ts`. A trailing `*` matches any word starting with the stem (`writ*` matches "writers"); other keywords match the word or its plural.

`npm run check -- <slug>` prints the pick for every scene (`backdrops hook=desk boston=city ...`) and fails on an unknown backdrop name.

### ok and ok2 ("Why do we say OK?")
| scene | ok | ok2 | why |
|---|---|---|---|
| hook | desk | desk | a word's origin: "word" + topic |
| world | | map | world type, Jakarta, Lagos |
| boston | city | city | map type + Boston (beats the newspaper words) |
| clipping | desk | desk | clipping type, newspaper, letters, jokes |
| others | interior | interior | desk is taken by the clipping, nothing else scores, so the quiet fallback |
| vanburen | city | city | map type, President, New York, Kinderhook, election |
| outro | desk | desk | "the word" |

No scene in these reels gets the moon and clouds.

## Paper effects on every backdrop
- Each piece is matte paper with the shared fibre grain, a thin lighter cut rim, and a soft shadow.
- Depth (z from 0 far to 1 near) sets the shadow: near pieces cast a longer, softer, slightly darker shadow, so the stack reads as real layers.
- Cut-out holes (city windows, the window panes, the picture frame) are real holes in the sheet, so the layer behind shows through with its own rim.
- Settle-in: at the start of a scene the pieces drop into place from below in stop-motion steps, near layers travelling further.
- Parallax: over the scene, near layers drift more than far ones, against the slow camera push.
- Hand-moved jitter: every so often a piece re-sits with a tiny tilt (well under a quarter degree), like a stop-motion cut-out.
- Scene change: a cream sheet and a sheet in the previous backdrop's base colour slide off upward.

Keep it calm: about 8 to 15 pieces per backdrop, nothing in the middle third where the content sits, no stains, no torn fuzz, no cardboard.

## Adding a backdrop
Add the name to `BACKDROPS`, give it `KEYWORDS`, a `BASE` colour and a builder in `build` (Backdrops.tsx), then render `npx remotion still src/index.ts BackdropTour out/x.png --frame=<n>` or `npm run demo:backdrops` to look at it.
