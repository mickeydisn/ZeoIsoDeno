/**
 * The lines of the trains over the map, while the window of the trains is open: each line along its rails in its colour,
 * a numbered badge a train, the stations one may pick. All at a constant size on the screen. Pure.
 */
import { lineRoute, stationRoute } from "../../../../../../libs/engine/game/mono/route.ts";
import { stationCells } from "../../../../../../libs/engine/game/mono/net.ts";
import { LEVEL_PX } from "../../../../../../libs/engine/iso/view.ts";
import { back, lengthOf, pointOn } from "../../../../../../libs/engine/game/mono/shape.ts";
import type { Mono, MonoOrder } from "../../../../../../libs/engine/game/mono/types.ts";
import { lineOf } from "../../../../../../libs/engine/game/mono/way.ts";
import type { SceneMark } from "../../../../../../iso-game/protocol/scene.ts";
import { LINE_CSS, NO_LINE_CSS, trainLabel } from "../../ui/trains/lineColours.ts";

/** What the window of the trains shows (`IsoHud.trainsShown`). */
export interface TrainsShown {
  line: number | null;
  train: number | null;
  from: number | null;
  to: number | null;
  picking: boolean;
}

/** Css px of the way out and of the way back. */
const THERE = 8, BACK = 4.5, FAINT = 0.25;
/** The colour of a station that may be picked, and of one that may not. */
const PICK = "#ffffff", NO = "#6a6a70";

/** The keys of a way as points of the drawing, along the curves of the rails, at their height. */
export function wayPoints(mono: Mono, keys: string[]): [number, number, number][] {
  const out: [number, number, number][] = [];
  const add = (s: number) => {
    const p = pointOn(mono.track, keys, s);
    out.push([p.x + 0.5, p.y + 0.5, p.z]);
  };
  add(0);
  for (let i = 0; i < keys.length - 1; i++) for (const s of [i + 0.25, i + 0.5, i + 0.75]) add(s);
  add(keys.length - 1);
  return out;
}

function lineMarks(id: string, mono: Mono, orders: MonoOrder[], color: string, on: boolean): SceneMark[] {
  return lineRoute(mono, orders).flatMap((keys, i): SceneMark[] => {
    if (!keys) return [];
    const back = i > 0 && i === orders.length - 1;
    return [{
      kind: "mark", id: `${id}:${i}`, shape: "line", points: wayPoints(mono, keys), color,
      width: back ? BACK : THERE, alpha: on ? 1 : FAINT, ...(on ? { flow: true } : {}),
    }];
  });
}

/** The middle of a station at the height of its rails. */
export function stationPoint(mono: Mono, id: number): { x: number; y: number; z: number } | null {
  const st = mono.stations.find((s) => s.id === id);
  if (!st) return null;
  const line = lineOf(st), [x, y] = line[Math.floor(line.length / 2)].split(",").map(Number);
  return { x: x + 0.5, y: y + 0.5, z: mono.track[`${x},${y}`]?.h ?? st.level };
}

/** The ways and, while one picks, the stations. */
export function lineThings(mono: Mono, shown: TrainsShown): SceneMark[] {
  const { from, to, picking } = shown, preview = from !== null && to !== null;
  const train = shown.train === null ? undefined : mono.trains.find((t) => t.id === shown.train);
  const focus = picking || from !== null ? undefined : train ? train.line : shown.line ?? undefined;
  const chosen = picking || from !== null || mono.lines.some((l) => l.id === focus);
  const out = mono.lines.flatMap((l) => lineMarks(`trains:line:${l.id}`, mono, l.orders, LINE_CSS[l.colour], !chosen || l.id === focus));
  if (preview) {
    // the colour the new line will have (actions.ts)
    const colour = LINE_CSS.findIndex((_, i) => !mono.lines.some((l) => l.colour === i));
    const stop = (station: number): MonoOrder => ({ station, take: "none", drop: false, until: "done" });
    out.push(...lineMarks("trains:preview", mono, [stop(from), stop(to)], LINE_CSS[colour < 0 ? mono.lines.length % LINE_CSS.length : colour], true));
  }
  if (picking) {
    for (const st of mono.stations) {
      if (st.kind === "depot" || st.with !== undefined) continue;
      const ok = from === null || st.id === from || !!stationRoute(mono, from, st.id);
      out.push({ kind: "mark", id: `trains:station:${st.id}`, shape: "dot", ...stationPoint(mono, st.id)!, r: ok ? 10 : 5, color: ok ? PICK : NO, ...(ok ? {} : { alpha: 0.6 }) });
    }
  }
  return out;
}

/** The names of the stations and depots, over their roofs. */
export const nameThings = (mono: Mono): SceneMark[] =>
  mono.stations.filter((st) => st.with === undefined).map((st) => {
    const cells = stationCells(st.kind, st.x, st.y, st.turn), xs = cells.map((c) => c.x), ys = cells.map((c) => c.y), x = Math.min(...xs), y = Math.min(...ys);
    return { kind: "mark", id: `trains:name:${st.id}`, shape: "text", text: st.name, x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1, up: 9 * LEVEL_PX };
  });

/** A badge a train that is out, at its middle. */
export function badgeThings(mono: Mono, shown: TrainsShown): SceneMark[] {
  return mono.trains.flatMap((t): SceneMark[] => {
    if (t.depot !== undefined || !t.tiles.length || !t.tiles.every((k) => mono.track[k])) return [];
    const p = pointOn(mono.track, t.tiles, back(mono.track, t.tiles, t.at, lengthOf(t) / 2));
    const line = mono.lines.find((l) => l.id === t.line), round = (v: number) => Math.round(v * 20) / 20;
    return [{
      kind: "mark", id: `trains:badge:${t.id}`, shape: "dot", x: round(p.x + 0.5), y: round(p.y + 0.5), z: round(p.z),
      r: t.id === shown.train ? 16 : 12, color: line ? LINE_CSS[line.colour] : NO_LINE_CSS, text: trainLabel(t),
    }];
  });
}

/** The three owners of the draw list, each made again only when needed; nothing while the window is closed. */
export class TrainLines {
  private madeFrom: unknown[] = [];
  private open = false;

  update(mono: Mono | undefined, shown: TrainsShown | null): Record<string, SceneMark[]> {
    if (!shown || !mono) {
      if (!this.open) return {};
      this.open = false;
      this.madeFrom = [];
      return { "train-lines": [], "train-names": [], "train-badges": [] };
    }
    this.open = true;
    const from = [
      mono.track, mono.signals,
      JSON.stringify(mono.stations.map((s) => [s.id, s.name, s.x, s.y, s.turn])),
      JSON.stringify([shown, mono.lines.map((l) => [l.id, l.colour, l.orders.map((o) => o.station)])]),
      shown.train === null ? undefined : mono.trains.find((t) => t.id === shown.train)?.line,
    ];
    const groups: Record<string, SceneMark[]> = { "train-badges": badgeThings(mono, shown) };
    if (from.length !== this.madeFrom.length || from.some((v, i) => v !== this.madeFrom[i])) {
      this.madeFrom = from;
      groups["train-lines"] = lineThings(mono, shown);
      groups["train-names"] = nameThings(mono);
    }
    return groups;
  }
}
