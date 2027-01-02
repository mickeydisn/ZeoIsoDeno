/**
 * A dungeon that grows step by step, as a quarter does, rather than thrown in one go (dungeonGraph.ts): the engine of
 * the quarters alone grows it (research.ts), unit after unit, toward one flag after the other, as its file says
 * (`growth` in dungeons/<id>.json); it lays the ways and follows the land itself. Only the closing is a dungeon's, made
 * anew after each step from what the engine laid: the floor round it, the wall, the two gates, the rocks, forecourts and
 * plazas, each by its place, so that they stay where nothing changed. All steps share one frame, the middle of the great
 * court at (HALF, HALF). Pure: `growDungeon` changes nothing of what it is given, and gives the same answer for it.
 * A trial, not in the game.
 */
import { subRng } from "../../../../asset/voxelEnv/params.ts";
import { CLIMB, gentle, landSide, solveHeights } from "../../../../game/quarters/heights.ts";
import { type Growth } from "../places/placeConfig.ts";
import { familyOf, flagOf, growUnits, type Made, type Stood, STREETS, townOf } from "../places/placeGrowing.ts";
import { type DungeonId, type DungeonRelief, DUNGEONS, type DungeonSize, GROWTHS, LAYOUT, PLACES } from "./dungeonConfig.ts";
import { closing, connected, type DungeonLayout, open, outlined, porch, townThings } from "./dungeonGraph.ts";
import { type Cell, CELL, cell, type Decor, type DungeonThing, forecourts, furnisher, key, rect } from "./dungeonTools.ts";

/** The side of the frame, and the middle of it. */
const FRAME = 160, HALF = FRAME / 2;
/** Tiles from the middle the engine never passes: the closing, the porches and the wall still fit in the frame. */
const REACH = 64;
/** The levels are told from the middle: raised so much, none is under 0. */
const BASE = CLIMB + 4;
/** Rocks: one place a block of so many tiles, this share of them taken. */
const ROCKS = { block: 6, share: 0.5 };

const FAMILIES = Object.fromEntries(Object.entries(PLACES).map(([id, place]) => [id, familyOf(place, STREETS)])) as Record<DungeonId, ReturnType<typeof familyOf>>;

/** The step at which it is as large as each size; null: it does not grow. */
export const growSteps = (id: DungeonId): Record<DungeonSize, number> | null => GROWTHS[id]?.sizes ?? null;

export interface GrowingDungeon {
  id: DungeonId;
  seed: number;
  relief: DungeonRelief;
  step: number;
  last: boolean;
  layout: DungeonLayout;
  /** The words of the step that found no room. */
  skipped: string[];
  /** The flag of the step, a tile of the layout; none for the start. */
  flag?: Cell;
  /** The tries the step took. */
  tries: number;
  stood: Stood;
  /** The file's growth when it was given in place of it (startDungeon); kept for growDungeon. */
  growth?: Growth;
}

/** The land about the middle, in levels from it, one step a tile at most: what the engine is given, made once. */
export function landOf(id: string, seed: number, relief: DungeonRelief, reach = REACH): number[] {
  const { rise, tilt, waves: [across = [0, 0], along = [0, 0]], terrace } = LAYOUT.reliefs[relief];
  const phase = subRng(seed, `grow ${id} levels`), a = phase() * 6.283, b = phase() * 6.283;
  const height = (x: number, y: number) => Math.round((rise + (x + y) * tilt + across[0] * Math.sin(x * across[1] + a) + along[0] * Math.sin(y * along[1] + b)) / terrace) * terrace;
  const side = landSide(reach), middle = height(0, 0);
  const raw = Array.from({ length: side * side }, (_, i) => Math.max(-CLIMB, Math.min(CLIMB, height(i % side - reach - 1, Math.floor(i / side) - reach - 1) - middle)));
  return [...gentle(raw, side)];
}

/** A draw in [0, 1) of its own for a place. */
const at = (seed: number, what: string) => subRng(seed, what)();

/**
 * The dungeon about what the engine laid, a function of it alone (and of the seed, place by place): the floor is all of
 * it widened as a town is closed, the wall its outline, a gate to the south and one to the west on the nearest way, then
 * rocks, forecourts and plazas. With the step before, its floor stays, and its gates while nothing has grown past them.
 * Null: a gate cannot be had, or something is cut off.
 */
export function closeDungeon(id: DungeonId, seed: number, made: Made, land: readonly number[], before?: DungeonLayout, stay = true): DungeonLayout | null {
  const def = DUNGEONS[id], cells = [...made.grown, ...made.closed];
  // the things, as the engine's tiles tell them
  const things: DungeonThing[] = [], town = townOf(PLACES[id], made);
  const places = townThings(town, id, furnisher(() => 0, new Set(), new Set(), new Set(), things, new Set()).put, things, () => {});
  const solid = new Set(things.flatMap((t) => t.solid).map(key));

  const floor = new Set(cells.map(([x, y]) => key([x, y])));
  closing(floor);
  // after it: widened once only
  if (before) {
    const out = new Set([...before.wall, ...before.entrances].map(key));
    for (const c of before.ground) if (!out.has(key(c))) floor.add(key([c[0] - HALF, c[1] - HALF]));
  }
  const paths = new Set(cells.filter(([, , n]) => /^Ground\d/.test(made.names[n])).map(([x, y]) => key([x, y])).filter((k) => !solid.has(k)));

  // each gate on the way that comes nearest to its side, straight to it past nothing that stands, and rather on its own
  // side of the middle than beside the other
  const gates = (["south", "west"] as const).map((side) => {
    const flip = ([x, y]: Cell): Cell => side === "south" ? [x, y] : [y, x];
    const all = [...floor].map((k) => flip(cell(k)));
    const old = stay && before?.gates.find((g) => g.side === side)?.cells.map(([x, y]) => flip([x - HALF, y - HALF]));
    if (old) {
      // where it was: nothing further out before it, and its way still free
      const [a, b] = old[0], way: Cell[] = [];
      let y = b;
      while (y < b + FRAME && !paths.has(key(flip([a, y])))) way.push([a, y], [a + 1, y++]);
      if (y < b + FRAME && all.every(([x, y]) => x < a - 3 || x > a + 4 || y > b) && way.every((c) => !solid.has(key(flip(c))))) {
        for (const c of way) paths.add(key(flip(c)));
        return { side, cells: old.map(flip) };
      }
    }
    // the outermost tile of each line
    const outer = new Map<number, number>();
    for (const [x, y] of all) outer.set(x, Math.min(y, outer.get(x) ?? Infinity));
    const reach = [...paths].map((k) => flip(cell(k))).flatMap(([a, b]) => {
      const low = Math.min(...[-3, -2, -1, 0, 1, 2, 3, 4].map((i) => outer.get(a + i) ?? Infinity));
      const clear = rect(a - 2, low - 4, 6, b - low + 5).every((c) => !solid.has(key(flip(c))));
      return clear ? [{ a, b, long: b - low, aside: Number(Math.abs(a) > Math.abs(low)) }] : [];
    }).sort((p, q) => p.aside - q.aside || p.long - q.long || Math.abs(p.a) - Math.abs(q.a) || p.a - q.a || p.b - q.b)[0];
    return reach ? porch(floor, paths, side, flip([reach.a, reach.b])) : null;
  });
  if (!gates[0] || !gates[1]) return null;
  const framed = gates as DungeonLayout["gates"];
  connected(floor);
  const { outside, round, wall } = outlined(floor);
  const opens = (g: DungeonLayout["gates"][number]) => g.cells.every(([x, y]) => !floor.has(key([x, y])) && outside.has(key(g.side === "south" ? [x, y - 1] : [x - 1, y])));
  if (!framed.every(opens)) return null;
  for (const k of paths) if (!floor.has(k) || solid.has(k)) paths.delete(k);

  // rocks, a place a block, clear of all that stands, of the ways and of the walk round
  const taken = new Set<string>(), take = (list: Cell[]) => list.forEach((c) => taken.add(key(c)));
  for (const t of things) {
    if (t.tiles) t.solid.forEach(([x, y]) => take(rect(x - 1, y - 1, 3, 3)));
    else take(rect(t.x - 1, t.y - 1, t.w + 2, t.h + 2));
  }
  for (const g of framed) g.cells.forEach(([x, y]) => take(rect(x - 3, y - 3, 7, 7)));
  for (const k of places) taken.add(k);
  const edge = Math.ceil((REACH + 8) / ROCKS.block);
  for (let i = -edge; i < edge && def.masses; i++) {
    for (let j = -edge; j < edge; j++) {
      const what = `grow ${id} rock ${i},${j}`, rng = subRng(seed, what);
      if (rng() >= ROCKS.share) continue;
      const w = rng() < 0.5 ? 3 : 2, x = i * ROCKS.block + Math.floor(rng() * (ROCKS.block - w - 1)), y = j * ROCKS.block + Math.floor(rng() * (ROCKS.block - w - 1));
      // a tile of floor about it, which may be that of the walk round
      const bare = (c: Cell) => floor.has(key(c)) && !taken.has(key(c));
      const free = rect(x - 1, y - 1, w + 2, w + 2).every(bare) && rect(x, y, w, w).every((c) => !paths.has(key(c)) && !round.has(key(c)));
      if (free) things.push({ kind: "mass", x, y, w, h: w, turn: 0, solid: rect(x, y, w, w), landmark: false });
    }
  }
  const stops = new Set(things.flatMap((t) => t.solid).map(key));

  // the forecourts, each thing by a draw of its own
  const shut = new Set(framed.flatMap((g) => g.cells.flatMap(([x, y]) => rect(x - 2, y - 2, 5, 5))).map(key));
  const free = new Set([...floor].filter((k) => !stops.has(k))), ways = new Set([...paths, ...round]);
  const decor: Decor[] = [], courts = new Set<string>(), used = new Set(ways);
  for (const t of [...things].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const front = forecourts(subRng(seed, `grow ${id} front ${t.kind} ${t.x},${t.y}`), [t], new Set([...free, ...t.solid.map(key)]), used, shut);
    for (const d of front.decor) decor.push(d), d.cells.forEach((c) => (used.add(key(c)), free.delete(key(c))));
    for (const c of front.courts) courts.add(key(c)), used.add(key(c));
  }
  const decorated = new Set(decor.flatMap((d) => d.cells).map(key));

  // flat plazas: every free block of three, at the places and about the great court
  const yards = new Set<string>(), far = Math.ceil((REACH + 12) / CELL) * CELL;
  for (let x = -far; x <= far; x += CELL) {
    for (let y = -far; y <= far; y += CELL) {
      const tiles = rect(x, y, CELL, CELL);
      if (tiles.map(key).some((k) => !floor.has(k) || stops.has(k) || decorated.has(k) || courts.has(k) || round.has(k))) continue;
      if (!tiles.some((c) => places.has(key(c))) && Math.hypot(x, y) > 16) continue;
      for (const c of tiles) yards.add(key(c));
    }
  }

  // the levels: the engine's where it laid, else the land, one step a tile at most from them; where its own leave no
  // such ground across a gap the closing filled, only what stands is held to them
  const side = landSide(REACH), ground = [...floor].map(cell).concat(wall);
  const laid = new Map(cells.map(([x, y], i): [string, number] => [key([x, y]), made.relief?.[i] ?? 0]).filter(([k]) => floor.has(k)));
  const want = new Map(ground.map(([x, y]) => [key([x, y]), laid.get(key([x, y])) ?? land[(y + REACH + 1) * side + x + REACH + 1] ?? 0]));
  const level = solveHeights({ land: want, fixed: laid }) ?? solveHeights({ land: want, fixed: new Map([...laid].filter(([k]) => stops.has(k))) });
  if (!level) return null;

  // into the frame
  const move = ([x, y]: Cell): Cell => [x + HALF, y + HALF];
  const moved = (keys: Iterable<string>) => [...keys].map((k) => move(cell(k)));
  const entries = framed.map((g) => ({ side: g.side, cells: g.cells.map(move) }));
  const entrances = new Set(framed.flatMap((g) => g.cells).map(key));
  const heights = new Array<number>(FRAME * FRAME).fill(0);
  for (const [k, v] of level) {
    const [x, y] = move(cell(k));
    heights[y * FRAME + x] = v + BASE;
  }
  const layout: DungeonLayout = {
    id,
    w: FRAME,
    h: FRAME,
    ground: ground.map(move),
    wall: wall.filter((c) => !entrances.has(key(c))).map(move),
    entrances: entries.flatMap((g) => g.cells),
    gates: entries,
    paths: moved(paths),
    yards: moved(yards),
    ring: moved(round),
    things: things.map((t): DungeonThing => ({
      ...t,
      x: t.x + HALF,
      y: t.y + HALF,
      solid: t.solid.map(move),
      ...(t.tiles ? { tiles: t.tiles.map((c) => ({ ...c, x: c.x + HALF, y: c.y + HALF })) } : {}),
    })),
    courts: moved(courts),
    decor: decor.map((d) => ({ kind: d.kind, cells: d.cells.map(move) })),
    level: heights,
    steady: true,
  };
  return open(layout) && [...round].every((k) => !stops.has(k) && !decorated.has(k)) ? layout : null;
}

/** A step, tried again (its flag a little elsewhere) while its closing fails. */
function stepOf(id: DungeonId, seed: number, relief: DungeonRelief, step: number, from?: GrowingDungeon, given?: Growth): GrowingDungeon {
  const growth = given ?? GROWTHS[id]!, was = from?.stood;
  for (let n = 0; n <= LAYOUT.retries; n++) {
    const before = was ?? { seed: Math.floor(at(seed, `grow ${id} engine ${n}`) * 0x7fffffff), reach: REACH, land: landOf(id, seed, relief), made: undefined as unknown as Made, done: [] };
    const flag = flagOf(growth, id, seed, step, n), made = growUnits(PLACES[id], FAMILIES[id], before, growth.steps[step].units, flag, !was);
    const close = (stay: boolean) => made && closeDungeon(id, seed, made.stood.made, made.stood.land, from?.layout, stay);
    const layout = close(true) ?? (from ? close(false) : null);
    if (made && layout) {
      return { id, seed, relief, step, last: step === growth.sizes.large, layout, skipped: made.skipped, ...(flag ? { flag: [flag[0] + HALF, flag[1] + HALF] as Cell } : {}), tries: n + 1, stood: made.stood, ...(given ? { growth: given } : {}) };
    }
  }
  throw new Error(`dungeon ${id} ${seed}: step ${step} cannot be closed`);
}

/** Step 0: the middle court, its great work and first houses, walled, two gates. */
export function startDungeon(id: DungeonId, seed: number, relief: DungeonRelief, growth?: Growth): GrowingDungeon {
  if (!growth && !GROWTHS[id]) throw new Error(`dungeon ${id} does not grow`);
  return stepOf(id, seed, relief, 0, undefined, growth);
}

/** One step more; null when the last one has grown. */
export function growDungeon(g: GrowingDungeon): GrowingDungeon | null {
  return g.last ? null : stepOf(g.id, g.seed, g.relief, g.step + 1, g, g.growth);
}
