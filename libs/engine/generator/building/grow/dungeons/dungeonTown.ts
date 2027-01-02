/**
 * The dungeons built up by the engine of the quarters (research.ts), as the knowledge quarter: a family of
 * its own for each, whose buildings are its three cut ones (voxelBuilding/kits/dungeons/cut/dungeonsCut.ts) with their wing ends and
 * angle annexes, and whose other kinds are places and pieces that stand alone. The engine is asked as the game asks it:
 * once for the start, once for the units, the ways of the dungeon given as ways already laid. Only the ground is the
 * dungeon's (dungeonGraph.ts). Its halls, works and pieces are those of its file (dungeons/*.json). Pure.
 */
import type { GrowAnswer, GrowAsk, GrowCell } from "../../../../game/growing/types.ts";
import { type DungeonId, type DungeonSize, LAYOUT, type Place, PLACES, type Range } from "./dungeonConfig.ts";
import { familyOf, type Town as Grown, townOf } from "../places/placeGrowing.ts";
import { researchGrow } from "../research.ts";
import type { Family } from "../quarters/siteKinds.ts";
import { cap } from "../research/researchTiles.ts";

type Spot = [number, number];

const FAMILIES = Object.fromEntries(Object.entries(PLACES).map(([id, place]) => [id, familyOf(place)])) as Record<DungeonId, Family>;

/** What is asked for about the middle: the great work and its place first. */
function middleOf({ halls, work }: Place): string[] {
  const [a, b, c] = Object.values(halls);
  return [work.stamp, "dplace", a[0], b[0], a[1], c[0]];
}
/** About each other centre: what stands alone first, then the buildings, mostly of one roof. */
function unitsOf({ halls, pieces }: Place, i: number): string[] {
  const roofs = Object.values(halls), [row, head, bend, fork] = roofs[i % 3], [other] = roofs[(i + 1) % 3];
  return [i % 3 === 1 ? "dcour" : pieces[i % pieces.length].stamp, row, row, head, row, i % 2 ? bend : fork, other, other];
}
/** Tiles from the middle the place never passes. */
const REACH = 64;

export interface Town extends Grown {
  /** The centres it grew about, one after the other, the middle apart. */
  hearts: Spot[];
}

/** What the place lays its ground with (`grower`, dungeonGraph.ts). */
export interface Ground {
  floor: Set<string>;
  paths: Set<string>;
  court: (x: number, y: number, r: number) => void;
  way: (a: Spot, b: Spot) => void;
}

/** Closes the floor (disc of two) and fills what it shuts in. */
function fill(floor: Set<string>, box: readonly string[]): void {
  const near = [-2, -1, 0, 1, 2].flatMap((x) => [-2, -1, 0, 1, 2].map((y): Spot => [x, y])).filter(([x, y]) => x * x + y * y <= 4);
  const about = (k: string) => {
    const [x, y] = k.split(",").map(Number);
    return near.map(([a, b]) => `${x + a},${y + b}`);
  };
  const wide = new Set([...floor].flatMap(about));
  for (const k of wide) if (about(k).every((n) => wide.has(n))) floor.add(k);
  const out = new Set([box[0]]);
  for (const k of out) {
    const [x, y] = k.split(",").map(Number);
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (Math.max(Math.abs(a), Math.abs(b)) <= REACH && !floor.has(`${a},${b}`)) out.add(`${a},${b}`);
  }
  for (const k of box) if (!out.has(k)) floor.add(k);
}

/**
 * Grows the place about one centre after the other: ways and courts for room, then the engine sets about that centre what
 * stands alone and the buildings, from what it had. Null: there is no room even to start.
 */
export function growTown(id: DungeonId, seed: number, rng: () => number, ground: Ground, size: DungeonSize = "large"): Town | null {
  const place = PLACES[id], family = FAMILIES[id];
  const { floor, paths, court, way } = ground, at = (x: number, y: number) => `${x},${y}`;
  const box = Array.from({ length: (2 * REACH + 1) ** 2 }, (_, i) => at(i % (2 * REACH + 1) - REACH, Math.floor(i / (2 * REACH + 1)) - REACH));
  const ask: GrowAsk = { config: "", seed, reach: REACH, blocked: [], units: [] };
  /** The ground of a court is ragged: its slits and holes are filled before anything is set on it. */
  const off = () => {
    fill(floor, box);
    return box.filter((k) => !floor.has(k));
  };
  for (let x = -15; x <= 15; x++) for (let y = -15; y <= 15; y++) if (x * x + y * y <= 230) floor.add(at(x, y));
  court(0, 0, LAYOUT.courtRadius.middle);
  const start: GrowAnswer = researchGrow(4, { ...ask, blocked: off() }, family);
  if (!start.ok) return null;
  let made = start;
  const done: { kind: string; n: number }[] = [];

  /** The engine sets these units on the floor there is, the ways of the place given as ways already laid. */
  const grow = (units: string[], heart?: Spot) => {
    const names = [...made.names, "Ground4SingleA"], had = new Set(made.grown.map(([x, y]) => at(x, y)));
    const built = new Set(made.closed.filter((c) => /^D[a-z]+(End|Line|Turn|Fork|Head)\d$/.test(made.names[c[2]])).map(([x, y]) => at(x, y)));
    // the ways still walked to from the middle (which is left open for the great work and its place)
    const seen = new Set(["0,0"]), from: Spot[] = [[0, 0]], laid: GrowCell[] = [];
    for (const [x, y] of from) {
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as Spot[]) {
        const k = at(a, b);
        if (!floor.has(k) || built.has(k) || seen.has(k)) continue;
        seen.add(k), from.push([a, b]);
        if (paths.has(k) && !had.has(k) && Math.hypot(a, b) > 17) laid.push([a, b, names.length - 1, 0, 0]);
      }
    }
    const next = researchGrow(4, { ...ask, blocked: off(), heart, units: units.map((target) => ({ target, bias: "reach", targetFirst: true, steps: 1 })), from: { names, grown: [...made.grown, ...laid], done: [...done] } }, family);
    if (!next.ok) return false;
    made = next;
    done.push(...units.map((kind) => ({ kind, n: 1 })));
    return true;
  };
  const wanted = LAYOUT.sizes[size], greats = place.greats.slice(0, wanted.greats), stands = (stamp: string) => made.grown.some(([, , n]) => made.names[n] === `${cap(stamp)}Lone0`);
  grow(middleOf(place));

  const within = ({ min, max }: Range) => min + Math.floor(rng() * (max - min + 1));
  const { centres, farCentre, courtRadius } = LAYOUT;
  const hearts: Spot[] = [], polar = ([x, y]: Spot, a: number, d: number): Spot => [Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d)];
  const lay = (a: Spot, b: Spot) => {
    const bend = (rng() - 0.5) * 9, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const mid: Spot = [Math.round((a[0] + b[0]) / 2 - (b[1] - a[1]) / d * bend), Math.round((a[1] + b[1]) / 2 + (b[0] - a[0]) / d * bend)];
    way(a, mid), way(mid, b);
  };
  /** One more centre: a way to it, a court, ways and courts about it, then what stands there. */
  const centre = (from: Spot, to: Spot, angle: number, i: number) => {
    lay(from, to);
    court(to[0], to[1], within(courtRadius.centre));
    for (const side of [-1, 1]) {
      if (side > 0 && rng() < 0.4) continue;
      const q = polar(to, angle + side * (0.5 + rng() * 1.1), 11 + Math.floor(rng() * 6));
      lay(to, q);
      court(q[0], q[1], within(courtRadius.side));
    }
    hearts.push(to);
    // a great work first, on a wide court: not on the arms toward the eye
    if (greats.length && ![0, 2].includes(i)) {
      court(to[0], to[1], 17);
      grow([greats[0].stamp], to);
      if (stands(greats[0].stamp)) greats.shift();
    }
    grow(unitsOf(place, i), to);
  };
  const angles = centres.angles.slice(0, wanted.centres).map((a) => (a + (rng() - 0.5) * centres.angleSpread) * Math.PI / 180);
  angles.forEach((a, i) => centre(polar([0, 0], a, 13), polar([0, 0], a, within(centres.distance)), a, i));
  // one more, farther out past one of those that are no gate's
  if (wanted.far) {
    const past = [1, 3, 4, 5][Math.floor(rng() * 4)], far = angles[past] + (rng() < 0.5 ? -0.35 : 0.35);
    centre(hearts[past], polar(hearts[past], far, within(farCentre.distance)), far, angles.length);
  }
  // a great work that found no room: about the earlier centres again
  for (const h of hearts) {
    if (!greats.length) break;
    court(h[0], h[1], 20);
    grow([greats[0].stamp], h);
    if (stands(greats[0].stamp)) greats.shift();
  }

  return { ...townOf(place, made), hearts };
}
