/** The network seen from above, as figures: what the plan of the window "Trains" draws (y down). Pure. */
import { lineOf } from "../../../../../../libs/engine/game/mono/way.ts";
import { nextKey, sections, sidesOf, SIDE_STEP, stationCells, xyOf } from "../../../../../../libs/engine/game/mono/net.ts";
import { holds, lineOfTrain, signalFree } from "../../../../../../libs/engine/game/mono/run.ts";
import { pointOn } from "../../../../../../libs/engine/game/mono/shape.ts";
import type { Mono, MonoTrain, Side, StationKind } from "../../../../../../libs/engine/game/mono/types.ts";

/** By `MonoLine.colour`. */
export const LINE_CSS = ["#4aa8d8", "#8fd05a", "#b56fd0", "#f2d15a", "#f08a4a", "#e8689a", "#4ecdb4", "#d9d9df"];
export const NO_LINE_CSS = "#8a8a90";

/** The least the plan shows, in tiles, and the room round the network. */
const LEAST = { w: 26, h: 12 }, EDGE = 2;
/** How far from the edge a signal stops the track of each side: the gap between two sections. */
const GAP = 0.22;

export interface PlanView {
  box: { x: number; y: number; w: number; h: number };
  /** The track, a path a section. `busy`: a train holds it. */
  sections: { d: string; busy: boolean }[];
  signals: { x: number; y: number; free: boolean }[];
  places: { id: number; kind: StationKind; name: string; x: number; y: number; w: number; h: number; ring?: string }[];
  trains: { id: number; x: number; y: number; colour: string; label: string; chosen: boolean }[];
}

const at = (n: number) => Math.round(n * 100) / 100;

/** The number of a train's name, else its first letter. */
export const trainLabel = (t: MonoTrain): string => /\d+/.exec(t.name)?.[0] ?? t.name.slice(0, 1).toUpperCase();

function trainAt(mono: Mono, t: MonoTrain): { x: number; y: number } | null {
  if (t.depot !== undefined) {
    const st = mono.stations.find((x) => x.id === t.depot);
    if (!st) return null;
    // side by side in the shed
    const n = mono.trains.filter((x) => x.depot === t.depot).indexOf(t), [x, y] = xyOf(lineOf(st)[0]);
    return { x: x + (n % 4) * 0.8 - 0.2, y: y + Math.floor(n / 4) * 0.8 + 0.2 };
  }
  if (!t.tiles.length) return null;
  const s = Math.max(0, Math.min(t.tiles.length - 1, t.at));
  if (t.tiles.every((k) => mono.track[k])) return pointOn(mono.track, t.tiles, s);
  const [x, y] = xyOf(t.tiles[Math.round(s)]);
  return { x, y };
}

export function planView(mono: Mono, chosen: { train?: number | null; line?: number | null } = {}): PlanView {
  const of = sections(mono), taken = new Set(mono.trains.flatMap((t) => holds(mono.track, t)));
  const paths = new Map<number, { d: string[]; busy: boolean }>();
  const cut = (k: string, s: Side) => mono.signals[k]?.side === s || mono.signals[nextKey(k, s)]?.side === (s + 2) % 4;
  for (const [key, tile] of Object.entries(mono.track)) {
    const n = of.get(key)!, [x, y] = xyOf(key);
    const part = paths.get(n) ?? { d: [], busy: false };
    paths.set(n, part);
    if (taken.has(key)) part.busy = true;
    const end = (s: Side) => {
      const by = cut(key, s) ? 0.5 - GAP : 0.5;
      return `${at(x + SIDE_STEP[s][0] * by)} ${at(y + SIDE_STEP[s][1] * by)}`;
    };
    const sides = sidesOf(tile.links);
    if (sides.length === 2) part.d.push(`M${end(sides[0])} Q${x} ${y} ${end(sides[1])}`);
    else for (const s of sides) part.d.push(`M${x} ${y} L${end(s)}`);
  }
  const signals = Object.entries(mono.signals).map(([key, signal]) => {
    const [x, y] = xyOf(key);
    return { x: x + SIDE_STEP[signal.side][0] / 2, y: y + SIDE_STEP[signal.side][1] / 2, free: signalFree(mono, key) };
  });
  const line = mono.lines.find((l) => l.id === chosen.line);
  const places = mono.stations.map((st) => {
    const cells = stationCells(st.kind, st.x, st.y, st.turn), xs = cells.map((c) => c.x), ys = cells.map((c) => c.y);
    const x = Math.min(...xs) - 0.5, y = Math.min(...ys) - 0.5;
    const ring = line?.orders.some((o) => o.station === st.id) ? LINE_CSS[line.colour] : undefined;
    return { id: st.id, kind: st.kind, name: st.name, x, y, w: Math.max(...xs) + 0.5 - x, h: Math.max(...ys) + 0.5 - y, ...(ring ? { ring } : {}) };
  });
  const trains = mono.trains.flatMap((t) => {
    const p = trainAt(mono, t), l = lineOfTrain(mono, t);
    return p ? [{ id: t.id, x: at(p.x), y: at(p.y), colour: l ? LINE_CSS[l.colour] : NO_LINE_CSS, label: trainLabel(t), chosen: t.id === chosen.train }] : [];
  });

  const xs = [...Object.keys(mono.track).map((k) => xyOf(k)[0]), ...places.flatMap((p) => [p.x, p.x + p.w])];
  const ys = [...Object.keys(mono.track).map((k) => xyOf(k)[1]), ...places.flatMap((p) => [p.y, p.y + p.h])];
  let x = 0, y = 0, w = LEAST.w, h = LEAST.h;
  if (xs.length) {
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    w = Math.max(LEAST.w, x1 - x0 + 2 * EDGE), h = Math.max(LEAST.h, y1 - y0 + 2 * EDGE);
    x = (x0 + x1 - w) / 2, y = (y0 + y1 - h) / 2;
  }
  return { box: { x: at(x), y: at(y), w: at(w), h: at(h) }, sections: [...paths.values()].map((p) => ({ d: p.d.join(" "), busy: p.busy })), signals, places, trains };
}
