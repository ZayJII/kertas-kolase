import React from "react";
import { AbsoluteFill, Sequence, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { Audio } from "@remotion/media";
import type { SceneDef, SceneTiming } from "../lib/types";
import { cueFrame, fall, rng, SCENE_LEAD, stepFrame, wobble } from "../lib/motion";
import { C, fonts, SAFE } from "../lib/theme";
import { Grain, Paper } from "../components/Paper";
import { Scraps, Vignette } from "../components/Scraps";
import { TearWipe } from "../components/TearWipe";
import { Captions } from "../components/Captions";
import { KineticText } from "../components/KineticText";
import { Highlight } from "../components/Highlight";
import { Clipping } from "../components/Clipping";
import { BarChart } from "../components/BarChart";
import { MapZoom, Place } from "../components/MapZoom";
import { Torn } from "../components/Torn";
import { Cutout } from "../components/Cutout";
import { Sfx } from "../components/Sfx";
import { CP, CP_SHADOW_SMALL, CpFibre, CpTitleBacking } from "../cutpaper/CutPaper";

type Ctx = { p: Record<string, any>; timing: SceneTiming; dur: number; fps: number };
type Tone = "cream" | "ink" | "red" | "blue" | "yellow";
const Region: React.FC<{ children: React.ReactNode; top?: number; bottom?: number; align?: string }> = ({ children, top = SAFE.top, bottom = 560, align = "center" }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top, bottom, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: align }}>{children}</div>
);
const US_CENTER = { lat: 39.5, lon: -98.35 };

const Hook: React.FC<Ctx> = ({ p, timing, fps }) => {
  const frame = useCurrentFrame();
  const kick = fall(frame, fps, 2);
  const w = wobble(frame, fps, 3, 1, 3);
  const lines: string[] = p.lines ?? [];
  const cue = cueFrame(timing.words, p.accentCue ?? "okay", fps, 2);
  return (
    <Region top={SAFE.top + 40} bottom={640}>
      <div style={{ background: CP.ink, color: C.white, fontFamily: fonts.condensed, fontWeight: 700, fontSize: 64, letterSpacing: 6, padding: "10px 34px", transform: `translateY(${(1 - kick) * -500}px) rotate(${-3 + w.rotate}deg)`, marginBottom: 40, boxShadow: CP_SHADOW_SMALL }}>{p.kicker}</div>
      {lines.map((l, i) => (
        <div key={i} style={{ position: "relative", isolation: "isolate", fontFamily: fonts.display, fontSize: p.size ?? 330, lineHeight: 1, color: C.ink, transform: `translateY(${(1 - fall(frame, fps, 8 + i * 6)) * -1400}px) rotate(${-2 + w.rotate}deg)`, filter: "drop-shadow(0 4px 0 rgba(72,52,28,.5)) drop-shadow(0 12px 10px rgba(0,0,0,.28))" }}>
          <CpTitleBacking seed={i + 3} />
          <Highlight start={cue} dur={10}>{l}</Highlight>
        </div>
      ))}
      {p.sub && <div style={{ fontFamily: fonts.typewriter, fontSize: 52, marginTop: 50, background: CP.cream, padding: "8px 24px", boxShadow: CP_SHADOW_SMALL, transform: `rotate(2deg) translateY(${(1 - fall(frame, fps, 30)) * 800}px)` }}>{p.sub}</div>}
      <Sfx name="slap" at={10} volume={0.5} /><Sfx name="marker" at={cue} volume={0.45} />
    </Region>
  );
};

/** Classic zoom-to-place map (US). focus (+ optional from) -> camera + pins. */
const MapScene: React.FC<Ctx> = ({ p, timing, dur, fps }) => {
  const f: Place = p.focus, from: Place | undefined = p.from;
  const pinAt = cueFrame(timing.words, p.pinCue ?? (f.label ?? "").split(",")[0].toLowerCase().replace(/\s/g, ""), fps, 2.2);
  const pins: Place[] = from ? [{ ...from, at: from.at ?? 6, side: "b" }, { ...f, at: pinAt, side: "l" }] : [{ ...f, at: pinAt, side: "r" }];
  const z = p.zoom ?? 5.5;
  return (
    <Region top={SAFE.top} bottom={640}>
      <MapZoom region="us" camFrom={from ? { ...from, zoom: z * 0.8 } : { ...US_CENTER, zoom: 1 }} camTo={{ lat: f.lat, lon: f.lon, zoom: z }} midpoint={!!from}
        camFrames={[6, Math.min(dur - 10, pinAt + 40)]} pins={pins} route={p.route} tag={p.tag} tagAt={pinAt + 20} />
    </Region>
  );
};

/** World map: pins on spoken names, dots burst on a cue word, camera pushes in to a target. */
const WorldScene: React.FC<Ctx> = ({ p, timing, dur, fps }) => {
  const pins: Place[] = (p.pins ?? []).map((x: any, i: number) => ({ ...x, at: cueFrame(timing.words, x.cue ?? x.label, fps, 1 + i), side: x.side ?? "r" }));
  const scatterAt = cueFrame(timing.words, p.scatterCue, fps, 3);
  const camAt = cueFrame(timing.words, p.camCue, fps, 3.5);
  return (
    <Region top={SAFE.top} bottom={640}>
      <MapZoom region="world" dark camFrom={p.camFrom ?? { lat: 20, lon: 10, zoom: 1 }} camTo={p.camTo ?? { lat: 42.3, lon: -71, zoom: 3 }} camFrames={[camAt, dur - 4]}
        pins={pins} scatter={p.scatter ?? []} scatterAt={scatterAt} />
    </Region>
  );
};

const ClippingScene: React.FC<Ctx> = ({ p, timing, fps }) => (
  <Region top={SAFE.top} bottom={600}>
    <Clipping source={p.source} date={p.date} headline={p.headline} body={p.body} highlight={p.highlight} stamp={p.stamp} note={p.note}
      highlightAt={cueFrame(timing.words, p.highlightCue ?? "oll", fps, 3)} stampAt={cueFrame(timing.words, p.stampCue ?? "correct", fps, 5)} />
  </Region>
);

const ListScene: React.FC<Ctx> = ({ p, timing, fps }) => {
  const frame = useCurrentFrame();
  const items: any[] = p.items;
  const fates = items.map((it, i) => cueFrame(timing.words, it.fateCue, fps, 3) + (it.winner ? 0 : i * 5));
  return (
    <Region top={SAFE.top + 20} bottom={560}>
      <div style={{ display: "flex", flexDirection: "column", gap: 34, alignItems: "stretch", width: 900 }}>
        {items.map((it, i) => {
          const at = cueFrame(timing.words, it.cue ?? it.big, fps, 0.6 + i * 1.5);
          const t = fall(frame, fps, at);
          const died = !it.winner && !!it.fate && frame > fates[i];
          const winnerOn = !!it.winner && frame > fates[i];
          const strike = interpolate(frame, [fates[i], fates[i] + 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <div key={i} style={{ transform: `translateY(${(1 - t) * -1500}px) rotate(${i % 2 ? 2 : -2.5}deg) scale(${winnerOn ? 1.06 : 1})`, opacity: t > 0.01 ? 1 : 0 }}>
              <Torn seed={40 + i} bg={winnerOn ? ("#dcbd62") : C.white} padding={30} rotate={i % 2 ? 1 : -1}>
                <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", position: "relative", opacity: died ? 0.5 : 1 }}>
                  <span style={{ fontFamily: fonts.display, fontSize: p.bigSize ?? 150, color: C.ink, position: "relative" }}>
                    {it.big}
                    {died && <span style={{ position: "absolute", left: -10, top: "52%", height: 16, width: `${strike * 108}%`, background: CP.coral, transform: "rotate(-3deg)", borderRadius: 6 }} />}
                  </span>
                  <span style={{ fontFamily: fonts.typewriter, fontSize: 48, color: C.ink }}>{it.small}</span>
                </div>
                {((died || winnerOn) && it.fate) && <div style={{ fontFamily: fonts.condensed, fontWeight: 700, fontSize: 40, letterSpacing: 4, color: died ? (CP.coral) : C.ink, textTransform: "uppercase", marginTop: 4 }}>{it.fate}</div>}
              </Torn>
              <Sfx name="slap" at={at + 2} volume={0.45} />
              {(died || winnerOn) && it.fate && <Sfx name={it.winner ? "pop" : "tick"} at={fates[i]} volume={0.5} />}
            </div>
          );
        })}
      </div>
    </Region>
  );
};

const ChartScene: React.FC<Ctx> = ({ p, timing, fps }) => {
  // bars grow on the spoken cue word of each bar (props.barCues), default evenly spaced
  const starts = (p.bars as any[]).map((b, i) => Math.round(cueFrame(timing.words, p.barCues?.[i] ?? b.label, fps, 1 + i * 1.2) / 2) * 2 - 8);
  return <Region top={SAFE.top} bottom={560}><BarChart title={p.title} bars={p.bars} max={p.max} unit={p.unit} note={p.note} starts={starts} /></Region>;
};

const TextScene: React.FC<Ctx> = ({ p, timing, fps }) => {
  const frame = useCurrentFrame();
  const lines: string[] = p.lines ?? [];
  return (
    <Region top={SAFE.top + 60} bottom={600}>
      {lines.map((l, i) => {
        const at = cueFrame(timing.words, l.split(" ")[0].replace(/[^a-z]/gi, ""), fps, 0.5 + i * 1.5);
        return <div key={i} style={{ marginBottom: 30 }}><KineticText words={l.split(" ")} start={at} every={6} size={170} /></div>;
      })}
      {p.footer && <div style={{ marginTop: 40, fontFamily: fonts.typewriter, fontSize: 46, background: C.ink, color: C.white, padding: "8px 26px", transform: `rotate(-2deg) translateY(${(1 - fall(frame, fps, 60)) * 800}px)` }}>{p.footer}</div>}
    </Region>
  );
};

/** Kinetic headline on top, chroma-keyed figure + falling stickers below, optional stamp slammed across the figure. */
const CutoutScene: React.FC<Ctx> = ({ p, timing, fps }) => {
  const stampCol = CP.coral;
  const frame = useCurrentFrame();
  const lines: string[] = p.lines ?? [];
  const stampAt = cueFrame(timing.words, p.stamp?.cue, fps, 3);
  const st = fall(frame, fps, stampAt, 20);
  const shake = Math.max(0, 1 - (frame - stampAt) / 9) * (frame >= stampAt ? 1 : 0);
  const r = rng(Math.floor(frame / 2) + 9);
  return (
    <>
      <div style={{ position: "absolute", inset: 0, transform: `translate(${(r() - 0.5) * 16 * shake}px, ${(r() - 0.5) * 16 * shake}px)` }}>
        {(p.figures ?? []).map((f: any, i: number) => (
          <Cutout key={i} src={f.src} x={f.x} y={f.y} w={f.w} rot={f.rot} depth={f.depth ?? 1} seed={f.seed ?? i + 1} blur={f.blur} flip={f.flip}
            at={f.cue ? cueFrame(timing.words, f.cue, fps, 1 + i) : (f.at ?? 4 + i * 6)} />
        ))}
        {p.stamp && (
          <div style={{ position: "absolute", left: p.stamp.x ?? 160, top: p.stamp.y ?? 1100, fontFamily: fonts.display, fontSize: 118, whiteSpace: "nowrap", color: stampCol, border: `14px solid ${stampCol}`, padding: "4px 30px", borderRadius: 16, background: "rgba(255,255,255,.12)",
            transform: `rotate(-12deg) scale(${2.2 - 1.2 * st})`, opacity: st > 0.02 ? 0.95 : 0, mixBlendMode: "multiply" }}>{p.stamp.text}</div>
        )}
      </div>
      <Region top={SAFE.top + 20} bottom={1000}>
        {lines.map((l, i) => {
          const at = cueFrame(timing.words, l.split(" ")[0].replace(/[^a-z]/gi, ""), fps, 0.4 + i * 1.4);
          return <div key={i} style={{ marginBottom: 18 }}><KineticText words={l.split(" ")} start={at} every={6} size={p.size ?? 140} accent={p.accent ?? []} chips={[C.ink, C.white]} /></div>;
        })}
      </Region>
      {p.stamp && <Sfx name="thud" at={stampAt} volume={0.75} />}
    </>
  );
};

const registry: Record<string, { C: React.FC<Ctx>; tone: Tone }> = {
  hook: { C: Hook, tone: "cream" }, map: { C: MapScene, tone: "cream" }, world: { C: WorldScene, tone: "ink" }, clipping: { C: ClippingScene, tone: "blue" },
  list: { C: ListScene, tone: "red" }, chart: { C: ChartScene, tone: "cream" }, text: { C: TextScene, tone: "cream" }, cutout: { C: CutoutScene, tone: "yellow" },
};
export const toneOf = (d?: SceneDef): Tone => (d ? ((d.props.tone as Tone) ?? registry[d.type].tone) : "cream");
const wipeColor: Record<Tone, string> = { cream: "#d9c7a0", ink: "#1b1815", red: "#c4271f", blue: "#2a5bd7", yellow: "#ffd93b" };

/**
 * One scene = camera(paper bg + back scraps + stickers + content + front scraps) + vignette + captions + grain + tear wipe + audio.
 * Camera: slow push-in with a tiny drift, quantised to 15 fps so it ticks like stop-motion.
 */
export const Scene: React.FC<{ def: SceneDef; timing: SceneTiming; dur: number; index: number; prev?: SceneDef }> = ({ def, timing, dur, index, prev }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const R = registry[def.type];
  const tone = toneOf(def);
  const sf = stepFrame(frame, fps, 15);
  const k = sf / dur;
  const r = rng(index * 7 + 3);
  const dir = r() > 0.5 ? 1 : -1;
  const origin = `${35 + r() * 30}% ${35 + r() * 30}%`;
  const cam = `scale(${1 + 0.07 * k}) rotate(${dir * 0.7 * k}deg) translate(${dir * -10 * k}px, ${-8 * k}px)`;
  const cutouts: any[] = def.props.cutouts ?? [];
  const renderCut = (c: any, i: number) => (
    <Cutout key={i} src={c.src} x={c.x} y={c.y} w={c.w} rot={c.rot} at={c.at ?? 6 + i * 5} depth={c.depth ?? 1} seed={c.seed ?? i + 20} blur={c.blur} sound={false} />
  );
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: cam, transformOrigin: origin }}>
        <Paper tone={tone} />
        <Scraps seed={index + 1} tone={tone} layer="back" />
        {cutouts.filter((c) => (c.depth ?? 1) <= 1).map(renderCut)}
        <R.C p={def.props} timing={timing} dur={dur} fps={fps} />
        {cutouts.filter((c) => (c.depth ?? 1) > 1).map(renderCut)}
        <Scraps seed={index + 1} tone={tone} layer="front" />
      </AbsoluteFill>
      <Vignette />
      <Captions words={timing.words} />
      <Grain />
      {index > 0 && <TearWipe color={wipeColor[toneOf(prev)]} seed={index} />}
      {timing.audio && <Sequence from={Math.round(SCENE_LEAD * fps)} layout="none"><Audio src={staticFile(timing.audio)} volume={1} /></Sequence>}
      {(def.props.sfx ?? []).map((s: { name: string; at: number }, i: number) => <Sfx key={i} name={s.name} at={s.at * fps} />)}
    </AbsoluteFill>
  );
};
