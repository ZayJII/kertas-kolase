#!/usr/bin/env node
// Builds the small synthetic fixtures checks-bad.reel.json and checks-good.reel.json for npm run layout:selftest.
// One scene per check: the bad file breaks exactly that check, the good file has the same scene fixed. Word timing is the
// silent estimate of scripts/tts.mjs (no audio). Run: node test/layout/make-fixtures.mjs (then npm run layout:selftest).
import fs from "node:fs";
import path from "node:path";

const dir = import.meta.dirname;
// silent word timing, the same formula as npm run tts -- <slug> --silent
const timing = (vo) => { let t = 0.25; const words = []; for (const w of vo.split(/\s+/).filter(Boolean)) { const d = 0.16 + 0.055 * w.length; words.push({ w, start: +t.toFixed(3), end: +(t + d).toFixed(3) }); t += d + (/[.,!?]$/.test(w) ? 0.22 : 0.04); } return { audio: null, voEnd: +t.toFixed(3), words }; };
const S = (id, type, vo, props) => ({ id, type, vo, props, timing: timing(vo) });
const LONG = "This line runs on for a while so the scene lasts long enough to see every part of it settle on the screen.";
const fig = (src, x, y, w, extra = {}) => ({ src: "cutouts/" + src + ".png", x, y, w, at: 8, depth: 1, ...extra });

const pairs = [
  // caption-wide: one caption word wider than the 940 px row
  ["caption-wide", (bad) => S("caption-wide", "text", bad ? "That was counterrevolutionaries talking, apparently, all day long." : "That was the rebels talking, apparently, all day long.", { lines: ["Rebels", "talk."], cues: ["that", "talking"] })],
  // empty-stage: a list whose first card waits for a late word, and a chart whose first bar does
  ["empty-list", (bad) => S("empty-list", "list", "For a hundred years nobody really knew where it came from, so people guessed. Some said Choctaw. Others said a biscuit.", { items: [{ big: "CHOCTAW", small: "\"a word\"", cue: bad ? "choctaw" : "years" }, { big: "BISCUIT", small: "\"a brand\"", cue: bad ? "biscuit" : "guessed" }], bigSize: 120 })],
  ["empty-chart", (bad) => S("empty-chart", "chart", "There were about fifty thousand phones at first, and by the year 1880 a lot more came. Then 1900 had over a million.", { title: "PHONES (THOUSANDS)", bars: [{ label: "1880", value: 50 }, { label: "1900", value: 1400, highlight: true }], max: 1500, barCues: [bad ? "1880" : "fifty", "1900"] })],
  // static: a long text scene where nothing lands after the first line
  ["static", (bad) => (bad ? S("static", "text", "Still here. " + LONG + " " + LONG, { lines: ["Still", "here."], cues: ["still", "here"] }) : S("static", "text", "Still here. " + LONG, { lines: ["Still", "here.", "Every", "part."], cues: ["still", "here", "see", "settle"] }))],
  // headline-side: a headline row wider than the side safe zone; footer-side: a footer wider than it
  ["headline-side", (bad) => S("headline-side", "text", "It was extraordinary, people said, and then it was just normal for everyone after that.", { lines: [bad ? "Extraordinary." : "Odd."], cues: ["extraordinary"] })],
  ["footer-side", (bad) => S("footer-side", "text", "It was odd, people said, and then it was just normal for everyone after that.", { lines: ["Odd."], cues: ["odd"], footer: bad ? "first printed in a Boston paper in March 1839" : "Boston, 1839" })],
  // stamp-headline: the first fix of FIX-RULES 6 (stamp between the headline and the keycap, "KEY." lands on it)
  ["stamp-headline", (bad) => S("stamp-headline", "cutout", "Business used it a lot. So by the late 1800s, some typewriters gave it its own key.", { lines: ["Its own", "key."], cues: ["late", "own"], size: 135, figures: [fig("at_keycap", bad ? 330 : 600, 800, bad ? 420 : 380, { rot: -6, at: 10 })], stamp: bad ? { text: "LATE 1800s", cue: "typewriters", x: 360, y: 640, size: 64, rot: -8 } : { text: "LATE 1800s", cue: "typewriters", x: 60, y: 980, size: 52, rot: -8 } })],
  // stamp-frame and stamp-safe: a settled stamp off the frame, and letters in the top safe zone
  ["stamp-frame", (bad) => S("stamp-frame", "cutout", "Business used it a lot. So by the late 1800s, some typewriters gave it its own key.", { lines: ["Its own", "key."], cues: ["late", "own"], size: 135, figures: [fig("at_keycap", 600, 800, 380, { rot: -6, at: 10 })], stamp: { text: "LATE 1800s", cue: "typewriters", x: bad ? 840 : 60, y: 980, size: 52, rot: -8 } })],
  ["stamp-safe", (bad) => S("stamp-safe", "cutout", "Business used it a lot. So by the late 1800s, some typewriters gave it its own key.", { lines: ["Its own", "key."], cues: ["late", "own"], size: 135, figures: [fig("at_keycap", 600, 800, 380, { rot: -6, at: 10 })], stamp: { text: "LATE 1800s", cue: "typewriters", x: 60, y: bad ? 120 : 980, size: 52, rot: -8 } })],
  // stamp-busy: hello girls before its fix (stamp across the switchboard cords) and after (cream panel)
  ["stamp-busy", (bad) => S("stamp-busy", "cutout", "By the 1880s, operators said it so often that people called them hello girls. The name stuck around for decades.", { lines: ["A new", "nickname."], cues: ["operators", "called"], size: 130, figures: [fig("hello_switchboard", bad ? 290 : 330, bad ? 780 : 780, bad ? 500 : 420, { rot: 3 })], stamp: bad ? { text: "HELLO GIRLS", cue: "girls", x: 300, y: 1060, size: 70, rot: -7 } : { text: "HELLO GIRLS", cue: "girls", x: 345, y: 850, size: 66, rot: -6 } })],
  // map-camera: a short world scene without camCue (fallback 3.5 s lands after the scene end)
  ["map-camera", (bad) => S("map-camera", "world", "It spread everywhere.", { pins: [{ label: "ROME", lat: 41.9, lon: 12.5, cue: "spread" }], camCue: bad ? undefined : "it" })],
  // tag-side: a map tag wider than the side safe zone
  ["tag-side", (bad) => S("tag-side", "map", "In August 1877, Thomas Edison wrote to a telegraph boss in Pittsburgh, who was about to bring phones to the city.", { focus: { label: "PITTSBURGH", year: "1877", lat: 40.44, lon: -80 }, zoom: 5, tag: bad ? "A LETTER TO THE TELEGRAPH BOSS T.B.A. DAVID OF PITTSBURGH" : "LETTER TO T.B.A. DAVID", pinCue: "pittsburgh" })],
  // map-overlap: two pins close together with labels on the same side
  ["map-overlap", (bad) => S("map-overlap", "map", "The first phone call went from Boston to a room next door, and then to Cambridge, only a few miles away from there.", { from: { label: "BOSTON", lat: 42.36, lon: -71.06, side: "r" }, focus: { label: "CAMBRIDGE", lat: 42.37, lon: -71.11, side: bad ? "r" : "l" }, zoom: 6, route: true, pinCue: "cambridge" })],
  // map-clip: a label below a pin near the bottom of the world map runs off the map box
  ["map-clip", (bad) => S("map-clip", "world", "Even the people down at the very bottom of the world, at the research station, use it.", { pins: [{ label: "STATION", year: "1957", lat: bad ? -72 : -34, lon: 20, cue: "station", side: "b" }], camCue: "even" })],
  // map-edge: a long label on the far right with side "b" (centred under the pin, the engine does not flip it): cut off by the
  // map edge (map-clip) and its letters in the side safe zone (map-side)
  ["map-edge", (bad) => S("map-edge", "world", "Out in the Pacific, the islands have their own word for it, and they still use it today.", { pins: [{ label: bad ? "THE PACIFIC ISLANDS" : "ISLANDS", lat: -17, lon: 150, cue: "pacific", side: "b" }], camCue: "out" })],
  // list-fit: big and small text wider than the card
  ["list-fit", (bad) => S("list-fit", "list", "Some people said it came from abracadabra. Others said it was just a joke from a newspaper.", { items: [{ big: bad ? "ABRACADABRA" : "MAGIC", small: bad ? "\"a magic word, maybe\"" : "\"a spell\"", cue: "some" }, { big: "JOKE", small: "\"a paper\"", cue: "others" }], bigSize: 150 })],
  // chart-fit: a bar label wider than its column and a value wider than its slot
  ["chart-fit", (bad) => S("chart-fit", "chart", "Telephones, telegraphs, letters and parcels all grew, but phones grew fastest by far.", { title: "BY 1900", bars: [{ label: bad ? "TELEPHONES" : "PHONE", value: bad ? 1400000 : 1400, highlight: true }, { label: "WIRE", value: 600 }, { label: "MAIL", value: 300 }, { label: "BOX", value: 100 }], max: bad ? 1500000 : 1500, barCues: ["telephones", "telegraphs", "letters", "parcels"] })],
  // card-top: a tall list stack reaching into the top safe zone
  ["card-top", (bad) => S("card-top", "list", "There were four ideas. One, ahoy. Two, hello. Three, hullo. Four, are you there.", { items: (bad ? ["AHOY", "HELLO", "HULLO", "THERE"] : ["AHOY", "HELLO", "HULLO"]).map((b, i) => ({ big: b, small: "\"#" + (i + 1) + "\"", cue: ["one", "two", "three", "four"][i] })), bigSize: bad ? 150 : 110 })],
  // clip-caption: a clipping with a long body runs down into the captions
  ["clip-caption", (bad) => S("clip-caption", "clipping", "The paper printed it in full, every word of it, and people read it out loud in the street that week.", { source: "RECREATION", date: "1839", headline: bad ? "A FUNNY NEW FAD IN BOSTON" : "A NEW FAD", body: bad ? "\"Everyone in town now says it, from the docks to the State House and the shops on every corner, and nobody can say exactly when it began, who started it first, or why it caught on so fast with everyone.\"" : "\"Everyone in town now says it.\"", highlight: "says it", note: "illustration, paraphrase" })],
  // late-cue on the typed body: a body that is still being typed when the scene ends
  ["late-typing", (bad) => S("late-typing", "clipping", "It was in the paper.", { source: "RECREATION", date: "1839", headline: "FAD", body: bad ? "\"Everyone in town says it now, all day long, at the docks and in the shops.\"" : "\"Everyone says it.\"", note: "illustration" })],
  // late-cue on a cued figure: the sticker drops on the last word
  ["late-figure", (bad) => S("late-figure", "cutout", "Then the operators answered every call with one word, hi.", { lines: ["One", "word."], cues: ["then", "every"], size: 130, figures: [fig("hello_phone", 380, 840, 280, { cue: bad ? "hi" : "operators" })] })],
];
for (const bad of [true, false]) {
  const reel = { slug: "checks-" + (bad ? "bad" : "good"), title: "synthetic fixtures, one scene per check", format: { width: 1080, height: 1920, fps: 30 }, status: "test", scenes: pairs.map(([, mk]) => mk(bad)) };
  fs.writeFileSync(path.join(dir, reel.slug + ".reel.json"), JSON.stringify(reel, null, 1) + "\n");
  console.log("wrote test/layout/" + reel.slug + ".reel.json, " + reel.scenes.length + " scenes");
}
