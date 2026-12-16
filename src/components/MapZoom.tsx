import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { geoAlbersUsa, geoNaturalEarth1, geoGraticule10, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import statesTopo from "../../public/geo/states-10m.json";
import worldTopo from "world-atlas/countries-110m.json";
import { fall, stepFrame } from "../lib/motion";
import { C, fonts } from "../lib/theme";
import { Sfx } from "./Sfx";
import { CP, CP_SHADOW, CP_FIBRE } from "../cutpaper/CutPaper";

export type Place = { label?: string; lat: number; lon: number; year?: string; at?: number; side?: "l" | "r" | "b" };
export type Cam = { lat: number; lon: number; zoom: number };

const W = 1080, H = 1000;
/** Side labels keep this much room to the map edge at the final camera: the scene camera pushes in up to 7% and crops the frame edge. The tag is centred for the same reason. */
const EDGE = 80;
const us = (() => {
  const proj = geoAlbersUsa().scale(1350).translate([W / 2, H / 2]);
  const fc: any = feature(statesTopo as any, (statesTopo as any).objects.states);
  return { proj, paths: fc.features.map((f: any) => geoPath(proj)(f) ?? "") as string[], grid: null as string | null };
})();
const world = (() => {
  const fc: any = feature(worldTopo as any, (worldTopo as any).objects.countries);
  const proj = geoNaturalEarth1().fitExtent([[10, 120], [W - 10, H - 120]], { type: "Sphere" } as any);
  return { proj, paths: fc.features.map((f: any) => geoPath(proj)(f) ?? "") as string[], grid: geoPath(proj)(geoGraticule10()) as string };
})();

/**
 * Paper-cut map with a stop-motion camera. region "us" (Albers USA states) or "world" (Natural Earth, countries).
 * cam.from -> cam.to over camFrames; pins drop in at their `at` frames (with a pop); optional dashed route between the first two pins;
 * `scatter` = extra dots popping in one after another from `scatterAt`. Stroke widths and pins counter-scale with the zoom.
 */
export const MapZoom: React.FC<{
  region?: "us" | "world"; camFrom: Cam; camTo: Cam; camFrames?: [number, number]; pins: Place[]; route?: boolean; tag?: string; tagAt?: number;
  scatter?: [number, number][]; scatterAt?: number; midpoint?: boolean; dark?: boolean;
}> = ({ region = "us", camFrom, camTo, camFrames = [6, 90], pins, route = false, tag, tagAt = 60, scatter = [], scatterAt = 0, midpoint = false, dark = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const R = region === "world" ? world : us;
  const sf = stepFrame(frame, fps, 12);
  const t = interpolate(sf, camFrames, [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const P = (c: { lat: number; lon: number }) => (R.proj([c.lon, c.lat]) ?? [W / 2, H / 2]) as number[];
  const a = P(camFrom), b = P(camTo);
  const bEnd = midpoint && pins.length > 1 ? [(P(pins[0])[0] + P(pins[1])[0]) / 2, (P(pins[0])[1] + P(pins[1])[1]) / 2] : b;
  const cx = a[0] + (bEnd[0] - a[0]) * t, cy = a[1] + (bEnd[1] - a[1]) * t;
  const s = camFrom.zoom + (camTo.zoom - camFrom.zoom) * t;
  const tx = W / 2 - cx * s, ty = H / 2 - cy * s;
  const entrance = fall(frame, fps, 0);
  const inv = 1 / s;
  const labelW = (l: string) => l.length * 29 + 40;
  const p0 = pins[0] ? P(pins[0]) : null, p1 = pins[1] ? P(pins[1]) : null;
  const dash = p1 ? interpolate(sf, [(pins[1].at ?? 0), (pins[1].at ?? 0) + 40], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  const ocean = (dark ? CP.teal : CP.tealMid);
  const land = [CP.cream, "#dcc9a9", CP.creamLight];
  return (
    <div style={{ width: W, height: H, position: "relative", overflow: "hidden", transform: `translateY(${(1 - entrance) * -1200}px) rotate(1deg)`, background: ocean, border: `10px solid ${CP.cream}`, filter: CP_SHADOW }}>
      <svg width={W} height={H} style={{ display: "block" }}>
        <g transform={`translate(${tx} ${ty}) scale(${s})`}>
          {R.grid && <path d={R.grid} fill="none" stroke={"rgba(255,255,255,.35)"} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />}
          {R.paths.map((d, i) => (
            <path key={i} d={d} fill={land[i % 3]} stroke={C.ink} strokeWidth={region === "world" ? 1 : 1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          ))}
          {route && p0 && p1 && (
            <path d={`M ${p0[0]} ${p0[1]} Q ${(p0[0] + p1[0]) / 2} ${(p0[1] + p1[1]) / 2 - 22} ${p1[0]} ${p1[1]}`} fill="none" stroke={CP.coral} strokeWidth={8} pathLength={1} strokeDashoffset={dash} vectorEffect="non-scaling-stroke" strokeLinecap="round" style={{ strokeDasharray: "0.02 0.02" }} />
          )}
          {scatter.map(([lat, lon], i) => {
            const k = fall(frame, fps, scatterAt + i * 2, 24); const p = P({ lat, lon });
            return <circle key={i} cx={p[0]} cy={p[1]} r={(7 + (i % 3) * 3) * inv * k} fill={CP.coral} stroke={CP.creamLight} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />;
          })}
          {pins.map((pl, i) => {
            const p = P(pl); const k = fall(frame, fps, pl.at ?? 0, 20); const big = i === pins.length - 1 || pins.length === 1;
            // keep the label on screen: flip a side label when it would run past the frame edge where the camera ends up.
            // Decided once from the final camera, so a label never jumps sides mid-move.
            const sx = p[0] * camTo.zoom + (W / 2 - bEnd[0] * camTo.zoom), room = labelW(pl.label ?? "") + 40 + EDGE;
            const want = pl.side ?? "r";
            const side = want === "l" && sx - room < 0 ? "r" : want === "r" && sx + room > W ? "l" : want;
            return (
              <g key={i} transform={`translate(${p[0]} ${p[1]}) scale(${inv})`} opacity={k > 0.02 ? 1 : 0}>
                <g transform={`translate(0 ${(1 - k) * -300})`}>
                  <circle r={big ? 22 : 15} fill={CP.coral} stroke={CP.creamLight} strokeWidth={6} />
                  {pl.label && (
                    <g transform={side === "b" ? `translate(${labelW(pl.label) / 2} 110)` : `translate(${side === "r" ? 40 : -40} ${big ? -50 : -30})`}>
                      <rect x={side === "r" ? 0 : -labelW(pl.label)} y={-46} width={labelW(pl.label)} height={68} fill={C.ink} stroke={"none"} strokeWidth={0} transform={"rotate(-2)"} />
                      <text x={side === "r" ? 20 : -labelW(pl.label) + 20} y={6} fontFamily={fonts.display} fontWeight={undefined} fontSize={42} fill={C.white}>{pl.label}</text>
                      {/* the label is tilted -2deg, so one end of its lower edge dips (the left end for "l" and a centred "b" label); the year sits low enough that its cream outline stays clear of the label */}
                      {pl.year && <text x={side === "r" ? 20 : -labelW(pl.label) + 20} y={side === "b" ? 104 : 94} fontFamily={fonts.display} fontWeight={undefined} fontSize={74} fill={CP.coral} stroke={CP.creamLight} strokeWidth={8} paintOrder="stroke">{pl.year}</text>}
                    </g>
                  )}
                </g>
              </g>
            );
          })}
        </g>
      </svg>
      {<div style={{ position: "absolute", inset: 0, backgroundImage: CP_FIBRE, backgroundSize: "1024px", mixBlendMode: "overlay", opacity: 0.55, pointerEvents: "none" }} />}
      {tag && <div style={{ position: "absolute", left: "50%", bottom: 34, whiteSpace: "nowrap", background: CP.mustard, color: C.ink, fontFamily: fonts.display, fontWeight: undefined, fontSize: 40, padding: "8px 20px", transform: "translateX(-50%) rotate(-2deg)", opacity: frame >= tagAt ? 1 : 0 }}>{tag}</div>}
      {pins.map((pl, i) => <Sfx key={i} name="pop" at={(pl.at ?? 0) + 3} volume={0.5} />)}
      {scatter.length > 0 && <Sfx name="tick" at={scatterAt} volume={0.35} />}
    </div>
  );
};
