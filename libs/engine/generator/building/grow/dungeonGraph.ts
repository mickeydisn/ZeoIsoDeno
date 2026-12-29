/**
 * The layout of a dungeon, one an age: a great walled place in the mountains. Ways go out as a star from a middle
 * court, arms of unlike lengths with forks, and on them courts made of blocks of 2x2 and 3x3 tiles, so the outline is
 * ragged and the wall follows it. Great structures and full masses of rock (3x3 at least) stand in the courts with a
 * walk about each; nothing solid is a single tile. Every tile has a level: terraces, one small step at most between
 * neighbours. Tiles only; drawn by voxelBuilding/dungeonScene.ts. Pure, the same for the same (id, seed). Not in the
 * rules, not in the game yet.
 */
import { subRng } from "../../../asset/voxelEnv/params.ts";
import { CAMP_PLANS, type CampPlan, growHouse } from "./dungeonCamp.ts";
import { growTown } from "./dungeonTown.ts";

export type DungeonId = "barrows" | "camp" | "necropolis" | "cathedral" | "foundry" | "junction" | "launchsite";
export type Cell = [number, number];
/** A building or landmark: its corner of lowest x and y, its size, the tiles of it that stop a walker. */
export interface DungeonThing {
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 0: the front to -y; 3: to -x. Both face the eye. */
  turn: 0 | 3;
  solid: Cell[];
  landmark: boolean;
  /** Drawn larger than it was made (the city only). */
  scale?: number;
  /** A composed ruin: its cells of CELL by CELL tiles (corner), the sides joined to another (+x, +y, -x, -y). */
  parts?: { x: number; y: number; joined: boolean[]; addon?: string }[];
  /** A grown building (age 2): the cells of its centre line and of its wing end (dungeonCamp.ts). */
  line?: Cell[];
  head?: Cell[];
  /** A house of the town (age 4): its cut tiles as the quarter engine laid them (dungeonTown.ts). */
  tiles?: { x: number; y: number; name: string; turn: number }[];
}
export interface DungeonLayout {
  id: DungeonId;
  w: number;
  h: number;
  /** All the tiles of the place: courts, wall and masses. */
  ground: Cell[];
  wall: Cell[];
  /** The open tiles of the wall, two a gate, and which side of the wall each gate is on. */
  entrances: Cell[];
  gates: { side: "south" | "west"; cells: Cell[] }[];
  paths: Cell[];
  /** Flat plazas one walks across. */
  yards: Cell[];
  /** The way two wide all round, just inside the fence; nothing solid on it. */
  ring: Cell[];
  things: DungeonThing[];
  /** The plaza forecourts, against the composed buildings; one walks over them. */
  courts: Cell[];
  /** The decor forecourts: they stop a walker; `kind`: which of the two of the dungeon. */
  decor: Decor[];
  /** The level of each tile of the ground, at y * w + x; 0 outside it. */
  level: number[];
}

export interface Decor {
  kind: 0 | 1;
  cells: Cell[];
}

interface Landmark {
  kind: string;
  w: number;
  h: number;
  /** Its solid tiles; all of it when not said. */
  solid?: Cell[];
  /** A composed ruin: its cells, in cells; `addon`: what is plugged at the end of a wing. */
  blocks?: Cell[];
  addon?: string;
  /** A grown building: the box it grows in. */
  grown?: true;
}
export interface DungeonDef {
  age: number;
  name: string;
  text: string;
  /** About how wide and deep it comes out. */
  w: number;
  h: number;
  /** The great work of the middle court, then those at the ends of the arms. */
  middle: Landmark;
  ends: Landmark[];
  /** How much longer the arms are than the plain star; and the masses of rock. */
  reach: number;
  masses: number;
  /** How much wider the courts are. */
  grow: number;
  /** Built up by the engine of the quarters (dungeonTown.ts): no great works, ruins nor tall ruins of its own. */
  town?: true;
  /** The composed ruins of the courts: their kinds, what plugs into them, how many. */
  ruins: { types: string[]; addons: string[]; n: number };
  /** From age 3, the tall ruins: their kind, the two annexes of their angles, how many. */
  tall?: { kind: string; annexes: [string, string]; n: number };
}

export const rect = (x: number, y: number, w: number, h: number): Cell[] => Array.from({ length: w * h }, (_, i): Cell => [x + (i % w), y + Math.floor(i / w)]);
const blocks = (at: Cell[]): Cell[] => at.flatMap(([x, y]) => rect(x, y, 2, 2));
/** Four pairs of stones and the eldest in the middle of the ten by ten; four plinths and the tomb of the eight by eight. */
const RING: Cell[] = blocks([[4, 0], [4, 8], [0, 4], [8, 4], [4, 4]]);
const TOMB: Cell[] = blocks([[0, 0], [6, 0], [0, 6], [6, 6], [3, 3]]);

/** The cuts of a composed great ruin, in cells. */
const GREAT: Cell[][] = [
  [[0, 0], [3, 0], [0, 1], [3, 1], [0, 2], [1, 2], [2, 2], [3, 2]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [2, 1], [2, 2], [1, 2], [3, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [3, 2], [3, 1]],
  [[0, 0], [2, 0], [3, 0], [0, 1], [1, 1], [2, 1], [0, 2], [2, 2], [3, 2]],
];

export const DUNGEONS: Record<DungeonId, DungeonDef> = {
  barrows: {
    age: 1, name: "Les Tertres des Premiers", w: 80, h: 80, reach: 4, grow: 1, masses: 4,
    text: "Un cimetière d’avant la mémoire : tertres herbus, dolmens et totems d’os autour d’un grand cercle de pierres. Au fond, la gueule d’une grotte.",
    middle: { kind: "circle", w: 10, h: 10, solid: RING },
    ends: [{ kind: "cave", w: 10, h: 6 }, { kind: "howe", w: 12, h: 9, blocks: GREAT[0], addon: "greatTotem" }, { kind: "lodge", w: 12, h: 9, blocks: GREAT[2], addon: "barrow" }, { kind: "henge", w: 12, h: 9, blocks: GREAT[3], addon: "greatTotem" }],
    ruins: { types: ["howe", "lodge", "henge"], addons: ["barrow", "dolmen", "totem", "cairn", "bonehut", "menhirs", "ossuary"], n: 6 },
  },
  camp: {
    age: 2, name: "Le Camp des sables", w: 86, h: 86, reach: 5, grow: 1, masses: 4,
    text: "Un camp abandonné dans les dunes : tentes déchirées, tours de guet, chariots brisés, les os d’une bête immense et une fosse sans fond.",
    middle: { kind: "pit", w: 10, h: 10 },
    ends: [{ kind: "beast", w: 14, h: 6 }, { kind: "pavilion", w: 7, h: 7 }, { kind: "barracks", w: 19, h: 17, grown: true }, { kind: "depot", w: 19, h: 17, grown: true }],
    // grown buildings, and the blocks that stand alone among them
    ruins: { types: ["barracks", "depot", "bivouac"], addons: ["wagon", "fire"], n: 7 },
  },
  necropolis: {
    age: 3, name: "La Nécropole engloutie", w: 90, h: 90, reach: 6, grow: 1, masses: 4,
    text: "Des ruines pâles rendues au désert : mausolées, colonnes brisées, obélisques, une pyramide à degrés et un temple qui s’enfonce dans l’eau.",
    middle: { kind: "court", w: 8, h: 8, solid: TOMB },
    ends: [{ kind: "temple", w: 14, h: 12 }, { kind: "pyramid", w: 11, h: 11 }, { kind: "colossus", w: 5, h: 5 }, { kind: "peristyle", w: 15, h: 9, blocks: GREAT[1], addon: "mausoleum" }],
    tall: { kind: "sepulchre", annexes: ["pylon", "domeTomb"], n: 1 },
    ruins: { types: ["peristyle", "tombhall", "archive"], addons: ["mausoleum", "obelisk", "shrine", "head", "columns", "arch", "sarcophagi"], n: 7 },
  },
  cathedral: {
    age: 4, name: "La Cathédrale noyée", w: 100, h: 100, reach: 9, grow: 2, masses: 5,
    text: "Une ville sainte rendue aux marais, bâtie sur des machines plus vieilles qu’elle : une aiguille noire aux anneaux luisants domine des nefs crevées, des cloîtres et des cryptes à ciel ouvert.",
    middle: { kind: "needle", w: 10, h: 10 },
    // the pieces that the cut buildings do not take the place of
    town: true, ends: [],
    ruins: { types: ["nave", "cloister", "crypt"], addons: ["relic"], n: 0 },
  },
  foundry: {
    age: 5, name: "La Forge du colosse", w: 110, h: 110, reach: 13, grow: 3, masses: 5,
    text: "Les caravanes venaient y dépecer les restes d’un géant de métal à genoux : halles crevées, fours éventrés et hangars réduits à leurs poutres autour d’un cœur encore chaud.",
    middle: { kind: "automaton", w: 10, h: 10 },
    ends: [{ kind: "hall", w: 12, h: 9, blocks: GREAT[0], addon: "furnace" }, { kind: "kiln", w: 15, h: 9, blocks: GREAT[1], addon: "chimney" }, { kind: "shed", w: 12, h: 9, blocks: GREAT[2], addon: "boiler" }, { kind: "hall", w: 12, h: 9, blocks: GREAT[3], addon: "furnace" }],
    tall: { kind: "millworks", annexes: ["crucible", "derrick"], n: 2 },
    ruins: { types: ["hall", "kiln", "shed"], addons: ["furnace", "chimney", "boiler"], n: 10 },
  },
  junction: {
    age: 6, name: "La Cité du réacteur mort", w: 118, h: 118, reach: 16, grow: 4, masses: 5,
    text: "Une ville d’avant évacuée en une nuit : salles des turbines, caveaux d’alliage et tours de bureaux effondrées autour d’un réacteur dont la lueur violette ne s’éteint pas.",
    middle: { kind: "reactor", w: 10, h: 10 },
    ends: [{ kind: "turbine", w: 12, h: 9, blocks: GREAT[0], addon: "coil" }, { kind: "vault", w: 15, h: 9, blocks: GREAT[1], addon: "horn" }, { kind: "tower", w: 12, h: 9, blocks: GREAT[2], addon: "core" }, { kind: "turbine", w: 12, h: 9, blocks: GREAT[3], addon: "coil" }],
    tall: { kind: "highrise", annexes: ["liftShaft", "pylonGrid"], n: 2 },
    ruins: { types: ["turbine", "vault", "tower"], addons: ["coil", "horn", "core"], n: 11 },
  },
  launchsite: {
    age: 7, name: "La Porte du ciel", w: 128, h: 128, reach: 20, grow: 5, masses: 5,
    text: "Un centre de recherche rasé sous un anneau brisé plus haut que tout : quartiers éventrés, casemates fendues, paraboles tombées et carcasses de fusées.",
    middle: { kind: "skyring", w: 10, h: 10 },
    ends: [{ kind: "hab", w: 12, h: 9, blocks: GREAT[0], addon: "wreck" }, { kind: "bunker", w: 15, h: 9, blocks: GREAT[1], addon: "mast" }, { kind: "array", w: 12, h: 9, blocks: GREAT[2], addon: "module" }, { kind: "hab", w: 12, h: 9, blocks: GREAT[3], addon: "wreck" }],
    tall: { kind: "control", annexes: ["radar", "gantryTower"], n: 3 },
    ruins: { types: ["hab", "bunker", "array"], addons: ["wreck", "mast", "module"], n: 12 },
  },
};

/** The tall ruins, in cells: T and L wings, and the angles where an annex is plugged; the smaller where room lacks. */
export const TALL_SHAPES: { wings: Cell[]; corners: Cell[] }[] = [
  { wings: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]], corners: [[0, 1], [2, 1]] },
  { wings: [[0, 0], [1, 0], [2, 0], [1, 1]], corners: [[0, 1], [2, 1]] },
  { wings: [[0, 0], [0, 1], [0, 2], [1, 0]], corners: [[1, 1]] },
  { wings: [[0, 0], [1, 0], [0, 1]], corners: [[1, 1]] },
];

export const key = ([x, y]: readonly [number, number]) => `${x},${y}`;
export const cell = (k: string) => k.split(",").map(Number) as unknown as Cell;
export const SIDES: Cell[] = [[0, 1], [1, 0], [-1, 0], [0, -1]];

/** The side of a cell of a composed ruin, in tiles. */
export const CELL = 3;
/** The clusters of the courts, in cells: great crosses first, then crosses, T and L; the last three where room lacks. */
export const SHAPES: Cell[][] = [
  [[2, 0], [2, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [2, 3], [2, 4]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [1, 3]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [2, 1], [2, 2]],
  [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [1, 0]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [1, 1]],
  [[0, 0], [1, 0], [0, 1]],
];
export const turnCells = (cells: Cell[], n: number): Cell[] => {
  let out = cells;
  for (let i = 0; i < n; i++) {
    const top = Math.max(...out.map((c) => c[1]));
    out = out.map(([x, y]): Cell => [top - y, x]);
  }
  return out;
};
export const cellTiles = (blocks: Cell[]): Cell[] => blocks.flatMap(([x, y]) => rect(x * CELL, y * CELL, CELL, CELL));
/** The cells of a ruin at (x, y): their joined sides, the addon on the last end of a wing. */
export const partsOf = (blocks: Cell[], x: number, y: number, addon?: string): NonNullable<DungeonThing["parts"]> => {
  const has = new Set(blocks.map(key));
  const out: NonNullable<DungeonThing["parts"]> = blocks.map(([a, b]) => ({ x: x + a * CELL, y: y + b * CELL, joined: [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dy]) => has.has(key([a + dx, b + dy]))) }));
  const end = [...out].reverse().find((p) => p.joined.filter(Boolean).length === 1);
  if (end && addon) {
    end.addon = addon;
    // the annex takes the place of that cell: the module beside it closes its own end
    const s = end.joined.indexOf(true), next = out.find((p) => p.x === end.x + [CELL, 0, -CELL, 0][s] && p.y === end.y + [0, CELL, 0, -CELL][s])!;
    next.joined[(s + 2) % 4] = false;
  }
  return out;
};

/**
 * The ruins laid tile by tile (voxelBuilding/kits/dungeonsCut.ts): no addon in their cells, their wing ends and angles
 * are of the cut shape; and no crossing of four ways, for which there is no tile.
 */
export const CUT_KINDS: ReadonlySet<string> = new Set(["nave", "cloister", "crypt", "barracks", "depot", "bivouac"]);
/** The cells without their crossings: one arm of each is dropped. */
function uncross(cells: Cell[]): Cell[] {
  const next = ([x, y]: Cell, has: Set<string>) => SIDES.map(([dx, dy]): Cell => [x + dx, y + dy]).filter((c) => has.has(key(c)));
  for (;;) {
    const has = new Set(cells.map(key)), cross = cells.find((c) => next(c, has).length > 3);
    if (!cross) return cells;
    has.delete(key(next(cross, has)[0]));
    const kept = new Set([key(cross)]), queue = [cross];
    for (const c of queue) for (const n of next(c, has)) if (!kept.has(key(n))) kept.add(key(n)), queue.push(n);
    cells = cells.filter((c) => kept.has(key(c)));
  }
}

export function dungeonLayout(id: DungeonId, seed: number): DungeonLayout {
  const def = DUNGEONS[id];
  if (!def) throw new Error(`no dungeon ${id}`);
  // the larger ones may shut a way with a great work: then another throw of the same seed
  for (let n = 0; ; n++) {
    const o = throwLayout(id, seed, n ? `dungeon ${id} ${n}` : `dungeon ${id}`);
    if (n === 30 || open(o)) return o;
  }
}

/** Whether every open tile is walked to from the gates. */
function open(o: DungeonLayout): boolean {
  const solid = new Set([...o.wall, ...o.things.flatMap((t) => t.solid), ...o.decor.flatMap((d) => d.cells)].map(key)), floor = new Set(o.ground.map(key).filter((k) => !solid.has(k)));
  for (const gate of o.gates) {
    const seen = new Set(gate.cells.map(key)), queue = [...gate.cells];
    for (const [x, y] of queue) {
      for (const [dx, dy] of SIDES) {
        const k = key([x + dx, y + dy]);
        if (floor.has(k) && !seen.has(k)) seen.add(k), queue.push([x + dx, y + dy]);
      }
    }
    if ([...floor].some((k) => !seen.has(k))) return false;
  }
  return true;
}

/** The tools a place grows with, over its floor and its ways: courts, ways three wide, the ground of a great work. */
export function grower(rng: () => number) {
  const int = (n: number) => Math.floor(rng() * n);
  const floor = new Set<string>(), paths = new Set<string>();
  const add = (cells: Cell[], to = floor) => cells.forEach((c) => to.add(key(c)));
  const stamp = (x: number, y: number, n: number) => add(rect(Math.round(x - n / 2), Math.round(y - n / 2), n, n));
  /** A court: blocks thrown about a place, so its edge is ragged. */
  const court = (x: number, y: number, r: number) => {
    stamp(x, y, 3);
    for (let i = 0; i < r * r * 0.55 + 4; i++) {
      const a = rng() * 6.283, d = Math.sqrt(rng()) * r;
      stamp(x + Math.cos(a) * d, y + Math.sin(a) * d, rng() < 0.6 ? 3 : 2);
    }
  };
  /** A way three wide from one place to another, its middle kept as path. */
  const way = ([x0, y0]: Cell, [x1, y1]: Cell) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      stamp(x, y, i % 7 === 3 ? 4 : 3);
      add(rect(Math.round(x - 1), Math.round(y - 1), 2, 2), paths);
    }
  };

  // the great works first: each claims its ground, with a walk of three about it
  const works: { l: Landmark; x: number; y: number }[] = [];
  const clear = (x: number, y: number, w: number, h: number) => works.every((o) => x + w + 3 <= o.x || o.x + o.l.w + 3 <= x || y + h + 3 <= o.y || o.y + o.l.h + 3 <= y);
  const claim = (l: Landmark, x: number, y: number) => {
    works.push({ l, x, y });
    add(rect(x - 2, y - 2, l.w + 4, l.h + 4));
    // bays and juts about it
    for (let i = 0; i < l.w + l.h; i++) {
      const u = rng() * 2 - 1, side = int(4);
      const px = side < 2 ? x + l.w / 2 + u * (l.w / 2 + 2) : side === 2 ? x - 2 : x + l.w + 2;
      const py = side >= 2 ? y + l.h / 2 + u * (l.h / 2 + 2) : side ? y - 2 : y + l.h + 2;
      stamp(px, py, rng() < 0.6 ? 3 : 2);
    }
  };
  return { floor, paths, add, stamp, court, way, works, clear, claim };
}

/** What sets things on a floor: `put` one, and find `room` for one, off the ways and off what is `taken`. */
export function furnisher(rng: () => number, floor: Set<string>, paths: Set<string>, round: Set<string>, things: DungeonThing[], taken: Set<string>) {
  const int = (n: number) => Math.floor(rng() * n), add = (cells: Cell[], to: Set<string>) => cells.forEach((c) => to.add(key(c)));
  /** `loose`: keep only the solid tiles and their walk, not the whole box. */
  const put = (kind: string, x: number, y: number, w: number, h: number, turn: 0 | 3, solid: Cell[], landmark: boolean, loose = false) => {
    things.push({ kind, x, y, w, h, turn, solid: solid.map(([a, b]): Cell => [x + a, y + b]), landmark });
    if (loose) for (const [a, b] of solid) add(rect(x + a - 1, y + b - 1, 3, 3), taken);
    else add(rect(x - 1, y - 1, w + 2, h + 2), taken);
  };
  /** A free place for a square: a walk all about it, off the ways; the farthest from what stands, of a few tries. */
  let floors: Cell[] | undefined;
  const room = (w: number, d = w, shape = rect(0, 0, w, d)): Cell | null => {
    floors ??= [...floor].map(cell);
    let best: Cell | null = null, far = -1, found = 0;
    for (let t = 0; floors.length && t < 1500 && found < 14; t++) {
      const [x, y] = floors[int(floors.length)];
      if (!shape.every(([a, b]) => rect(x + a - 1, y + b - 1, 3, 3).every((c) => floor.has(key(c)))) || shape.some(([a, b]) => taken.has(key([x + a, y + b])) || paths.has(key([x + a, y + b])) || round.has(key([x + a, y + b])))) continue;
      found++;
      const gap = Math.min(...things.map((o) => Math.hypot(o.x + o.w / 2 - x - w / 2, o.y + o.h / 2 - y - d / 2) - (o.w + o.h) / 4));
      if (gap > far) best = [x, y], far = gap;
    }
    return best;
  };
  return { put, room };
}

/**
 * Raises the tall ruins of a dungeon: its wings and, in their angles, its two annexes, a walk all about them, off the
 * way round and if it can off the other ways; the farthest from what stands, the great T or L first.
 */
export function raiseTall(rng: () => number, def: DungeonDef, floor: Set<string>, paths: Set<string>, round: Set<string>, things: DungeonThing[], taken: Set<string>) {
  const tall = def.tall;
  if (!tall) return;
  const int = (n: number) => Math.floor(rng() * n);
  const { put } = furnisher(rng, floor, paths, round, things, taken);
  const floors = [...floor].map(cell);
  const walked = floors.filter(([x, y]) => rect(x - 1, y - 1, 3, 3).every((c) => floor.has(key(c)))).map(key);
  for (let i = 0, next = int(2); i < tall.n; i++) {
    const clear = walked.filter((k) => !taken.has(k) && !round.has(k));
    // over a lesser way only when there is no room beside them
    const frees = [new Set(clear.filter((k) => !paths.has(k))), new Set(clear)];
    const find = () => {
      for (const free of frees) {
        for (let pick = i % 3; pick < TALL_SHAPES.length; pick++) {
          const { wings, corners } = TALL_SHAPES[pick];
          // the turns with the annexes to the eye first (-x, -y), so that the wings do not hide them
          const mean = (l: Cell[]) => l.reduce((n, [x, y]) => n + x + y, 0) / l.length;
          const turns = [0, 1, 2, 3].map((t) => turnCells([...wings, ...corners], t))
            .map((all) => ({ all, front: mean(all.slice(wings.length)) - mean(all.slice(0, wings.length)) + rng() * 0.6 })).sort((a, b) => a.front - b.front);
          for (const { all } of turns) {
            const tiles = cellTiles(all);
            const at = floors.filter(([x, y]) => tiles.every(([a, b]) => free.has(`${x + a},${y + b}`)));
            if (at.length) return { all, tiles, at, wings: wings.length };
          }
        }
      }
    };
    const found = find();
    if (!found) return;
    const { all, tiles, at, wings } = found;
    const w = Math.max(...tiles.map((c) => c[0])) + 1, d = Math.max(...tiles.map((c) => c[1])) + 1;
    let p = at[0], far = -Infinity;
    for (let t = 0; t < 14; t++) {
      const [x, y] = at[int(at.length)];
      const gap = Math.min(...things.map((o) => Math.hypot(o.x + o.w / 2 - x - w / 2, o.y + o.h / 2 - y - d / 2) - (o.w + o.h) / 4));
      if (gap > far) p = [x, y], far = gap;
    }
    put(tall.kind, p[0], p[1], w, d, 0, tiles, false, true);
    const annexes = all.slice(wings).map(([a, b]) => ({ x: p[0] + a * CELL, y: p[1] + b * CELL, joined: [false, false, false, false], addon: tall.annexes[next++ % 2] }));
    things[things.length - 1].parts = [...partsOf(all.slice(0, wings), p[0], p[1]), ...annexes];
  }
}

/** Whether the floor still holds together about these tiles once they stop a walker (looked at close by them). */
function passes(cells: Cell[], walk: Set<string>): boolean {
  const gone = new Set(cells.map(key)), xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
  const x0 = Math.min(...xs) - 5, x1 = Math.max(...xs) + 5, y0 = Math.min(...ys) - 5, y1 = Math.max(...ys) + 5;
  const open = (k: string) => walk.has(k) && !gone.has(k);
  const beside = [...new Set(cells.flatMap(([x, y]) => SIDES.map(([dx, dy]) => key([x + dx, y + dy]))).filter(open))];
  if (!beside.length) return false;
  const seen = new Set([beside[0]]), queue = [cell(beside[0])];
  for (const [x, y] of queue) {
    for (const [dx, dy] of SIDES) {
      const n: Cell = [x + dx, y + dy], k = key(n);
      if (n[0] >= x0 && n[0] <= x1 && n[1] >= y0 && n[1] <= y1 && !seen.has(k) && open(k)) seen.add(k), queue.push(n);
    }
  }
  return beside.every((k) => seen.has(k));
}

/**
 * The forecourts: against each free side of each cell of the composed buildings, a band one or two tiles wide, off the
 * ways. Most are plaza; some are decor, never before a door nor where it would cut the floor, two tiles long at least.
 * `floor`: what may be walked but for the things; `ways`: the paths and the way round; `shut`: the gates and about.
 */
export function forecourts(rng: () => number, things: DungeonThing[], floor: Set<string>, ways: Set<string>, shut: Set<string>): { courts: Cell[]; decor: Decor[] } {
  const solid = new Set(things.flatMap((t) => t.solid).map(key)), walk = new Set([...floor].filter((k) => !solid.has(k)));
  const free = new Set([...walk].filter((k) => !ways.has(k) && !shut.has(k))), courts: Cell[] = [], decor: Decor[] = [];
  /** What a walker must still come to: each thing by a tile beside it. */
  const reach = things.map((t) => t.solid.flatMap(([x, y]) => SIDES.map(([dx, dy]) => key([x + dx, y + dy]))).filter((k) => walk.has(k)));
  const sides: Cell[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  /** A band before a front, `dx, dy` out of it; `door`: never decor there. */
  const front = (edge: Cell[], [dx, dy]: Cell, door: boolean, share = 0.3) => {
    const deep = rng() < 0.55 ? 2 : 1, band: Cell[] = [];
    for (const [x, y] of edge) {
      for (let d = 1; d <= deep; d++) {
        const c: Cell = [x + dx * d, y + dy * d];
        if (!free.has(key(c))) break;
        band.push(c);
      }
    }
    if (!band.length) return;
    band.forEach((c) => free.delete(key(c)));
    const along = new Set(band.map((c) => c[dx ? 1 : 0])).size;
    const gone = new Set(band.map(key));
    if (!door && along >= 2 && rng() < share && passes(band, walk) && reach.every((r) => !r.length || r.some((k) => walk.has(k) && !gone.has(k)))) {
      gone.forEach((k) => walk.delete(k));
      decor.push({ kind: rng() < 0.5 ? 0 : 1, cells: band });
    } else courts.push(...band);
  };
  for (const t of things) {
    if (t.line || t.tiles) {
      // a grown building: its sides in stretches of three tiles; its doors are at the ends of the line
      const own = new Set(t.solid.map(key)), line = new Set((t.line ?? []).map(key));
      const doors = new Set((t.line ?? []).flatMap(([x, y]) => {
        const out = sides.filter(([dx, dy]) => line.has(key([x - dx, y - dy])));
        return out.length === 1 && sides.filter(([dx, dy]) => line.has(key([x + dx, y + dy]))).length === 1 ? [key([x + out[0][0], y + out[0][1]])] : [];
      }));
      for (const [dx, dy] of sides) {
        const edge = t.solid.filter(([x, y]) => !own.has(key([x + dx, y + dy]))).sort((a, b) => dx ? a[0] - b[0] || a[1] - b[1] : a[1] - b[1] || a[0] - b[0]);
        for (let i = 0; i < edge.length; i += CELL) {
          const part = edge.slice(i, i + CELL);
          front(part, [dx, dy], part.some((c) => doors.has(key(c))), 0.15);
        }
      }
      continue;
    }
    if (!t.parts) continue;
    const built = new Set(t.parts.map((p) => key([p.x, p.y])));
    for (const p of t.parts) {
      const door = p.addon ? -1 : !p.joined[3] ? 3 : !p.joined[2] ? 2 : -1;
      sides.forEach(([dx, dy], s) => {
        if (built.has(key([p.x + dx * CELL, p.y + dy * CELL]))) return;
        front(Array.from({ length: CELL }, (_, i): Cell => dx ? [p.x + (dx > 0 ? CELL - 1 : 0), p.y + i] : [p.x + i, p.y + (dy > 0 ? CELL - 1 : 0)]), [dx, dy], s === door);
      });
    }
  }
  return { courts, decor };
}

function throwLayout(id: DungeonId, seed: number, salt: string): DungeonLayout {
  const def = DUNGEONS[id];
  const rng = subRng(seed, salt), int = (n: number) => Math.floor(rng() * n), wide = (a: number) => (rng() - 0.5) * 2 * a;
  const { floor, paths, add, stamp, court, way, works, clear, claim } = grower(rng);

  // a town grows of itself, centre after centre: its ground is what was laid for it
  const town = def.town ? growTown(Math.floor(subRng(seed, `town ${salt}`)() * 0x7fffffff), rng, { floor, paths, court, way }) : null;
  if (!def.town) claim(def.middle, -Math.floor(def.middle.w / 2), -Math.floor(def.middle.h / 2)), court(0, 0, 10);

  // the arms of the star: the first two bear the gates, south and west
  const count = def.town ? 0 : 6 + int(2), step = 6.283 / count;
  const angles = Array.from({ length: count }, (_, i) => -Math.PI / 2 + i * step + wide(step * 0.22));
  const south = 0, west = angles.reduce((best, a, i) => Math.abs(Math.cos(a) + 1) + Math.abs(Math.sin(a)) * 0.3 < Math.abs(Math.cos(angles[best]) + 1) + Math.abs(Math.sin(angles[best])) * 0.3 ? i : best, 1);
  // the great works to the far arms, where they hide the least
  const others = angles.map((_, i) => i).filter((i) => i !== south && i !== west).sort((a, b) => Math.cos(angles[b] - 0.785) - Math.cos(angles[a] - 0.785));
  const ends: Cell[] = [], forkable: { mid: Cell; angle: number }[] = [];
  const arm = (i: number, l?: Landmark) => {
    const a = angles[i], c = Math.cos(a), s = Math.sin(a);
    let d = (i === south || i === west ? 21 : 18) + int(11) + def.reach + (l ? Math.max(l.w, l.h) / 2 : 0);
    const corner = (): Cell => l ? [Math.round(c * d - l.w / 2), Math.round(s * d - l.h / 2)] : [Math.round(c * d), Math.round(s * d)];
    if (l) while (!clear(...corner(), l.w, l.h)) d++;
    const end: Cell = [Math.round(c * d), Math.round(s * d)], bend = wide(5);
    const mid: Cell = [Math.round(c * d * 0.55 - s * bend), Math.round(s * d * 0.55 + c * bend)];
    way([0, 0], mid);
    way(mid, end);
    if (l) claim(l, ...corner());
    else court(end[0], end[1], 5 + int(2) + def.grow);
    court(mid[0], mid[1], 4 + int(3) + def.grow);
    ends[i] = end;
    forkable.push({ mid, angle: a });
  };
  if (!def.town) {
    others.forEach((i, n) => arm(i, def.ends[n]));
    arm(south);
    arm(west);
  }
  // forks off some arms, each to a court of its own
  for (let n = def.town ? 0 : 3, i = int(forkable.length); n > 0; n--, i = (i + 2) % forkable.length) {
    const f = forkable[i], a = f.angle + (rng() < 0.5 ? -1 : 1) * (0.9 + rng() * 0.5), d = 11 + int(7) + def.reach / 2;
    const end: Cell = [Math.round(f.mid[0] + Math.cos(a) * d), Math.round(f.mid[1] + Math.sin(a) * d)];
    way(f.mid, end);
    court(end[0], end[1], 4 + int(2) + def.grow);
  }

  // the hollows between the arms are filled, in blocks of three: a fuller outline that keeps its inner corners
  const filled = new Set<string>();
  if (!def.town) {
    const at = (v: number) => Math.floor(v / CELL), full = new Set([...floor].map((k) => key(cell(k).map(at) as unknown as Cell)));
    const r = 4, disc = rect(-r, -r, 2 * r + 1, 2 * r + 1).filter(([x, y]) => x * x + y * y <= r * r + 1);
    const wide = new Set([...full].flatMap((k) => disc.map(([x, y]) => key([cell(k)[0] + x, cell(k)[1] + y]))));
    // from age 4 only the hollows open to the outside: what the arms shut in stays, a great raised mass
    const xy = [...floor].map(cell), lo = [Math.min(...xy.map((c) => c[0])) - 2, Math.min(...xy.map((c) => c[1])) - 2], hi = [Math.max(...xy.map((c) => c[0])) + 2, Math.max(...xy.map((c) => c[1])) + 2];
    const beyond = new Set([key([lo[0], lo[1]])]), from: Cell[] = [[lo[0], lo[1]]];
    for (const [x, y] of from) {
      for (const [dx, dy] of SIDES) {
        const n: Cell = [x + dx, y + dy];
        if (n[0] < lo[0] || n[0] > hi[0] || n[1] < lo[1] || n[1] > hi[1] || floor.has(key(n)) || beyond.has(key(n))) continue;
        beyond.add(key(n)), from.push(n);
      }
    }
    const out = ([x, y]: Cell) => x < lo[0] || x > hi[0] || y < lo[1] || y > hi[1] || beyond.has(key([x, y]));
    for (const k of wide) {
      const [x, y] = cell(k);
      if (full.has(k) || !disc.every(([a, b]) => wide.has(key([x + a, y + b])))) continue;
      const tiles = rect(x * CELL, y * CELL, CELL, CELL).filter((c) => def.age < 4 || out(c));
      add(tiles);
      add(tiles, filled);
    }
  }

  // more ways two wide: a loop about the middle and another farther out, and links from arm to arm
  const web = (x: number, y: number) => add(rect(Math.round(x - 1), Math.round(y - 1), 2, 2).filter((c) => floor.has(key(c))), paths);
  for (const r of def.town ? [] : [13, 24 + def.reach / 2]) for (let a = 0; a < 6.283; a += 0.6 / r) web(Math.cos(a) * r, Math.sin(a) * r);
  const mids = [...forkable].sort((a, b) => a.angle - b.angle).map((f) => f.mid);
  if (!def.town) mids.forEach(([x0, y0], i) => {
    const [x1, y1] = mids[(i + 1) % mids.length], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let t = 0; t <= n; t++) web(x0 + (x1 - x0) * t / n, y0 + (y1 - y0) * t / n);
  });

  // a porch at each gate, past all else on its side: a straight piece of wall
  const porch = (side: "south" | "west", [ex, ey]: Cell) => {
    const flip = (c: Cell): Cell => side === "south" ? c : [c[1], c[0]];
    const [a, b] = flip([ex, ey]);
    const low = Math.min(...[...floor].map((k) => flip(cell(k))).filter(([x]) => x >= a - 3 && x <= a + 4).map(([, y]) => y));
    add(rect(a - 2, low - 3, 6, 4).map(flip));
    add(rect(a, low - 4, 2, Math.max(1, b - low + 4)).map(flip), paths);
    return { side, cells: [flip([a, low - 4]), flip([a + 1, low - 4])] };
  };
  // the closing of a town: all that was grown, its hollows and corners rounded, and the room of the walk about it
  if (def.town) {
    const disc = (r: number) => rect(-r, -r, 2 * r + 1, 2 * r + 1).filter(([x, y]) => x * x + y * y <= r * r + 1);
    const grown = new Set(floor), wide = new Set<string>(), far = disc(9), near = disc(5);
    for (const k of grown) {
      const [x, y] = cell(k);
      for (const [a, b] of far) wide.add(key([x + a, y + b]));
    }
    for (const k of wide) {
      const [x, y] = cell(k);
      if (near.every(([a, b]) => wide.has(key([x + a, y + b])))) floor.add(k);
    }
  }
  // the gates: at the ends of two arms, or by the centre the farthest south and the farthest west
  const least = (i: 0 | 1) => [...town?.hearts ?? [[0, 0] as Cell]].sort((a, b) => a[i] - b[i])[0];
  const gates = [porch("south", def.town ? least(1) : ends[south]), porch("west", def.town ? least(0) : ends[west])];

  // the wider courts may throw a block off on its own: it goes
  {
    const joined = new Set([key([0, 0])]), from: Cell[] = [[0, 0]];
    for (const [x, y] of from) {
      for (const [dx, dy] of SIDES) {
        const k = key([x + dx, y + dy]);
        if (floor.has(k) && !joined.has(k)) joined.add(k), from.push([x + dx, y + dy]);
      }
    }
    for (const k of floor) if (!joined.has(k)) floor.delete(k);
  }
  // no slit and no nook: what is not floor holds a square of three, else it is floor
  const span = () => {
    const all = [...floor].map(cell), xs = all.map((c) => c[0]), ys = all.map((c) => c[1]);
    return [Math.min(...xs) - 4, Math.max(...xs) + 4, Math.min(...ys) - 4, Math.max(...ys) + 4];
  };
  const [X0, X1, Y0, Y1] = span(), covered = new Set<string>();
  for (let x = X0; x <= X1 - 2; x++) for (let y = Y0; y <= Y1 - 2; y++) {
    const sq = rect(x, y, 3, 3);
    if (sq.every((c) => !floor.has(key(c)))) add(sq, covered);
  }
  for (const c of rect(X0, Y0, X1 - X0 + 1, Y1 - Y0 + 1)) if (!covered.has(key(c))) floor.add(key(c));
  // the corners of the box were never floor: what they reach is the outside, the rest are holes
  const outside = new Set<string>([key([X0, Y0])]), queue: Cell[] = [[X0, Y0]];
  for (const [x, y] of queue) {
    for (const [dx, dy] of SIDES) {
      const n: Cell = [x + dx, y + dy];
      if (n[0] < X0 || n[0] > X1 || n[1] < Y0 || n[1] > Y1 || floor.has(key(n)) || outside.has(key(n))) continue;
      outside.add(key(n)), queue.push(n);
    }
  }
  // nothing but floor within two of the outside: there goes the way round
  const nearOut = ([x, y]: Cell) => rect(x - 2, y - 2, 5, 5).some((n) => outside.has(key(n)));
  for (const c of rect(X0, Y0, X1 - X0 + 1, Y1 - Y0 + 1)) if (!outside.has(key(c)) && nearOut(c)) floor.add(key(c));
  const round = new Set([...floor].filter((k) => nearOut(cell(k))));
  const holes: Cell[][] = [], holed = new Set<string>();
  for (const c of rect(X0, Y0, X1 - X0 + 1, Y1 - Y0 + 1)) {
    if (floor.has(key(c)) || outside.has(key(c)) || holed.has(key(c))) continue;
    const hole = [c];
    holed.add(key(c));
    for (const [x, y] of hole) {
      for (const [dx, dy] of SIDES) {
        const n: Cell = [x + dx, y + dy];
        if (!floor.has(key(n)) && !holed.has(key(n))) holed.add(key(n)), hole.push(n);
      }
    }
    // a raised mass of middle size stays; the small and the great are floor, to be paved
    if (def.town || hole.length < 9 || (def.age < 4 && hole.length > 30)) {
      add(hole);
      if (hole.length > 30) add(hole, filled);
    } else holes.push(hole);
  }
  const wall = [...outside].map(cell).filter(([x, y]) => rect(x - 1, y - 1, 3, 3).some((n) => floor.has(key(n))));

  const things: DungeonThing[] = [], taken = new Set<string>();
  const { put, room } = furnisher(rng, floor, paths, round, things, taken);
  /** Sets a grown building among the things. */
  const raise = (kind: string, house: NonNullable<ReturnType<typeof growHouse>>, landmark: boolean) => {
    const xs = house.tiles.map((c) => c[0]), ys = house.tiles.map((c) => c[1]), x = Math.min(...xs), y = Math.min(...ys);
    put(kind, x, y, Math.max(...xs) - x + 1, Math.max(...ys) - y + 1, 0, house.tiles.map(([a, b]): Cell => [a - x, b - y]), landmark, true);
    Object.assign(things[things.length - 1], { line: house.line, head: house.head });
  };
  const own = subRng(seed, `grow ${salt}`);
  for (const { l, x, y } of works) {
    if (l.grown) {
      // the two great buildings, each in the box it claimed: the largest of a few throws
      const inside = (tiles: Cell[]) => tiles.every(([a, b]) => a >= x && b >= y && a < x + l.w && b < y + l.h);
      const throws = Array.from({ length: 40 }, () => growHouse(own, l.kind === "barracks" ? "X" : "U", [x + (l.w >> 1) + Math.floor(own() * 5) - 2, y + (l.h >> 1) + Math.floor(own() * 5) - 2], inside));
      raise(l.kind, throws.flatMap((h) => h ?? []).sort((a, b) => b.tiles.length - a.tiles.length)[0], true);
      continue;
    }
    put(l.kind, x, y, l.w, l.h, 0, l.blocks ? cellTiles(l.blocks) : l.solid ?? rect(0, 0, l.w, l.h), true);
    if (l.blocks) things[things.length - 1].parts = partsOf(l.blocks, x, y, l.addon);
  }
  for (const hole of holes) {
    const xs = hole.map((c) => c[0]), ys = hole.map((c) => c[1]), x = Math.min(...xs), y = Math.min(...ys);
    put("mass", x, y, Math.max(...xs) - x + 1, Math.max(...ys) - y + 1, 0, hole.map(([a, b]): Cell => [a - x, b - y]), false, true);
  }
  for (const g of gates) for (const [x, y] of g.cells) add(rect(x - 3, y - 3, 7, 7), taken);

  const places = new Set<string>();
  if (def.town) {
    for (const h of town?.houses ?? []) {
      const xs = h.tiles.map((c) => c.x), ys = h.tiles.map((c) => c.y), x = Math.min(...xs), y = Math.min(...ys);
      put(h.kind, x, y, Math.max(...xs) - x + 1, Math.max(...ys) - y + 1, 0, h.tiles.map((c): Cell => [c.x - x, c.y - y]), false, true);
      things[things.length - 1].tiles = h.tiles;
    }
    for (const s of town?.stamps ?? []) {
      const tiles = rect(s.x, s.y, s.w, s.d);
      if (s.kind === "dneedle") put(def.middle.kind, s.x, s.y, s.w, s.d, 0, rect(0, 0, s.w, s.d), true);
      else if (s.kind === "drelic") put("relic", s.x, s.y, s.w, s.d, 0, rect(0, 0, s.w, s.d), false);
      else add(tiles, places), add(tiles, taken);
    }
    // the ways to the doors, made two wide
    const stops = new Set(things.flatMap((t) => t.solid).map(key)), open = (c: Cell) => floor.has(key(c)) && !stops.has(key(c));
    for (const [x, y] of town?.ways ?? []) {
      if (!open([x, y])) continue;
      const squares = [[0, 0], [-1, 0], [0, -1], [-1, -1]].map(([a, b]) => rect(x + a, y + b, 2, 2)).filter((sq) => sq.every(open));
      add(squares.find((sq) => sq.every((c) => paths.has(key(c)))) ?? squares[0] ?? [[x, y]], paths);
    }
    add(things.flatMap((t) => t.solid), taken);
  }

  // the tall ruins first, on a throw of their own
  raiseTall(subRng(seed, `tall ${salt}`), def, floor, paths, round, things, taken);
  const ruins = def.ruins, grows = def.ends.some((l) => l.grown);
  if (grows) {
    // grown as the houses of a quarter, one after the other, off the ways; each the farthest from what stands of a few
    const floors = [...floor].map(cell);
    const fits = (tiles: Cell[]) => tiles.every(([a, b]) => !taken.has(key([a, b])) && !paths.has(key([a, b])) && !round.has(key([a, b])) && rect(a - 1, b - 1, 3, 3).every((c) => floor.has(key(c))));
    const gap = (h: { tiles: Cell[] }) => {
      const [x, y] = h.tiles.reduce((s, c) => [s[0] + c[0] / h.tiles.length, s[1] + c[1] / h.tiles.length], [0, 0]);
      return Math.min(...things.map((o) => Math.hypot(o.x + o.w / 2 - x, o.y + o.h / 2 - y) - (o.w + o.h) / 4));
    };
    const first = Math.floor(own() * CAMP_PLANS.length);
    for (let i = 0; i < ruins.n; i++) {
      // a plainer plan when the large one finds no room
      for (const plan of [CAMP_PLANS[(first + i) % CAMP_PLANS.length], "L", "I"] as CampPlan[]) {
        const found: NonNullable<ReturnType<typeof growHouse>>[] = [];
        for (let t = 0; t < 1500 && found.length < 8; t++) {
          const h = growHouse(own, plan, floors[Math.floor(own() * floors.length)], fits);
          // the whole plan only
          if (h && h.line.length >= { I: 7, L: 11, T: 11, X: 17, U: 15 }[plan]) found.push(h);
        }
        if (!found.length) continue;
        raise(ruins.types[i % ruins.types.length], found.sort((a, b) => gap(b) - gap(a))[0], false);
        break;
      }
    }
    // the blocks that stand alone
    for (let i = 0; i < ruins.addons.length * 2; i++) {
      const p = room(CELL);
      if (p) put(ruins.addons[i % ruins.addons.length], p[0], p[1], CELL, CELL, 0, rect(0, 0, CELL, CELL), false);
    }
  }
  for (let i = 0; i < (grows ? 0 : ruins.n); i++) {
    // a smaller shape when the large one finds no room
    for (const pick of [int(SHAPES.length - 3), SHAPES.length - 3, SHAPES.length - 2, SHAPES.length - 1]) {
      const kind = ruins.types[i % ruins.types.length], turned = turnCells(SHAPES[pick], int(4));
      const shape = CUT_KINDS.has(kind) ? uncross(turned) : turned, tiles = cellTiles(shape);
      const w = Math.max(...tiles.map((c) => c[0])) + 1, d = Math.max(...tiles.map((c) => c[1])) + 1;
      const p = room(w, d, tiles);
      if (!p) continue;
      put(kind, p[0], p[1], w, d, 0, tiles, false, true);
      things[things.length - 1].parts = partsOf(shape, p[0], p[1], i % 3 === 2 || CUT_KINDS.has(kind) ? undefined : ruins.addons[i % ruins.addons.length]);
      break;
    }
  }
  // full masses of rock along the ways
  for (let i = 0; i < def.masses; i++) {
    const w = i < 5 ? 4 : 3, p = room(w);
    if (p) put("mass", p[0], p[1], w, w, 0, rect(0, 0, w, w), false);
  }


  const shut = new Set(gates.flatMap((g) => g.cells.flatMap(([x, y]) => rect(x - 2, y - 2, 5, 5))).map(key));
  const front = forecourts(subRng(seed, `courts ${salt}`), things, floor, new Set([...paths, ...round]), shut);

  // flat plazas: every free block of three
  const yard = new Set<string>(), busy = new Set([...things.flatMap((t) => t.solid), ...front.decor.flatMap((d) => d.cells)].map(key));
  for (let x = X0 - CELL; x <= X1 + CELL; x += CELL) {
    for (let y = Y0 - CELL; y <= Y1 + CELL; y += CELL) {
      const tiles = rect(x, y, CELL, CELL);
      if (tiles.some((c) => !floor.has(key(c)) || busy.has(key(c)) || round.has(key(c)))) continue;
      // in a town only the places are paved, and the great court of the middle
      if (def.town && !tiles.some((c) => places.has(key(c))) && Math.hypot(x, y) > 16) continue;
      add(tiles, yard);
    }
  }
  for (const c of front.courts) yard.delete(key(c));

  // shift to 0, then the levels
  const all: Cell[] = [...floor].map(cell).concat(wall, holes.flat());
  const ox = Math.min(...all.map((c) => c[0])), oy = Math.min(...all.map((c) => c[1]));
  const move = ([x, y]: Cell): Cell => [x - ox, y - oy];
  const ground = all.map(move), w = Math.max(...ground.map((c) => c[0])) + 1, h = Math.max(...ground.map((c) => c[1])) + 1;
  for (const t of things) {
    t.x -= ox, t.y -= oy, t.solid = t.solid.map(move);
    for (const p of t.parts ?? []) p.x -= ox, p.y -= oy;
    for (const c of t.tiles ?? []) c.x -= ox, c.y -= oy;
    if (t.line) t.line = t.line.map(move), t.head = t.head!.map(move);
  }
  const entries = gates.map((g) => ({ side: g.side, cells: g.cells.map(move) }));
  const entrances = entries.flatMap((g) => g.cells);
  const walls = wall.map(move).filter((c) => !entrances.some((e) => key(e) === key(c)));
  const courts = front.courts.map(move), decor = front.decor.map((d) => ({ kind: d.kind, cells: d.cells.map(move) }));
  const stops = new Set(things.flatMap((t) => t.solid).map(key));
  const yards = [...yard].map(cell).map(move), around = [...round].map(cell).map(move);
  const level = levels(ground, things, entries, yards, w, h, rng);
  return { id, w, h, ground, wall: walls, entrances, gates: entries, paths: [...paths].map(cell).filter((c) => floor.has(key(c))).map(move).filter((c) => !stops.has(key(c))), yards, ring: around, things, courts, decor, level };
}

/** Terraces rising to the back; a thing and a gate stand flat; one step at most between neighbours. */
function levels(ground: Cell[], things: DungeonThing[], gates: DungeonLayout["gates"], yards: Cell[], w: number, h: number, rng: () => number): number[] {
  const a = rng() * 6.283, b = rng() * 6.283, group = new Map<string, string>(ground.map((c) => [key(c), key(c)]));
  const flat = (cells: Cell[], name: string) => cells.forEach((c) => group.has(key(c)) && group.set(key(c), name));
  things.forEach((t, i) => flat(t.kind === "mass" ? [] : t.tiles ? t.solid : rect(t.x, t.y, t.w, t.h), `t${i}`));
  gates.forEach((g, i) => flat(g.cells.flatMap(([x, y]) => rect(x - 2, y - 1, 5, 3)), `g${i}`));
  // a plaza is all on one level
  const left = new Set(yards.map(key));
  for (let n = 0; left.size; n++) {
    const part = [cell(left.values().next().value!)];
    left.delete(key(part[0]));
    for (const [x, y] of part) for (const [dx, dy] of SIDES) if (left.delete(key([x + dx, y + dy]))) part.push([x + dx, y + dy]);
    flat(part, `y${n}`);
  }
  const value = new Map<string, number>();
  for (const [x, y] of ground) {
    const v = Math.max(0, Math.round(1.8 + (x + y - (w + h) / 2) * 0.045 + 1.2 * Math.sin(x * 0.1 + a) + 1.1 * Math.sin(y * 0.09 + b)));
    const g = group.get(key([x, y]))!;
    value.set(g, Math.min(v, value.get(g) ?? v));
  }
  for (let again = true; again;) {
    again = false;
    for (const [x, y] of ground) {
      const g = group.get(key([x, y]))!;
      for (const [dx, dy] of SIDES) {
        const n = group.get(key([x + dx, y + dy]));
        if (n !== undefined && value.get(g)! > value.get(n)! + 1) value.set(g, value.get(n)! + 1), again = true;
      }
    }
  }
  const out = new Array<number>(w * h).fill(0), low = Math.min(...value.values());
  for (const c of ground) out[c[1] * w + c[0]] = value.get(group.get(key(c))!)! - low;
  return out;
}
