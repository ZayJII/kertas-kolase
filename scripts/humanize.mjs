#!/usr/bin/env node
// Humanizer: detect and (deterministically) strip AI slop from narration and on-screen text.
// English + Indonesian. Import the functions, or:
//   node scripts/humanize.mjs <slug>          report
//   node scripts/humanize.mjs <slug> --fix    rewrite VO in place (keeps a backup)
//   node scripts/humanize.mjs --self-test
//
// Pattern sources (a field guide, not a verdict): Wikipedia:Signs of AI writing
// as of Oct/Nov 2026, this project's house style, and common Indonesian chatbot tics.
// A hit is a reason to look, not proof a model wrote the line.

import fs from "node:fs";
import path from "node:path";

export const WARN_AT = 8;
export const REFUSE_AT = 20;

const VOCAB_EN = [
  ["delve into", "look into"], ["delve", "dig"],
  ["tapestry", "story"], ["a testament to", "proof of"], ["testament to", "proof of"],
  ["intricacies", "details"], ["intricate", "detailed"],
  ["meticulously", "carefully"], ["pivotal", "big"], ["crucial", "important"],
  ["underscoring", "showing"], ["underscores", "shows"], ["underscore", "show"],
  ["showcasing", "showing"], ["showcases", "shows"], ["highlighting", "showing"],
  ["fostering", "helping"], ["bolstered", "backed"], ["boasts", "has"],
  ["garner", "get"], ["enduring", "lasting"], ["vibrant", "lively"],
  ["multifaceted", "many-sided"], ["leverage", "use"],
  ["universally", "everywhere"],
];
const VOCAB_ID = [
  ["menyelami", "melihat"], ["menggarisbawahi", "menunjukkan"],
  ["menyoroti", "menunjukkan"], ["krusial", "penting"],
  ["permadani", "cerita"],
];

const PHRASE_EN = [
  [/\bin today's world\b/gi, "these days", "stock phrase"],
  [/\bin today's society\b/gi, "these days", "stock phrase"],
  [/\bin this day and age\b/gi, "these days", "stock phrase"],
  [/\bit is important to note that\b/gi, "", "hedging filler"],
  [/\bit's important to note that\b/gi, "", "hedging filler"],
  [/\bit's worth noting that\b/gi, "", "hedging filler"],
  [/\bit should be noted that\b/gi, "", "hedging filler"],
  [/\bneedless to say,?\s*/gi, "", "hedging filler"],
  [/\bat the end of the day,?\s*/gi, "Anyway, ", "stock closer"],
  [/\bwhen it comes to\b/gi, "about", "stock phrase"],
  [/\bplays? an? (crucial|pivotal|vital|key|significant) role\b/gi, "matters for", "puffery"],
  [/\bstands as a (testament|reminder)\b/gi, "shows", "puffery"],
  [/\bis a (testament|reminder) to\b/gi, "shows", "puffery"],
  [/\bevolving landscape\b/gi, "change", "puffery"],
  [/\bkey turning point\b/gi, "turning point", "puffery"],
  [/\bindelible mark\b/gi, "mark", "puffery"],
  [/\bdeeply rooted in\b/gi, "comes from", "puffery"],
  [/\bsetting the stage for\b/gi, "leading to", "puffery"],
  [/\bmarks a shift\b/gi, "changed", "puffery"],
  [/\bhas shaped (conversations|discussions|debate)\b/gi, "got people talking", "puffery"],
  [/\bin many ways,?\s*/gi, "", "hedging filler"],
  [/\bit's safe to say (that )?/gi, "", "hedging filler"],
  [/\bit could be argued that\b/gi, "", "hedging filler"],
  [/\bsome might say (that )?/gi, "", "hedging filler"],
  [/\bto some extent,?\s*/gi, "", "hedging filler"],
];
const PHRASE_ID = [
  [/\bdi era modern ini\b/gi, "sekarang", "frasa klise"],
  [/\bdi zaman sekarang ini\b/gi, "sekarang", "frasa klise"],
  [/\bdi dunia yang semakin\b/gi, "dunia yang", "frasa klise"],
  [/\btidak dapat dipungkiri bahwa\b/gi, "", "basa-basi"],
  [/\bperlu diketahui bahwa\b/gi, "", "basa-basi"],
  [/\bhal ini menunjukkan bahwa\b/gi, "jadi", "frasa klise"],
  [/\bmemainkan peran (yang )?penting\b/gi, "penting buat", "puffery"],
  [/\bmerupakan sebuah\b/gi, "adalah", "frasa formal"],
  [/\bmerupakan suatu\b/gi, "adalah", "frasa formal"],
  [/\bpada hakikatnya,?\s*/gi, "aslinya ", "basa-basi"],
  [/\bsecara keseluruhan,?\s*/gi, "", "basa-basi"],
  [/\bdengan demikian,?\s*/gi, "jadi ", "frasa formal"],
  [/\bsangat penting untuk\b/gi, "perlu", "puffery"],
  [/\bbukti nyata (akan|dari)\b/gi, "bukti", "puffery"],
];

const OPENER_EN = /^(moreover|furthermore|additionally|consequently|subsequently|in conclusion|to sum up|overall),?\s*/i;
const OPENER_ID = /^(lebih lanjut|selain itu|dengan demikian|secara keseluruhan|kesimpulannya),?\s*/i;

const HOOK_EN = /(?:^|[.!?]\s+)(imagine(?: this)?|picture this|let's dive|buckle up|here's the thing|let's explore|join me as|have you ever|what if i told you|ever wonder|did you know|today we're going to)\b/i;
const HOOK_ID = /(?:^|[.!?]\s+)(bayangkan|coba bayangkan|mari kita|pernahkah kamu|tahukah kamu|kali ini kita akan)\b/i;

const CLOSER_EN = /\b(and that's (why|the story|it)|and so(?: it goes)?|forever|and in the end|after all|the rest is history|a reminder that|and perhaps|only time will tell)\b/i;
const CLOSER_ID = /\b(selamanya|pada akhirnya|sisanya adalah sejarah|hanya waktu yang akan menjawab)\b/i;

const CONTRAST_EN = [
  /\b(isn't|is not|wasn't|was not|aren't|are not|weren't|doesn't|does not|don't|do not|not just|not only|never just)\b[^.!?]{0,70}?[,;:]\s*(it's|it is|it was|they're|that's|this is|but|more like|rather|instead)\b/i,
  /\b(it's|it is|this is|that's|they're|he's|she's) not\b[^.!?]{0,60}[.!?]\s*(it's|it is|this is|that's|they're|he's|she's)\b/i,
  /\bnot (a|an|the)? ?[\w' -]{1,30}, (but|just) (a|an|the)?\b/i,
  /\bnot only\b[^.!?]{0,60}\bbut(?: also)?\b/i,
];
const CONTRAST_ID = [
  /\bbukan(lah)?\b[^.!?]{0,70}?[,;]?\s*(tapi|tetapi|melainkan|namun|justru)\b/i,
  /\b(bukan|tidak) (hanya|sekadar|cuma)\b[^.!?]{0,70}?(tapi|tetapi|melainkan|namun)( juga)?\b/i,
  /\bbukan\b[^.!?]{0,50}[.!?]\s*(ini|itu|tapi|ya|ini adalah|itu adalah)\b/i,
];

const TRIPLET_AND = /\b[\w']+ and [\w']+ and [\w']+\b/i;

/** A, B, and C lists, not "City, State, and then a clause". */
const SKIP_START = /^(from|in|at|of|to|for|with|by|on|was|were|is|are|been|and|or|dan|atau)\b/i;
const CLAUSE_START = /^(his|her|their|its|the|a|an|this|that|these|those|we|they|he|she|i|you|it)\b/i;

export function listTriplets(text) {
  const out = [];
  // 1-2 word items. Third is capped at 3 words so a following clause is not swallowed.
  const re = /\b([\w']+(?: [\w']+)?), ([\w']+(?: [\w']+)?),? (and|or|dan|atau) ([\w']+(?: [\w']+){0,2})\b/gi;
  for (const m of text.matchAll(re)) {
    if (/\d/.test(m[0])) continue;
    if (SKIP_START.test(m[1]) || SKIP_START.test(m[2])) continue;
    // "Kinderhook, New York, and his fans..." = place apposition + new clause
    if (/^[A-Z]/.test(m[1]) && /^[A-Z]/.test(m[2]) && CLAUSE_START.test(m[4]) && !/^[A-Z]/.test(m[4])) continue;
    out.push({ all: m[0], a: m[1], b: m[2], conj: m[3], c: m[4] });
  }
  if (TRIPLET_AND.test(text) && !/\d/.test(text.match(TRIPLET_AND)?.[0] || "")) {
    out.push({ all: text.match(TRIPLET_AND)[0], conj: "and" });
  }
  return out;
}

const levelOf = (points) => (points >= REFUSE_AT ? "refuse" : points >= WARN_AT ? "warn" : "clean");

const sentences = (text) => (text || "").split(/(?<=[.!?])\s+/).filter(Boolean);
const wordCount = (text) => (text || "").split(/\s+/).filter(Boolean).length;
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
const tidy = (s) => s.replace(/\s{2,}/g, " ").replace(/\s+([,.;!?])/g, "$1").replace(/^[,. ]+/, "").trim();

function add(findings, rec) { findings.push(rec); }

export function analyze(text, { isLast = false } = {}) {
  const findings = [];
  const raw = text || "";

  if (findDashPunct(raw).length) {
    add(findings, { id: "dash", level: "error", pts: 8, msg: `${dashMsg(raw)} in VO`, suggest: "use a comma, a period, or 'and'. no dashes" });
  }

  for (const re of CONTRAST_EN) {
    const m = raw.match(re);
    if (m) { add(findings, { id: "contrast", level: "error", pts: 12, msg: `contrast-reveal ("X isn't Y, it's Z"): "${m[0].slice(0, 70)}"`, suggest: "say the true thing once, don't set up a fake opposite" }); break; }
  }
  for (const re of CONTRAST_ID) {
    const m = raw.match(re);
    if (m) { add(findings, { id: "contrast-id", level: "error", pts: 12, msg: `pola 'bukan X, tapi Z': "${m[0].slice(0, 70)}"`, suggest: "langsung bilang fakta-nya, jangan dipoles jadi kontras" }); break; }
  }

  for (const [re, replacement, kind] of [...PHRASE_EN, ...PHRASE_ID]) {
    re.lastIndex = 0;
    const m = raw.match(re);
    if (m) add(findings, { id: "phrase", level: "warn", pts: 4, msg: `${kind}: "${m[0].trim()}"`, suggest: replacement === "" ? "drop the filler" : `try: ${replacement}` });
  }

  const lower = raw.toLowerCase();
  for (const [word, replacement] of [...VOCAB_EN, ...VOCAB_ID]) {
    const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    // skip if a longer phrase finding already covers this span-ish
    if (re.test(lower)) {
      const already = findings.some((f) => f.id === "phrase" && f.msg.toLowerCase().includes(word));
      if (!already) add(findings, { id: "vocab", level: "warn", pts: 3, msg: `AI-vocabulary word: "${word}"`, suggest: `try: ${replacement}` });
    }
  }

  if (OPENER_EN.test(raw.trim()) || OPENER_ID.test(raw.trim())) {
    add(findings, { id: "opener", level: "warn", pts: 3, msg: "essay-style sentence opener (Moreover / Furthermore / Selain itu…)", suggest: "cut the adverb and start with the fact" });
  }

  if (HOOK_EN.test(raw) || HOOK_ID.test(raw)) {
    add(findings, { id: "hook", level: "warn", pts: 3, msg: "stock rhetorical opener (Imagine / Have you ever / Mari kita…)", suggest: "open with a concrete fact or a short punchy line" });
  }

  const qCount = (raw.match(/\?/g) || []).length;
  if (qCount >= 2) {
    add(findings, { id: "questions", level: "warn", pts: 3, msg: `${qCount} questions in one scene`, suggest: "keep one question max; answer the rest as statements" });
  }

  if (listTriplets(raw).length) {
    add(findings, { id: "triplet", level: "warn", pts: 3, msg: "tidy triplet (A, B, and C)", suggest: "split into two sentences, or name two things and stop" });
  }

  const lens = sentences(raw).map((x) => wordCount(x));
  if (lens.length > 2 && Math.max(...lens) - Math.min(...lens) < 3) {
    add(findings, { id: "uniform", level: "warn", pts: 2, msg: "sentence lengths too uniform", suggest: "mix a short beat (3–6 words) with a longer one" });
  }
  if (lens.length > 1 && lens.every((n) => n > 14)) {
    add(findings, { id: "long", level: "warn", pts: 2, msg: "all sentences are long", suggest: "add a short spoken line" });
  }

  if (isLast && (CLOSER_EN.test(raw) || CLOSER_ID.test(raw))) {
    add(findings, { id: "closer", level: "warn", pts: 4, msg: "possible poetic closer", suggest: "end on a fact or a dry payoff, not a moral" });
  }

  const points = findings.reduce((s, f) => s + f.pts, 0);
  const score = Math.min(100, points);
  return { text: raw, findings, points, score, level: levelOf(score), words: wordCount(raw) };
}

function replaceWord(text, from, to) {
  const re = new RegExp(`\\b${from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
  return text.replace(re, (m) => {
    if (m === m.toUpperCase() && m.length > 1) return to.toUpperCase();
    if (m[0] === m[0].toUpperCase()) return cap(to);
    return to;
  });
}

export function rewrite(text) {
  const changes = [];
  let out = text || "";

  if (findDashPunct(out).length) {
    out = fixDashPunct(out).text;
    changes.push("stripped dash punctuation");
  }

  for (const [re, replacement, kind] of [...PHRASE_EN, ...PHRASE_ID]) {
    re.lastIndex = 0;
    if (re.test(out)) {
      out = out.replace(re, replacement);
      changes.push(`phrase (${kind}) -> ${replacement ? `"${replacement}"` : "(dropped)"}`);
    }
  }

  for (const [word, replacement] of [...VOCAB_EN, ...VOCAB_ID]) {
    const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (re.test(out)) {
      out = replaceWord(out, word, replacement);
      changes.push(`vocab "${word}" -> "${replacement}"`);
    }
  }

  out = out.replace(OPENER_EN, "").replace(OPENER_ID, "");
  if (out !== (text || "") && (OPENER_EN.test((text || "").trim()) || OPENER_ID.test((text || "").trim()))) {
    changes.push("dropped essay opener");
    out = cap(out.trim());
  }

  // Break a simple "A, B, and C" list (not "City, State, and then a clause").
  for (const t of listTriplets(out)) {
    if (!t.a || !t.c) continue;
    const first = `${t.a} and ${t.b}`;
    const conj = t.conj === "dan" ? "Dan" : t.conj === "atau" ? "Atau" : cap(t.conj);
    const second = `${conj} ${t.c}`.replace(/\.+$/, "");
    out = out.replace(t.all, `${first}. ${second}`);
    changes.push("broke a tidy triplet");
  }

  out = tidy(out);
  // Clean leftover empty " . " or starting conjunction after drops
  out = out.replace(/^[,;:\s]+/, "");
  out = out.replace(/\s+\./g, ".");
  if (out && out !== out[0].toUpperCase() + out.slice(1) && /^[a-z]/.test(out)) out = cap(out);
  return { text: out, changes, changed: out !== (text || "") };
}

// --------------------------------------------------------------------------- dash punctuation
// Long dashes and dash-like hyphens read as AI punctuation, in narration and in on-screen text.
// Caught: em dash, en dash, horizontal bar, figure dash, minus sign, double hyphen, and a single hyphen used as a
// dash (next to a space, or glued to punctuation like "o.k.- all" / "correct -and").
// Not caught: hyphens inside words (well-known, HAIR-REMOVER), negative numbers (-5), number/date ranges (1839-1840),
// and the middle dot separator " · ".
const DASH_NAMES = { "\u2014": "em dash", "\u2013": "en dash", "\u2015": "horizontal bar", "\u2012": "figure dash", "\u2212": "minus sign", "\u2e3a": "two-em dash", "\u2e3b": "three-em dash" };
const isWordChar = (c) => !!c && /[\p{L}\p{N}]/u.test(c);

export function findDashPunct(text) {
  const s = text || "";
  const hits = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (DASH_NAMES[c]) { hits.push({ index: i, len: 1, kind: DASH_NAMES[c], text: c }); continue; }
    if (c !== "-") continue;
    let j = i;
    while (s[j + 1] === "-") j++;
    const len = j - i + 1;
    const L = s[i - 1], R = s[j + 1];
    let kind = null;
    if (len >= 2) kind = "double hyphen";
    else if (R === undefined) kind = null; // trailing hyphen on its own
    else if (L === undefined) kind = /\d/.test(R) || /\s/.test(R) ? null : "hyphen used as dash"; // "-and" at the start
    else if (/\s/.test(L) || /\s/.test(R)) {
      const negLeft = /\s/.test(L) && /\d/.test(R); // " -5" / "to -5": a negative number
      if (!negLeft) kind = "hyphen used as dash";
    } else if (!(isWordChar(L) && isWordChar(R))) {
      // glued to punctuation on one side: "o.k.- all", "correct,-and", '"-and'
      kind = "hyphen used as dash";
    }
    if (kind) hits.push({ index: i, len, kind, text: s.slice(i, j + 1) });
    i = j;
  }
  return hits;
}

/** Replace dash punctuation with a comma, or a period when the next word starts a new sentence (capital letter). */
export function fixDashPunct(text) {
  const s = text || "";
  const hits = findDashPunct(s);
  if (!hits.length) return { text: s, changed: false };
  let out = "";
  let pos = 0;
  for (const h of hits) {
    let a = h.index, b = h.index + h.len;
    while (a > pos && /\s/.test(s[a - 1])) a--;
    while (b < s.length && /\s/.test(s[b])) b++;
    out += s.slice(pos, a);
    const prev = out[out.length - 1] ?? "";
    const next = s[b] ?? "";
    if (!prev || /\s/.test(prev)) out += ""; // dash at the start: drop it
    else if (!next) out += /[,.;:!?]/.test(prev) ? "" : ".";
    else if (/[,;:!?]/.test(prev)) out += " ";
    // "o.k.-" : the dot closes an abbreviation (single letter), not a sentence
    else if (prev === "." && isWordChar(out[out.length - 2]) && !isWordChar(out[out.length - 3] ?? " ")) out += ", ";
    else if (prev === ".") out += " ";
    else out += (/[A-Z]/.test(next) ? ". " : ", ");
    pos = b;
  }
  out += s.slice(pos);
  return { text: out, changed: out !== s };
}

const dashMsg = (text) => {
  const kinds = [...new Set(findDashPunct(text).map((h) => h.kind))];
  return kinds.join(", ");
};

// On-screen text: every string under scene.props, except asset paths, cue words (matched against the VO, not drawn) and style keys.
const NON_TEXT_KEYS = new Set(["src", "cue", "color", "side", "tone", "backdrop", "fate", "diagram", "variant", "name", "kind", "font", "shape", "key", "dir", "align", "fit"]);
export function onscreenStrings(props, prefix = "props") {
  const out = [];
  const walk = (o, p, k) => {
    if (typeof o === "string") {
      if (NON_TEXT_KEYS.has(k) || /Cue$/.test(k) || /\.(png|jpe?g|webp|svg|mp3|wav|json)$/i.test(o)) return;
      out.push({ path: p, text: o });
    } else if (Array.isArray(o)) o.forEach((v, i) => walk(v, `${p}[${i}]`, k));
    else if (o && typeof o === "object") for (const [kk, v] of Object.entries(o)) {
      if (kk === "cutouts" || kk === "figures" || kk === "sfx") continue;
      walk(v, `${p}.${kk}`, kk);
    }
  };
  if (props) walk(props, prefix, "props");
  return out;
}

/** On-screen text gets the dash check plus the AI-writing checks that make sense for written labels and cards. */
export function analyzeOnscreen(text, { isLast = false } = {}) {
  const raw = text || "";
  const findings = [];
  const dashes = findDashPunct(raw);
  if (dashes.length) add(findings, { id: "dash", level: "error", pts: 8, msg: `${dashMsg(raw)} in on-screen text: "${raw.slice(0, 90)}"`, suggest: "use a comma or a period" });
  const words = wordCount(raw);
  const sentenceLike = words >= 4 || /[.!?]\s*\S/.test(raw.trim());
  const base = analyze(raw, { isLast });
  for (const f of base.findings) {
    if (f.id === "dash") continue; // handled above with the wider dash set
    if (["contrast", "contrast-id", "phrase", "vocab", "opener", "hook"].includes(f.id)) { findings.push({ ...f, msg: `on-screen ${f.msg}` }); continue; }
    // triplets, closers, question counts and rhythm only matter for sentence-like on-screen text, not labels or short chips
    if (sentenceLike && ["triplet", "closer", "questions"].includes(f.id)) findings.push({ ...f, msg: `on-screen ${f.msg}` });
  }
  const points = findings.reduce((s, f) => s + f.pts, 0);
  const score = Math.min(100, points);
  return { text: raw, findings, points, score, level: levelOf(score), words };
}

export function analyzeScript(script, { reel = null } = {}) {
  const reelScenes = new Map((reel?.scenes || []).map((sc) => [sc.id, sc]));
  const scenes = (script.scenes || []).map((sc, i, arr) => {
    const isLast = i === arr.length - 1;
    const r = analyze(sc.vo || "", { isLast });
    const screen = [];
    const seen = new Set();
    for (const [src, props] of [["script", sc.props], ["reel", reelScenes.get(sc.id)?.props]]) {
      for (const { path: p, text } of onscreenStrings(props)) {
        const key = p + "\u0000" + text;
        if (seen.has(key)) continue;
        seen.add(key);
        const a = analyzeOnscreen(text, { isLast });
        if (a.findings.length) screen.push({ where: `${p}${src === "reel" && JSON.stringify(sc.props ?? null) !== JSON.stringify(props) ? " (reel.json)" : ""}`, text, ...a });
      }
    }
    // Captions show the aligned script words, so they can carry VO punctuation.
    const capWords = (reelScenes.get(sc.id)?.timing?.words || sc.timing?.words || []).map((w) => w.w);
    const capText = capWords.join(" ");
    if (capText && capText !== (sc.vo || "") && findDashPunct(capText).length) {
      screen.push({ where: "captions", text: capText, findings: [{ id: "dash", level: "error", pts: 8, msg: `${dashMsg(capText)} in captions`, suggest: "fix the VO text, then re-run tts" }], points: 8, score: 8, level: "warn", words: capWords.length });
    }
    const points = r.points + screen.reduce((t, x) => t + x.points, 0);
    const score = Math.min(100, points);
    return { id: sc.id, type: sc.type, ...r, points, score, level: levelOf(score), screen };
  });
  const points = scenes.reduce((s, sc) => s + sc.points, 0);
  const words = scenes.reduce((s, sc) => s + sc.words, 0);
  const errors = scenes.flatMap((sc) => [
    ...sc.findings.filter((f) => f.level === "error").map((f) => `${sc.id}: ${f.msg}`),
    ...sc.screen.flatMap((x) => x.findings.filter((f) => f.level === "error").map((f) => `${sc.id} ${x.where}: ${f.msg}`)),
  ]);
  const warns = scenes.flatMap((sc) => [
    ...sc.findings.filter((f) => f.level === "warn").map((f) => `${sc.id}: ${f.msg}`),
    ...sc.screen.flatMap((x) => x.findings.filter((f) => f.level === "warn").map((f) => `${sc.id} ${x.where}: ${f.msg}`)),
  ]);
  const dashErrors = errors.filter((e) => /dash|hyphen|minus/i.test(e));
  // Script score is the worst scene, plus a small bump if many scenes are dirty.
  const worst = scenes.reduce((m, sc) => Math.max(m, sc.score), 0);
  const dirty = scenes.filter((sc) => sc.score > 0).length;
  const score = Math.min(100, worst + Math.max(0, dirty - 1) * 2);
  return { slug: script.slug, scenes, points, words, score, level: levelOf(score), errors, warns, dashErrors };
}

/** Load reel.json next to a script, if it exists (it carries the caption words and the rendered props). */
export function loadReelFor(scriptPath) {
  const rp = path.join(path.dirname(scriptPath), "reel.json");
  return fs.existsSync(rp) ? JSON.parse(fs.readFileSync(rp, "utf8")) : null;
}

function fixPropsDashes(props, log, prefix = "props") {
  if (Array.isArray(props)) return props.map((v, i) => fixPropsDashes(v, log, `${prefix}[${i}]`));
  if (props && typeof props === "object") {
    const o = {};
    for (const [k, v] of Object.entries(props)) o[k] = (k === "cutouts" || k === "figures" || k === "sfx") ? v : fixPropsDashes(v, log, `${prefix}.${k}`);
    return o;
  }
  if (typeof props === "string") {
    const k = prefix.split(".").pop().replace(/\[\d+\]$/, "");
    if (NON_TEXT_KEYS.has(k) || /Cue$/.test(k) || /\.(png|jpe?g|webp|svg|mp3|wav|json)$/i.test(props)) return props;
    const f = fixDashPunct(props);
    if (f.changed) log.push({ path: prefix, from: props, to: f.text });
    return f.text;
  }
  return props;
}

/** Fixes VO (as before) and dash punctuation in on-screen props. Other on-screen AI phrasing is only flagged. */
export function rewriteScript(script) {
  const scenes = [];
  const changelog = [];
  for (const sc of script.scenes || []) {
    const r = rewrite(sc.vo || "");
    const plog = [];
    const props = sc.props ? fixPropsDashes(sc.props, plog) : sc.props;
    scenes.push({ ...sc, vo: r.text, ...(sc.props ? { props } : {}) });
    if (r.changed) changelog.push({ id: sc.id, from: sc.vo, to: r.text, changes: r.changes });
    for (const c of plog) changelog.push({ id: `${sc.id} ${c.path}`, from: c.from, to: c.to, changes: ["stripped dash punctuation in on-screen text"], screen: true });
  }
  return { script: { ...script, scenes }, changelog };
}

/** Apply the same on-screen dash fix to reel.json props, and report whether any VO changed (captions would be stale). */
export function fixReelDashes(reel) {
  const log = [];
  const scenes = (reel.scenes || []).map((sc) => (sc.props ? { ...sc, props: fixPropsDashes(sc.props, log) } : sc));
  return { reel: { ...reel, scenes }, changelog: log };
}

/** Back-compat for scripts/lint-vo.mjs and older callers. */
export const lintVo = (vo, opts = {}) => {
  const r = analyze(vo, opts);
  return {
    errors: r.findings.filter((f) => f.level === "error").map((f) => f.msg),
    warns: r.findings.filter((f) => f.level === "warn").map((f) => f.msg),
  };
};

export const formatReport = (report) => {
  const lines = [`${report.slug || "script"}  slop ${report.score}/100  ${report.level.toUpperCase()}  (${report.words} words)`];
  for (const sc of report.scenes) {
    const mark = sc.level === "clean" ? "ok" : sc.level;
    lines.push(`  ${sc.id.padEnd(12)} ${String(sc.score).padStart(3)}  ${mark}`);
    for (const f of sc.findings) {
      lines.push(`      - ${f.msg}`);
      if (f.suggest) lines.push(`        -> ${f.suggest}`);
    }
    for (const x of sc.screen || []) {
      for (const f of x.findings) {
        lines.push(`      - [${x.where}] ${f.msg}`);
        if (f.suggest) lines.push(`        -> ${f.suggest}`);
      }
    }
  }
  return lines.join("\n");
};

// --------------------------------------------------------------------------- CLI
const selfTest = () => {
  const bad = [
    ["It isn't a bug, it's a feature.", "contrast"],
    ["The word wasn't invented by a king, but by a joke.", "contrast"],
    ["It's not about money. It's about respect.", "contrast"],
    ["This is not just a map, it's a time machine.", "contrast"],
    ["Ini bukan sekadar kata, tapi sejarah.", "contrast-id"],
    ["Bukan karena uang, melainkan karena rasa penasaran.", "contrast-id"],
    ["He came, he saw, and he left.", "triplet"],
    ["A long time — then nothing.", "dash"],
    ["Let's delve into the rich tapestry of this pivotal moment.", "vocab"],
    ["In today's world, it is important to note that this stands as a testament to progress.", "phrase"],
    ["Imagine a world of crucial choices.", "hook"],
    ["Moreover, the evolving landscape underscores its importance.", "opener"],
    ["Have you ever wondered? What if I told you the answer?", "questions"],
    ["And that's the story. The rest is history.", "closer"],
    ["Tidak dapat dipungkiri bahwa hal ini menunjukkan bahwa kata ini krusial.", "phrase"],
    ["Di era modern ini, ini merupakan sebuah warisan.", "phrase"],
  ];
  const good = [
    "He lost that election. The word hung around anyway, and here we are.",
    "Awalnya cuma lelucon di koran Boston. Lama-lama kepakai semua orang.",
    "It started as a joke. Nobody expected it to last.",
    "You say it like a hundred times a day. Okay. But where did that word even come from?",
    "People get it in Jakarta. They get it in Lagos too. Pretty much anywhere.",
    "Then came 1840. President Van Buren was from Kinderhook, New York, and his fans started O.K. Clubs.",
  ];
  let fail = 0;
  for (const [text, expect] of bad) {
    const r = analyze(text, { isLast: expect === "closer" });
    if (!r.findings.some((f) => f.id === expect || f.id.startsWith(expect))) {
      console.error("MISSED", expect, JSON.stringify(text), r.findings.map((f) => f.id));
      fail++;
    }
  }
  for (const g of good) {
    const r = analyze(g, { isLast: /here we are/.test(g) });
    if (r.findings.some((f) => f.level === "error") || r.level === "refuse") {
      console.error("FALSE POSITIVE", g, r.findings);
      fail++;
    }
    if (/Kinderhook/.test(g) && r.findings.some((f) => f.id === "triplet")) {
      console.error("FALSE TRIPLET on place name", g, r.findings);
      fail++;
    }
  }
  const place = rewrite("Then came 1840. President Van Buren was from Kinderhook, New York, and his fans started O.K. Clubs.");
  if (place.changed) { console.error("should not rewrite City, State, and clause:", place); fail++; }
  const rw = [
    ["Let's delve into the tapestry — a testament to change.", (t) => !/[—–]/.test(t) && !/delve|tapestry|testament/i.test(t)],
    ["In today's world, it is important to note that it works.", (t) => !/today's world|important to note/i.test(t)],
    ["He came, he saw, and he left.", (t) => !/he came, he saw, and/i.test(t)],
    ["Moreover, the plan worked.", (t) => !/^moreover/i.test(t)],
    ["Tidak dapat dipungkiri bahwa ini krusial.", (t) => !/tidak dapat dipungkiri|krusial/i.test(t)],
  ];
  for (const [src, ok] of rw) {
    const r = rewrite(src);
    if (!r.changed || !ok(r.text)) {
      console.error("REWRITE FAIL", src, "=>", r.text, r.changes);
      fail++;
    }
  }
  // Dash punctuation: long dashes, double hyphen, hyphen used as a dash. Ordinary hyphens, negatives and ranges pass.
  const dashBad = ["A long time – then nothing.", "Wait ― no.", "Pages 3 ‒ 4 later", "x − y means nothing here", "one -- two", "o.k.- all correct -and cause", "all correct -and cause", "wait- what?", "so - this"];
  const dashGood = ["a well-known, twenty-one year old cut-paper look", "HAIR-REMOVER ADS", "lines 3.193-194 as printed", "1839-1840", "it dropped to -5 degrees", "from -3 to 4", "O.K. · since 1839", "RECREATION · HARPER'S BAZAAR", "e-mail and state-of-the-art", "Kokoro-82M"];
  for (const t of dashBad) if (!findDashPunct(t).length) { console.error("MISSED dash", JSON.stringify(t)); fail++; }
  for (const t of dashGood) if (findDashPunct(t).length) { console.error("FALSE dash", JSON.stringify(t), findDashPunct(t)); fail++; }
  const dashFix = [
    ["...et ceteras, o.k.- all correct -and cause the corks to fly", "...et ceteras, o.k., all correct, and cause the corks to fly"],
    ["A long time — then nothing.", "A long time, then nothing."],
    ["He left -- Then came.", "He left. Then came."],
    ["well-known –", "well-known."],
  ];
  for (const [src, want] of dashFix) { const got = fixDashPunct(src).text; if (got !== want) { console.error("DASH FIX", JSON.stringify(src), "=>", JSON.stringify(got), "want", JSON.stringify(want)); fail++; } }
  // On-screen checks: dashes in props are errors, AI phrasing on cards is flagged, labels and chips are not flagged for being short.
  const fake = { slug: "t", scenes: [
    { id: "a", type: "clipping", vo: "Short for oll korrect.", props: { body: "o.k.- all correct -and", source: "RECREATION · X", cue: "x- y" } },
    { id: "b", type: "hook", vo: "Where did it come from?", props: { kicker: "WHY DO WE SAY", lines: ["O.K.?"], sub: "a hundred times a day", label: "KINDERHOOK", src: "cutouts/a-b.png" } },
    { id: "c", type: "text", vo: "It stayed.", props: { lines: ["It's not just a word, it's a story.", "Let's delve into it"] } },
  ] };
  const fr = analyzeScript(fake);
  if (!fr.errors.some((e) => e.startsWith("a props.body") && /dash/.test(e))) { console.error("MISSED on-screen dash", fr.errors); fail++; }
  if (!fr.scenes[2].screen.some((x) => x.findings.some((f) => f.id === "contrast"))) { console.error("MISSED on-screen contrast", fr.scenes[2].screen); fail++; }
  if (!fr.scenes[2].screen.some((x) => x.findings.some((f) => f.id === "vocab" || f.id === "hook"))) { console.error("MISSED on-screen vocab/hook", fr.scenes[2].screen); fail++; }
  if (fr.scenes[1].screen.length || fr.scenes[0].screen.some((x) => x.where !== "props.body")) { console.error("FALSE on-screen flag on labels", JSON.stringify(fr.scenes.map((x) => x.screen))); fail++; }
  const fx = rewriteScript(fake);
  if (fx.script.scenes[0].props.body !== "o.k., all correct, and" || !fx.changelog.some((c) => c.screen)) { console.error("ON-SCREEN FIX", fx.script.scenes[0].props.body, fx.changelog); fail++; }
  const capReel = { scenes: [{ id: "a", props: {}, timing: { words: [{ w: "wait" }, { w: "—" }, { w: "no" }] } }] };
  if (!analyzeScript({ slug: "t", scenes: [{ id: "a", vo: "wait, no" }] }, { reel: capReel }).dashErrors.length) { console.error("MISSED caption dash"); fail++; }

  // High-slop sample should refuse; rewritten version should drop below refuse.
  const sloppy = "In today's world, it isn't just a word, it's a testament to the vibrant, intricate, and enduring tapestry of language. Moreover, we must delve into this pivotal moment.";
  const before = analyze(sloppy);
  const after = analyze(rewrite(sloppy).text);
  if (before.level !== "refuse") { console.error("expected refuse, got", before); fail++; }
  if (after.score >= before.score) { console.error("rewrite did not lower score", before.score, after.score, rewrite(sloppy)); fail++; }
  if (fail) {
    console.error(`self-test: ${fail} failure(s)`);
    process.exit(1);
  }
  console.log(`self-test ok (${bad.length} bad caught, ${good.length} good passed, ${rw.length} rewrites, sloppy ${before.score} -> ${after.score})`);
};

const loadScript = (slug) => {
  const p = path.resolve(import.meta.dirname, "..", "content", slug, "script.json");
  if (!fs.existsSync(p)) { console.error("missing", p); process.exit(1); }
  return { path: p, script: JSON.parse(fs.readFileSync(p, "utf8")) };
};

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("humanize.mjs")) {
  if (process.argv.includes("--self-test")) selfTest();
  else {
    const slug = process.argv[2];
    if (!slug || slug.startsWith("-")) {
      console.error("usage: humanize.mjs <slug> [--fix] [--json]\n       humanize.mjs --self-test");
      process.exit(1);
    }
    const { path: p, script } = loadScript(slug);
    const reel = loadReelFor(p);
    const before = analyzeScript(script, { reel });
    if (process.argv.includes("--json") && !process.argv.includes("--fix")) {
      console.log(JSON.stringify(before, null, 2));
    } else {
      console.log(formatReport(before));
    }
    if (process.argv.includes("--fix")) {
      const { script: next, changelog } = rewriteScript(script);
      if (!changelog.length) {
        console.log("\n--fix: no deterministic changes.");
        if (reel) {
          const rf = fixReelDashes(reel);
          if (rf.changelog.length) { fs.writeFileSync(path.join(path.dirname(p), "reel.json"), JSON.stringify(rf.reel, null, 1)); console.log(`  reel.json: fixed ${rf.changelog.length} on-screen dash(es)`); }
        }
      } else {
        const bak = p.replace(/script\.json$/, "script.pre-humanize.json");
        if (!fs.existsSync(bak)) fs.copyFileSync(p, bak);
        fs.writeFileSync(p, JSON.stringify(next, null, 2) + "\n");
        console.log(`\n--fix: wrote ${changelog.length} scene(s), backup ${path.basename(bak)}`);
        for (const c of changelog) {
          console.log(`  ${c.id}:`);
          console.log(`    before: ${c.from}`);
          console.log(`    after:  ${c.to}`);
          console.log(`    (${c.changes.join("; ")})`);
        }
        const after = analyzeScript(next);
        console.log("\n" + formatReport(after));
        // keep reel.json props in step with script.json (timing and audio are untouched)
        if (reel) {
          const rf = fixReelDashes(reel);
          const voChanged = changelog.some((c) => !c.screen);
          const rs = rf.reel.scenes.map((sc) => { const s2 = next.scenes.find((x) => x.id === sc.id); return s2 && !voChanged ? { ...sc, vo: s2.vo } : sc; });
          if (rf.changelog.length || !voChanged) fs.writeFileSync(path.join(path.dirname(p), "reel.json"), JSON.stringify({ ...rf.reel, scenes: rs }, null, 1));
          if (voChanged) console.log("  VO changed: run npm run tts -- " + slug + " so audio, captions and reel.json follow.");
        }
      }
    }
    // after --fix, judge what is on disk now
    const final = process.argv.includes("--fix") ? (() => { const s2 = loadScript(slug); return analyzeScript(s2.script, { reel: loadReelFor(s2.path) }); })() : before;
    if (final.level === "refuse") process.exit(2);
    if (final.errors.length) process.exit(1);
  }
}
