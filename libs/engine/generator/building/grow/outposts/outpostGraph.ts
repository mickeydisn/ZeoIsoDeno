/**
 * The layout of an outpost, in map tiles, the same way for every people (outposts/<people>.json): the engine of the
 * quarters grows it step by step, each toward its flag (places/placeGrowing.ts), on level ground (or on the land it is given); then it is closed: a
 * tile free about all that stands, a clean outline, the fence along it, one gate to the front (-y). A larger size is a
 * smaller one grown on: what stood stays. Pure, the same for the same (people, seed, step).
 */
import { subRng } from "../../../../asset/voxelEnv/params.ts";
import { landSide, solveHeights } from "../../../../game/quarters/heights.ts";
import { type Growth } from "../places/placeConfig.ts";
import { familyOf, flagOf, growUnits, type Made, type Stood, STREETS, townOf, type TownTile } from "../places/placeGrowing.ts";
import { type OutpostPeople, VILLAGE_OUTPOSTS, type VillagePeople } from "./outpostConfig.ts";

export type Tile = readonly [number, number];
/** A side of the fence, from a to b; `corner`: what it turns into at b. */
export interface FenceRun {
  a: Tile;
  b: Tile;
  corner: "outer" | "inner" | null;
}
/** What stands whole: its corner of lowest x and y, its size; `turn` 0: its front to -y, 3: to -x. Both face the eye. */
export interface OutpostPiece {
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
  turn: 0 | 3;
  /** One walks over it. */
  walked: boolean;
}
/** `P`: the eight of the dungeon demo unless said; `Outpost<VillagePeople>`: any of them. */
export interface Outpost<P extends VillagePeople = OutpostPeople> {
  people: P;
  /** The cut buildings, tile by tile, the one where one trades first. */
  houses: { kind: string; tiles: TownTile[] }[];
  pieces: OutpostPiece[];
  /** Every tile inside the fence. */
  ground: Tile[];
  /** The ways, and the open places. */
  paths: Tile[];
  square: Tile[];
  /** The fence, a tile side each; the gate is left out. */
  fence: FenceRun[];
  /** The left one of its two tiles, just inside the fence. */
  gate: Tile;
  /** The words of the file that found no room. */
  skipped: string[];
  /** On a land that is not level: the levels of its ground and of what lies about it, "x,y", from its middle. */
  level?: ReadonlyMap<string, number>;
}

/** Tiles from the middle the engine never passes; the tries a step has, its flag a little elsewhere each time. */
export const REACH = 40;
const TRIES = 12;
/** How far about the ground the levels are told: as far as its colour spreads (game/land/groundSets.ts). */
const ABOUT = 6;

const key = ([x, y]: Tile) => `${x},${y}`;
const cell = (k: string) => k.split(",").map(Number) as unknown as Tile;
const rect = (x: number, y: number, w: number, h: number): Tile[] => Array.from({ length: w * h }, (_, i): Tile => [x + (i % w), y + Math.floor(i / w)]);
export const pieceTiles = (p: OutpostPiece): Tile[] => rect(p.x, p.y, p.w, p.h);
const near = ([x, y]: Tile): Tile[] => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];

/** The fence round these tiles, their inside on its left. */
export function outline(tiles: Set<string>): FenceRun[] {
  const has = (x: number, y: number) => tiles.has(key([x, y]));
  const runs: FenceRun[] = [];
  for (const t of tiles) {
    const [x, y] = cell(t);
    // each side: the tile beyond it, its two ends, the way along it
    for (const [dx, dy, a, b] of [[0, -1, [x, y], [x + 1, y]], [1, 0, [x + 1, y], [x + 1, y + 1]], [0, 1, [x + 1, y + 1], [x, y + 1]], [-1, 0, [x, y + 1], [x, y]]] as [number, number, Tile, Tile][]) {
      if (has(x + dx, y + dy)) continue;
      const ax = -dy, ay = dx;
      const corner = !has(x + ax, y + ay) ? "outer" : has(x + ax + dx, y + ay + dy) ? "inner" : null;
      runs.push({ a, b, corner });
    }
  }
  return runs;
}

/** The side of the squares the outside is made of: a slit or a nook that is narrower is floor. */
const NOOK = 5;
/** No slit, no nook and no hole: what is left out is under a square that comes from the outside. */
export function smooth(floor: Set<string>): void {
  const all = [...floor].map(cell), xs = all.map((c) => c[0]), ys = all.map((c) => c[1]);
  const x0 = Math.min(...xs) - NOOK, y0 = Math.min(...ys) - NOOK, w = Math.max(...xs) + NOOK + 1 - x0, h = Math.max(...ys) + NOOK + 1 - y0;
  // on a grid: how many tiles of floor lie above and to the left of each, so that a square is told by its corners
  const sums = new Int32Array((w + 1) * (h + 1)), out = new Uint8Array(w * h), left = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sums[(y + 1) * (w + 1) + x + 1] = +floor.has(key([x0 + x, y0 + y])) + sums[y * (w + 1) + x + 1] + sums[(y + 1) * (w + 1) + x] - sums[y * (w + 1) + x];
  const bare = (x: number, y: number) => x >= 0 && y >= 0 && x + NOOK <= w && y + NOOK <= h && sums[(y + NOOK) * (w + 1) + x + NOOK] - sums[y * (w + 1) + x + NOOK] - sums[(y + NOOK) * (w + 1) + x] + sums[y * (w + 1) + x] === 0;
  // the squares joined to the corner, step by step
  const squares: Tile[] = [[0, 0]];
  out[0] = 1;
  for (const s of squares) {
    for (let y = 0; y < NOOK; y++) for (let x = 0; x < NOOK; x++) left[(s[1] + y) * w + s[0] + x] = 1;
    for (const [x, y] of near(s)) if (bare(x, y) && !out[y * w + x]) out[y * w + x] = 1, squares.push([x, y]);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!left[y * w + x]) floor.add(key([x0 + x, y0 + y]));
}

/** The levels: the engine's where it laid, those of the step before where they can stay, else the land; the gate is level.
 * Where the engine's leave no such ground across a gap the closing filled, only what stands is held to them. */
function levels(made: Made, floor: ReadonlySet<string>, solid: ReadonlySet<string>, gate: Tile, land: readonly number[], before?: Outpost<VillagePeople>): Map<string, number> | null {
  const side = landSide(REACH), inside = (v: number) => Math.max(0, Math.min(side - 1, v + REACH + 1)), want = new Map<string, number>();
  for (const k of floor) {
    const [x, y] = cell(k);
    for (const c of rect(x - ABOUT, y - ABOUT, 2 * ABOUT + 1, 2 * ABOUT + 1)) if (!want.has(key(c))) want.set(key(c), land[inside(c[1]) * side + inside(c[0])]);
  }
  const laid = new Map([...made.grown, ...made.closed].map(([x, y], i): [string, number] => [key([x, y]), made.relief?.[i] ?? 0]).filter(([k]) => floor.has(k)));
  const stands = [...laid].filter(([k]) => solid.has(k));
  const old = [...before?.level ?? []], level = [0, -1].flatMap((dy) => [-1, 0, 1].map((dx): [string, string] => [key([gate[0] + dx, gate[1] + dy]), key([gate[0] + dx + 1, gate[1] + dy])]));
  const was = new Set(before?.ground.map(key));
  const near = old.filter(([k]) => was.has(k));
  for (const fixed of before ? [[...old, ...laid], [...near, ...laid], [...laid], [...near, ...stands], stands] : [[...laid], stands]) {
    const found = solveHeights({ land: want, fixed: new Map(fixed), level });
    if (found) return found;
  }
  return null;
}

/** The outpost about what the engine laid; null: no gate can be had, or something is cut off. */
function closed(people: VillagePeople, made: Made, skipped: string[], land: readonly number[] | undefined, before: Outpost<VillagePeople> | undefined, growth: Growth): Outpost<VillagePeople> | null {
  const { place, things } = VILLAGE_OUTPOSTS[people], town = townOf(place, made);
  const pieces = town.stamps.flatMap((s): OutpostPiece[] => {
    if (!s.thing) return [];
    const { size: [w], walked } = things[s.thing];
    // (turned when the engine set it the other way round)
    return [{ kind: s.thing, x: s.x, y: s.y, w: s.w, h: s.d, turn: s.w === w ? 0 : 3, walked: !!walked }];
  });
  // one trades in the building asked for first, the nearest to the middle
  const first = growth.steps[0].units.find((u) => u in place.halls);
  const off = (h: Outpost["houses"][number]) => (h.kind === first ? 0 : 1000) + Math.min(...h.tiles.map((t) => Math.hypot(t.x, t.y)));
  const houses = [...town.houses].sort((a, b) => off(a) - off(b));
  const stands = [...houses.flatMap((h) => h.tiles.map((t): Tile => [t.x, t.y])), ...pieces.filter((p) => !p.walked).flatMap(pieceTiles)];
  const solid = new Set(stands.map(key)), over = new Set(pieces.filter((p) => p.walked).flatMap(pieceTiles).map(key));

  const floor = new Set([...town.ways, ...town.stamps.flatMap((s) => rect(s.x, s.y, s.w, s.d))].map(key));
  for (const [x, y] of [...stands, ...[...over].map(cell)]) for (const c of rect(x - 1, y - 1, 3, 3)) floor.add(key(c));
  smooth(floor);

  // the gate: straight out from a way past nothing that stands, where the place comes the farthest to the front
  const paths = new Set(town.ways.map(key).filter((k) => !solid.has(k) && !over.has(k))), all = [...floor].map(cell), front = Math.min(...all.map((c) => c[1]));
  const reach = [...paths].map(cell).flatMap(([x, y]) => {
    const low = Math.min(...all.filter((c) => c[0] >= x - 2 && c[0] <= x + 3).map((c) => c[1]));
    return rect(x, low, 2, y - low + 1).every((c) => !solid.has(key(c)) && !over.has(key(c))) ? [{ x, y, low, long: y - low + 3 * (low - front) }] : [];
  }).sort((p, q) => p.long - q.long || Math.abs(p.x) - Math.abs(q.x) || p.x - q.x || p.y - q.y)[0];
  if (!reach) return null;
  const gate: Tile = [reach.x, reach.low - 1];
  for (const c of rect(gate[0] - 1, gate[1], 4, 2)) floor.add(key(c));
  for (const c of rect(...gate, 2, reach.y - gate[1] + 1)) paths.add(key(c)), floor.add(key(c));
  smooth(floor);

  // all of it is walked to from the gate
  const seen = new Set([key(gate)]);
  for (const k of seen) for (const n of near(cell(k))) if (floor.has(key(n)) && !solid.has(key(n))) seen.add(key(n));
  if (seen.size + solid.size !== floor.size) return null;

  const level = land && levels(made, floor, new Set([...solid, ...over]), gate, land, before);
  if (level === null) return null;
  const square = town.stamps.filter((s) => !s.thing).flatMap((s) => rect(s.x, s.y, s.w, s.d)).filter((c) => !solid.has(key(c)) && !over.has(key(c)) && !paths.has(key(c)));
  const fence = outline(floor).filter(({ a, b }) => !(a[1] === gate[1] && b[1] === gate[1] && Math.min(a[0], b[0]) >= gate[0] && Math.max(a[0], b[0]) <= gate[0] + 2));
  return { people, houses, pieces, ground: [...floor].map(cell), paths: [...paths].map(cell), square, fence, gate, skipped, ...(level ? { level } : {}) };
}

/** The last step of its file. */
export const lastStep = (people: VillagePeople, growth: Growth = VILLAGE_OUTPOSTS[people].growth): number => growth.sizes.large;

const FAMILIES = Object.fromEntries(Object.entries(VILLAGE_OUTPOSTS).map(([people, { place }]) => [people, familyOf(place, STREETS)])) as Record<VillagePeople, ReturnType<typeof familyOf>>;

/** The outpost after each step of its file, up to `step`, one by one; `land`: that of the engine (`GrowAsk.land`), REACH about the middle. */
export function* outpostGrowth<P extends VillagePeople>(people: P, seed: number, step: number, land?: number[], growth: Growth = VILLAGE_OUTPOSTS[people].growth): Generator<Outpost<P>, void> {
  const { place } = VILLAGE_OUTPOSTS[people], what = `outpost ${people}`, level = land ?? new Array<number>(landSide(REACH) ** 2).fill(0);
  let stood: Stood | undefined, skipped: string[] = [], before: Outpost<VillagePeople> | undefined;
  for (let i = 0; i <= Math.min(step, lastStep(people, growth)); i++) {
    for (let n = 0; ; n++) {
      if (n === TRIES) throw new Error(`${what} ${seed}: step ${i} cannot be closed`);
      const from = stood ?? { seed: Math.floor(subRng(seed, `${what} engine ${n}`)() * 0x7fffffff), reach: REACH, land: level, made: undefined as unknown as Made, done: [] };
      const grown = growUnits(place, FAMILIES[people], from, growth.steps[i].units, flagOf(growth, people, seed, i, n), !stood);
      const layout = grown && closed(people, grown.stood.made, [...skipped, ...grown.skipped], land, before, growth);
      if (!layout) continue;
      stood = grown.stood, skipped = layout.skipped, before = layout;
      yield layout as Outpost<P>;
      break;
    }
  }
}
export const outpostSteps = <P extends VillagePeople>(people: P, seed: number, step: number, growth?: Growth): Outpost<P>[] => [...outpostGrowth(people, seed, step, undefined, growth)];

export const outpostLayout = <P extends VillagePeople>(people: P, seed: number, step: number): Outpost<P> => outpostSteps(people, seed, step).at(-1)!;
