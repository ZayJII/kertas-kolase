# Changelog

## papercutdrop 0.1.0 (16 Dec 2026)
- New local repo, copied from vox-reels branch grok/dua-gaya, commit 1261c1c, on 16 Dec 2026. Own history, no remote. vox-reels stays a separate project.
- One look only: the digital cut-paper collage (dusty blue construction paper, fibre grain, scissor-cut edges, lighter rims, soft shadows; dusty blue, khaki, slate teal, sage, cream, coral #C9573C).
- Removed: blueprint (Coret Cetak Biru) and rough.js, the older torn-paper vox look, the older papercut variant, the karton (cardboard) variant, and the adaptive style pick (scripts/style-choose.mjs, npm run style). Old style/variant fields are ignored.
- Removed demo content for other looks; kept ok and ok2.
- Kept: humanizer checks on narration, on-screen text and captions (dash punctuation is an error), Kokoro-only narration, render pipeline, small-machine defaults.

## History carried over from vox-reels
- 1261c1c: Humanizer checks on-screen text and captions too: long dashes, double hyphen and hyphen-as-dash are errors in VO and props.
- 06e6287: The vox style renders the cut-paper collage by default.
- 0.3.0: Humanizer slop detection and score. 0.2.0 and 0.1.0: pipeline, scene types, ok and ok2 demos.
