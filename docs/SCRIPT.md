# Topic, script and storyboard rules

Rules of 16 Dec 2026. They sit on top of the duration rule, the humanizer (docs/HUMANIZER.md) and the pronunciation rules (docs/TTS.md).

## 1. Length: 55 to 70 seconds of timeline

A finished reel runs at least 55 s and at most 70 s. Measure the timeline, never the word count.

- Each scene lasts 0.2 s lead + narration length + 0.25 s tail, at least 1.8 s, rounded up to whole frames. The narration length already holds the pauses inside the voice. Sheet wipes and sound effects play inside a scene and add nothing. The numbers live in `src/lib/durations.ts` and are used by Remotion, `npm run check` and `render.mjs` alike.
- `npm run check -- <slug>` prints `timeline NN.NN s` once `npm run tts` has run, and fails outside 55 to 70 s. `npm run tts -- <slug> --silent` gives an estimate before the voice exists; trust only the real Kokoro run.
- `render.mjs` refuses a video outside the range (`--allow-duration` for a test render). Stills are always allowed.
- Budget for planning: af_heart at speed 1.0 says about 2.7 to 3.3 words a second including pauses, plus about 0.45 s per scene. So 55 to 70 s is roughly 150 to 200 narration words over 8 to 11 scenes. ok2 is 186 words, 10 scenes, 67.6 s.
- Too long: cut a whole line or merge two scenes before trimming words from every line. Too short: add a beat the story actually has (a reaction, a myth, a consequence), never filler.

## 2. Picking a topic that fits

A topic fits when it has one question and about 4 to 6 beats that each carry a picture. Check before writing:

1. **One question a viewer would ask out loud.** "Why do we say OK?" works. "The history of language" does not.
2. **Enough beats for 55 s.** You need roughly: a hook, a place or time, the first evidence, the twist or rival idea, the consequence, a payoff. Fewer than 4 real beats means padding; pick a richer topic.
3. **Not more than 70 s of story.** More than 6 or 7 beats, or more than 3 dates or names that each need explaining, will not fit. Narrow the question.
4. **Every beat has a picture this repo can draw:** a map (US or world), a clipping, a list of options, a chart, a sticker, or kinetic words. A beat that needs a real person's face needs a licensed source first (docs/ASSETS.md).
5. **Facts you can source.** At least two independent sources for each claim, logged in docs/SOURCES.md before the voice is made. Contested claims get "reportedly" or "people said", or are left out.
6. **Pick the story yourself** (the method's step 2). Do not let the model choose the topic.
7. **Safe ground.** Follow the user's posting rules: no insults or labels for people, groups, religions or officials; "diduga" or "reportedly" for unproven claims; tragedy, children and SARA topics only with care, or skip them.

## 3. Script structure

One scene = one idea = one picture. Suggested order for 8 to 11 scenes:

| beat | scene types that fit | job |
|---|---|---|
| hook | hook | the question in the viewer's words, 4 to 6 s |
| scale | world, chart | why anyone should care, optional |
| origin | map, clipping | where and when it started, with the date said once |
| evidence | clipping, list | the actual thing: quote, document, number |
| rivals or myths | list, text | what else people believed, and what happened to it |
| turn | map, cutout, text | what changed or spread it |
| consequence | cutout, chart | what that led to |
| payoff | text | a dry, factual last line that calls back to the hook |

Writing rules:
- 5 to 14 s of narration per scene. Over 14 s, split the scene; under 3 s, merge it, unless it is a deliberate beat (ok2 `lost` is 3.3 s).
- Short lines, one idea each, easy to say. Vary sentence length. Contractions are fine.
- Say each date and name the way it should sound, and add anything Kokoro might misread to the script's `pronounce` map (ok2: `Read` is spoken "Reed").
- Every visual cue word (`pinCue`, `fateCue`, `cues`, `stamp.cue`, ...) must be a word the narration actually says. `npm run check` warns when a cue is never said, because the visual then fires at a fixed time.
- On-screen text agrees with the narration (ok2 `lost`: VO "stuck around", screen "The word stuck.").
- Humanizer rules apply to narration and every on-screen string: no dashes as punctuation, no "X isn't Y, it's Z", no tidy triplets, no poetic closers, no stock openers. One question per scene is plenty.
- End on a fact or a dry callback, not a moral.

## 4. Storyboard: one rough frame per scene

Before building scenes, write `content/<slug>/storyboard.md`: one row per scene with

| id | type | backdrop | subject (middle) | foreground / stickers | on-screen text | cue word |

Rules for a frame:
- Layers back to front: backdrop, subject, foreground stickers, then text, captions and grain. Keep the middle third for the subject.
- Text stays inside the safe zone: 220 px from the top, 380 px from the bottom, 70 px from the sides. Captions sit just above the bottom zone (about y 1380 to 1500), so cards, stamps and stickers keep clear of that band. Stacked cards end at least 660 px above the frame bottom.
- Stamps never cover a face, a note or a source line. A stamp belongs on a body, a card edge or empty paper.
- Map labels must stay inside the map card. The map flips a side label that would run off the edge at the final camera position; still check the still.
- No two scenes in a row with the same picture idea. Vary backdrops (the picker does this) and scene types.

Then check it with real frames: `npm run storyboard -- <slug>` renders one still per scene at 68% of the scene and tiles them into `out/<slug>-storyboard.jpg`. Look at it before any video render. For a late detail (stamps, winners), take a single still with `node scripts/render.mjs <slug> --stills=<id>@0.95`.

## 5. Order of work

1. Topic check (section 2) and sources into docs/SOURCES.md.
2. Script (section 3) in `content/<slug>/script.json`, plus `storyboard.md`.
3. `npm run check -- <slug>`, fix humanizer findings.
4. `npm run tts -- <slug>`, then `npm run check` again for the timeline length.
5. `npm run storyboard -- <slug>`, fix layout, repeat.
6. Video render only when the user asks for it.
