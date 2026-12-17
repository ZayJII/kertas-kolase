# Humanizer: strip AI slop from narration and on-screen text

Narration should sound like a person talking, not a model summarizing. The same goes for every piece of text drawn in the video. This tool flags the usual tics and can apply a first, mechanical pass. It is a field guide, not a verdict, and not a substitute for a rewrite by ear.

## Rule (16 Dec 2026)
Narration **and on-screen video text** must not use AI punctuation such as long dashes, or AI-sounding phrasing.
On-screen text means every string in scene props (titles, kickers, clipping body, headlines, labels, stamps, footers, notes, chart notes) in both script.json and reel.json, plus the caption words.
Middle dot separators such as "O.K. · since 1839" are fine.

Dash punctuation that is caught (error, in VO and on screen):
- em dash, en dash, horizontal bar, figure dash, minus sign, two-em and three-em dash
- double hyphen "--"
- a single hyphen used as a dash: next to a space ("correct -and", "wait- what?", "so - this"), or glued to punctuation ("o.k.- all correct")
Not caught: hyphens inside words (well-known, HAIR-REMOVER), negative numbers (-5), number and date ranges (1839-1840, 3.193-194).

On-screen text also gets the contrast-trick, stock phrase, AI vocabulary, essay opener and stock hook checks. Triplets, poetic closers and question counts only apply to sentence-like on-screen text (4+ words), so labels, place names and short chips are not flagged for being short.

Dash punctuation is an error wherever it appears: npm run check exits 1, and render refuses (exit 1) while any dash remains, in VO or on screen. The dash refusal cannot be overridden with --allow-slop.
--fix turns dash punctuation into a comma, or a period when the next word starts with a capital. After "o.k." it uses a comma, because that dot ends an abbreviation. --fix updates the on-screen props in script.json and in reel.json together and leaves timing and audio alone. If VO text changed, re-run npm run tts. Other on-screen AI phrasing is only flagged, for a rewrite.
npm run check also fails when reel.json props or VO differ from script.json, because reel.json is what gets rendered.

## Sources
- **[WIKI]** Wikipedia:Signs of AI writing, checked 29 Nov 2026 (https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing). The page is descriptive, aimed at Wikipedia drafts, and the "AI vocabulary" list has shifted by model era (delve/tapestry/testament peaked in the GPT-4 years; mid-2026 lists words like foster, leverage, multifaceted, universally). We still flag the older words because they show up in prompts and older output, plus the formulaic frames around significance ("stands as a testament", "evolving landscape").
- **[HOUSE]** This project's existing narration rules: casual spoken phrasing, varied sentence length, no em/en dashes, no "X isn't Y, it's Z" / "bukan X, tapi Z", no tidy triplets, no poetic closers.
- **[OWN]** Indonesian chatbot tics we added (di era modern ini, tidak dapat dipungkiri, merupakan sebuah, menggarisbawahi, krusial, mari kita…). Not from the Wikipedia page.

A hit means "look at this line." It does not prove a model wrote it. Do not synonym-swap just to silence the detector.

## Commands
```bash
npm run lint:selftest                 # bad / good / rewrite checks, plus dash and on-screen checks
npm run check -- ok2                  # structure + slop report
node scripts/humanize.mjs ok2         # same report
node scripts/humanize.mjs ok2 --fix   # deterministic rewrite (backs up to script.pre-humanize.json)
node scripts/render.mjs ok2           # refuses if slop >= 20; warns at 8; override with --allow-slop
```

## Score
Each finding has points. The script score is the worst scene, plus 2 for each extra dirty scene, capped at 100.

| points | level | render |
|---|---|---|
| 0 to 7 | clean | go |
| 8 to 19 | warn | go, with a warning |
| 20+ | refuse | exit 1 unless `--allow-slop` |

Typical weights: contrast-reveal 12, dash punctuation 8, poetic closer 4, stock phrase / puffery 4, vocab word 3, triplet / stock hook / extra questions 3, uniform or all-long sentences 2.

`--fix` only applies reliable edits: strip dashes, replace known slop words and filler phrases, drop Moreover/Selain itu openers, and break a simple "A, B, and C" into two sentences. It will not invent a new line. Contrast-reveals, rhetorical hooks, and poetic closers stay flagged on purpose, for a human (or the assistant, using the prompt below) to rewrite.

## Prompt template (assistant rewrite)

Use this when `--fix` leaves findings, or when writing a new script. Paste the flagged scenes. Keep every fact that was already in the line. Do not add new claims.

```
Rewrite the narration below so it sounds like a person talking out loud, not an article or a model.

Rules:
- Casual spoken phrasing. Contractions are fine. Varied sentence length: mix a short beat (3 to 6 words) with a longer one.
- No em dashes or en dashes, and no hyphen used as a dash. Use a comma, a period, or "and".
- The same punctuation and phrasing rules apply to on-screen text (titles, clippings, labels, captions).
- No contrast tricks: "it's not X, it's Y", "not just X, but Y", "X isn't Y, it's Z", or Indonesian "bukan X, tapi Z" / "tidak hanya X, melainkan Y".
- No tidy triplets ("A, B, and C"). Two things, or two sentences.
- No stock openers (Imagine, Picture this, Have you ever, Let's dive, Mari kita, Bayangkan, Tahukah kamu).
- No essay glue (Moreover, Furthermore, Additionally, In today's world, it is important to note, at the end of the day, tidak dapat dipungkiri, hal ini menunjukkan bahwa, merupakan sebuah).
- No significance puffery (testament, pivotal, evolving landscape, stands as a reminder, memainkan peran penting).
- No poetic or moral closer (and that's why, the rest is history, pada akhirnya, only time will tell). End on a fact or a dry payoff.
- Keep the language of the original (English or Indonesian). Keep names, dates, and numbers exactly.
- One idea per line is good. One question per scene is plenty.

Flagged lines:
[id] [finding]
[original VO]

Write only the rewritten VO for each id, and a one-line note of what you changed.
```

## Workflow
Write `content/<slug>/script.json` → `npm run check -- <slug>` → if dirty, `node scripts/humanize.mjs <slug> --fix` → if still flagged, rewrite with the prompt → `npm run tts -- <slug>` → `node scripts/render.mjs <slug>`.
