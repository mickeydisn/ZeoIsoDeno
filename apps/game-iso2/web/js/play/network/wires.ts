/**
 * The current as things to draw (libs/engine/game/current/CURRENT.md): the posts beside the roads, the two wires hung
 * from post to post, the pylon-lamp of each quarter, and the paths a spark may run. Pure.
 */
import { poolOf } from "../../../../../../libs/engine/core/placed/lamps.ts";
import { hasCurrent, liveWires, quarterLit } from "../../../../../../libs/engine/game/current/current.ts";
import { postAt } from "../../../../../../libs/engine/game/current/wires.ts";
import { nextKey, SIDE_STEP, sidesOf, xyOf } from "../../../../../../libs/engine/game/mono/net.ts";
import { LEVEL_PX } from "../../../../../../libs/engine/iso/view.ts";
import type { GameState, Rules } from "../../../../../../libs/engine/game/types.ts";
import type { MarkWire, SceneMark, SceneSprite, SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import { round3 } from "./geo.ts";

/** How far from the middle of its tile a post stands; the pylon of a quarter, on the edge. */
const EDGE = 0.4, PYLON_EDGE = 0.46;
/** Px at zoom 1 above the ground where the wires hang (the arms of `poteau`), their sag, half the gap of the two. */
const HIGH = 68, SAG = 5, GAP = 0.09;
/** A wire is sorted this much nearer than its ground: over who walks under it. */
const OVER = 1.4;

/** What of the state the posts and wires are made of (`track`: they hang to it). */
type Wired = Pick<GameState, "wires" | "paths" | "placed"> & { mono?: GameState["mono"] };

export interface Ground {
  level(x: number, y: number): number;
  /** Levels the deck of a bridge raises who stands there. */
  lift(x: number, y: number): number;
}
/** A point of a wire: on the ground (tile (i, j) spans i..i+1), and px above it. */
export interface WirePoint {
  x: number;
  y: number;
  up: number;
}
/** The wire between two ends (posts, or a post and the track). */
export interface Span {
  a: string;
  b: string;
  from: WirePoint;
  to: WirePoint;
}

const pylonSides = (s: Wired): Set<string> => new Set(s.placed.flatMap((p) => p.grow?.pylon ? [`${p.grow.pylon.x},${p.grow.pylon.y},${p.grow.pylon.side}`] : []));

/** Where the post of a wire tile stands, from the middle of the tile: at a side of the road, never where its pylon is. */
export function postOffset(s: Wired, key: string, pylons = pylonSides(s)): [number, number] {
  const links = s.wires?.[key] ?? 0;
  const free = (a: number, b: number) =>
    [a, b].find((side) => !s.paths[nextKey(key, side as 0)] && !pylons.has(`${key},${side}`)) ?? [a, b].find((side) => !pylons.has(`${key},${side}`)) ?? a;
  const alongX = links & 0b0101, alongY = links & 0b1010;
  if (alongX && !alongY) return [0, SIDE_STEP[free(3, 1)][1] * EDGE];
  if (alongY && !alongX) return [SIDE_STEP[free(2, 0)][0] * EDGE, 0];
  // a bend, a branch, a cross: a corner, the outer one of a bend
  const corner = (plus: number, minus: number) => (links & plus) || !(links & minus) ? -EDGE : EDGE;
  return [corner(1, 4), corner(2, 8)];
}

/** Each stretch of wire from one post to the next, or to the track, once. */
export function wireSpans(s: Wired, ground: Ground): Span[] {
  const wires = s.wires ?? {}, track = s.mono?.track, pylons = pylonSides(s), out: Span[] = [], done = new Set<string>();
  const end = (key: string): WirePoint => {
    const [x, y] = xyOf(key);
    if (wires[key] === undefined) return { x: x + 0.5, y: y + 0.5, up: Math.max(6, (track![key].h - ground.level(x, y)) * LEVEL_PX) };
    const [dx, dy] = postOffset(s, key, pylons);
    return { x: round3(x + 0.5 + dx), y: round3(y + 0.5 + dy), up: round3(HIGH + ground.lift(x + dx, y + dy) * LEVEL_PX) };
  };
  for (const key in wires) {
    if (!postAt(s as GameState, key)) continue;
    for (const side of sidesOf(wires[key])) {
      let to = nextKey(key, side);
      // no post on the way: the wire goes straight on
      while (wires[to] !== undefined && !postAt(s as GameState, to)) to = nextKey(to, side);
      if (wires[to] === undefined && !track?.[to]) continue;
      const id = key < to ? `${key}|${to}` : `${to}|${key}`;
      if (done.has(id)) continue;
      done.add(id);
      out.push({ a: key, b: to, from: end(key), to: end(to) });
    }
  }
  return out;
}

/** The wire of a span as points about a tile apart, sagging in the middle. */
export function spanPoints({ from, to }: Span): WirePoint[] {
  const n = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.y - from.y)));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return { x: round3(from.x + (to.x - from.x) * t), y: round3(from.y + (to.y - from.y) * t), up: round3(from.up + (to.up - from.up) * t - SAG * 4 * t * (1 - t)) };
  });
}

export const wirePiece = (id: string, a: WirePoint, b: WirePoint, more: Partial<MarkWire> = {}): SceneMark =>
  ({ kind: "mark", id, shape: "wire", from: [a.x, a.y], to: [b.x, b.y], up: a.up, upTo: b.up, sag: 0, over: OVER, ...more });

/** The two thin wires of each span, cut by tile so that each piece is sorted where it is. */
export function wireMarks(spans: Span[], id = "net:wire", color?: string): SceneMark[] {
  return spans.flatMap((span) => {
    const line = spanPoints(span), dx = span.to.x - span.from.x, dy = span.to.y - span.from.y, len = Math.hypot(dx, dy) || 1;
    return [-GAP, GAP].flatMap((g, w) => {
      const side = (p: WirePoint) => ({ ...p, x: round3(p.x - dy / len * g), y: round3(p.y + dx / len * g) });
      return line.slice(1).map((p, i) => wirePiece(`${id}:${span.a}|${span.b}:${w}:${i}`, side(line[i]), side(p), color ? { color } : {}));
    });
  });
}

/** The posts (drawing `poteau`), turned as the line goes. */
export function postThings(s: Wired, ground: Ground, keys = Object.keys(s.wires ?? {}), id = "net:wire:post"): SceneSprite[] {
  const pylons = pylonSides(s);
  return keys.filter((k) => postAt(s as GameState, k)).map((key): SceneSprite => {
    const [x, y] = xyOf(key), [dx, dy] = postOffset(s, key, pylons), lift = ground.lift(x + dx, y + dy);
    const links = s.wires![key];
    return { kind: "sprite", id: `${id}:${key}`, label: "bld_poteau", x: round3(x + dx), y: round3(y + dy), w: 1, h: 1, dir: links & 0b1010 && !(links & 0b0101) ? "NW" : "NE", ...(lift ? { lift } : {}) };
  });
}

export interface PylonLamp {
  id: number;
  /** As a sprite stands: (i, j) is the middle of tile (i, j). */
  x: number;
  y: number;
  lit: boolean;
  /** Of the light of its quarter. */
  color?: string;
}

/** The pylon of each quarter: on the edge between its road and itself, lit when its network gives something. */
export function pylonLamps(s: GameState, rules: Rules): PylonLamp[] {
  if (!hasCurrent(rules)) return [];
  return s.placed.flatMap((p) => {
    const at = p.grow?.pylon;
    return at ? [{ id: p.id, x: round3(at.x + SIDE_STEP[at.side][0] * PYLON_EDGE), y: round3(at.y + SIDE_STEP[at.side][1] * PYLON_EDGE), lit: quarterLit(s, rules, p), color: poolOf(rules.builds.find((b) => b.id === p.build)?.grows?.family) }] : [];
  });
}

/** Lit, its glass is bright by day too (the first `over`), and shines at night (the second). */
export const lampThing = (l: PylonLamp, lift = 0): SceneSprite => ({
  kind: "sprite", id: `net:wire:lamp:${l.id}`, label: "bld_lampadaire", x: l.x, y: l.y, w: 1, h: 1, dir: "NE",
  ...(l.lit ? { over: [false, true].map((glow) => ({ label: "lit_lampadaire", dx: 0, dy: 0, ...(glow ? { glow } : {}), ...(l.color ? { tint: l.color } : {}) })) } : {}), ...(lift ? { lift } : {}),
});

/** The owners of the draw list of the current, each made again only when what it draws changes. */
export class WireThings {
  private seen?: GameState;
  private from: unknown[] = [];
  private lamps = "";
  /** The wire as drawn, and the wire tiles that are live: where sparks may run. */
  spans: Span[] = [];
  live = new Set<string>();

  update(s: GameState, rules: Rules, ground: Ground): Record<string, SceneThing[]> {
    if (s === this.seen) return {};
    this.seen = s;
    const groups: Record<string, SceneThing[]> = {};
    const lamps = pylonLamps(s, rules), key = lamps.map((l) => `${l.id}:${l.x},${l.y}:${l.lit ? 1 : 0}`).join();
    this.live = s.wires ? liveWires(s, rules) : new Set();
    // the pylons move the posts of their road
    const from = [s.wires, s.paths, s.earth, s.decks, s.mono?.track, lamps.map((l) => `${l.x},${l.y}`).join()];
    if (from.some((v, i) => v !== this.from[i])) {
      this.from = from;
      this.spans = s.wires ? wireSpans(s, ground) : [];
      groups["net:wires"] = s.wires ? [...postThings(s, ground), ...wireMarks(this.spans)] : [];
    }
    if (key !== this.lamps) {
      this.lamps = key;
      groups["net:pylons"] = lamps.map((l) => lampThing(l, ground.lift(l.x, l.y)));
    }
    return groups;
  }
}
