/**
 * The dungeons built up by the engine of the quarters (research.ts), as the knowledge quarter: a family of
 * its own for each, whose buildings are its three cut ones (voxelBuilding/kits/dungeonsCut.ts) with their wing ends and
 * angle annexes, and whose other kinds are places and pieces that stand alone. The engine is asked as the game asks it:
 * once for the start, once for the units, the ways of the dungeon given as ways already laid. Only the ground is the
 * dungeon's (dungeonGraph.ts). Pure.
 */
import type { GrowAnswer, GrowAsk, GrowCell } from "../../../../game/growTypes.ts";
import type { Body } from "../research/bodies.ts";
import { researchGrow } from "../research.ts";
import { type Family, familyWith, type SiteKind } from "../families/researchKinds.ts";
import { cap } from "../research/researchTiles.ts";

type Spot = [number, number];

export type TownId = "barrows" | "camp" | "necropolis" | "cathedral" | "foundry" | "junction" | "launchsite";
interface Place {
  /** The cut buildings: their rows, what ends a wing, takes a bend, takes a T (as CUT_RUINS). */
  halls: Record<string, readonly [row: string, head: string, bend: string, fork: string]>;
  /** The great work of the middle: its kind for the engine, and the thing that stands there; 10 by 10 if not said. */
  work: { stamp: string; thing: string; size?: Spot };
  /** Other great works, each about a centre of its own, at the back first. */
  greats?: { stamp: string; thing: string; size: Spot }[];
  /** What stands alone, taken in turn about the centres. */
  pieces: { stamp: string; thing: string }[];
}
const PLACES: Record<TownId, Place> = {
  barrows: {
    halls: { mounds: ["dbhowe", "dbbarrow", "dbcairn", "dbdolmen"], elders: ["dblodge", "dbbonehut", "dbtotem", "dbsmoke"], stones: ["dbhenge", "dbmenhirs", "dbcharnel", "dbskygate"] },
    work: { stamp: "dcircle", thing: "circle" },
    greats: [{ stamp: "dcave", thing: "cave", size: [10, 6] }],
    pieces: [{ stamp: "dgreattotem", thing: "greatTotem" }],
  },
  camp: {
    halls: { barracks: ["dbarracks", "dpens", "dfort", "dbigtower"], depot: ["ddepot", "dstock", "drotunda", "dbeacon"], bivouac: ["dbivouac", "dwartent", "dyurt", "dlookout"] },
    work: { stamp: "dpit", thing: "pit" },
    greats: [{ stamp: "dbeast", thing: "beast", size: [14, 6] }],
    pieces: [{ stamp: "dcart", thing: "cart" }, { stamp: "dbones", thing: "bones" }],
  },
  necropolis: {
    halls: { colonnade: ["dnperi", "dnmauso", "dnpylon", "dngate"], kingtombs: ["dntomb", "dnking", "dnpyramid", "dncolossus"], tablets: ["dnarch", "dnstele", "dndome", "dnstars"] },
    work: { stamp: "dtombcourt", thing: "court", size: [8, 8] },
    greats: [{ stamp: "dsunken", thing: "temple", size: [14, 12] }, { stamp: "dsteps", thing: "pyramid", size: [11, 11] }, { stamp: "dlegs", thing: "colossus", size: [5, 5] }],
    pieces: [{ stamp: "dshrine", thing: "shrine" }, { stamp: "dcolumns", thing: "columns" }, { stamp: "dopencrypt", thing: "sarcophagi" }],
  },
  cathedral: {
    halls: { nave: ["dnave", "dchapel", "dapse", "dsteeple"], cloister: ["dcloister", "dchapter", "dlavabo", "dlibrary"], crypt: ["dcrypt", "dossuary", "dlantern", "ddeep"] },
    work: { stamp: "dneedle", thing: "needle" },
    pieces: [{ stamp: "drelic", thing: "relic" }],
  },
  foundry: {
    halls: { casthall: ["dfhall", "dfurnace", "dstack", "dcrucible"], firekilns: ["dfkiln", "dboiler", "dbottle", "dhoist"], beamshed: ["dfshed", "dhammer", "dderrick", "dwheel"] },
    work: { stamp: "dgiant", thing: "automaton" },
    pieces: [{ stamp: "dgears", thing: "gears" }, { stamp: "dlimb", thing: "limb" }],
  },
  junction: {
    halls: { turbinehall: ["djturb", "djcoil", "djcooler", "djpylon"], alloyvault: ["djvault", "djhorn", "djtank", "djsignal"], officeblock: ["djoffice", "djcore", "djshaft", "djatrium"] },
    work: { stamp: "dreactor", thing: "reactor" },
    pieces: [{ stamp: "drailcar", thing: "railcar" }, { stamp: "dsemaphore", thing: "semaphore" }],
  },
  launchsite: {
    halls: { labs: ["dllab", "dlwreck", "dldome", "dlring"], casemates: ["dlcasemate", "dlmast", "dlradar", "dlsilo"], fieldarray: ["dlfield", "dlcapsule", "dlgantry", "dlneedle"] },
    work: { stamp: "dskyring", thing: "skyring" },
    pieces: [{ stamp: "dshard", thing: "shard" }, { stamp: "drover", thing: "rover" }],
  },
};

const hall = (more: Partial<SiteKind>): SiteKind => ({ age: 4, w: 3, d: 3, tall: 2, how: "hall", gives: "place", ...more });
const whole = (w: number, d: number, tall: number): SiteKind => ({ age: 4, w, d, tall, gives: "study" });

/** The family of a place (the engine is asked at its age 4 for all: only the drawings differ). */
function familyOf({ halls, work, greats = [], pieces }: Place): Family {
  const kinds: Record<string, SiteKind> = {
    [work.stamp]: whole(...work.size ?? [10, 10] as Spot, 6),
    ...Object.fromEntries(greats.map((g) => [g.stamp, whole(...g.size, 6)])),
    dplace: whole(9, 9, 0),
    dcour: whole(7, 6, 0),
    ...Object.fromEntries(pieces.map((p) => [p.stamp, whole(3, 3, 1)])),
  };
  const bodies: Record<string, Body> = {};
  for (const [row, head, bend, fork] of Object.values(halls)) {
    kinds[row] = hall({});
    kinds[head] = hall({ roof: row, head: 3, tall: 3 });
    kinds[bend] = hall({ roof: row, tower: { [row]: { at: 0 } }, only: "Turn", tall: 3 });
    kinds[fork] = hall({ roof: row, tower: { [row]: { at: 0 } }, only: "Fork", tall: 4 });
    bodies[row] = { roof: row, plain: 0, cycle: true };
    bodies[head] = { roof: row, plain: 0, head: 3 };
    bodies[bend] = { roof: row, plain: 0, tower: [row], joint: "Turn" };
    bodies[fork] = { roof: row, plain: 0, tower: [row], joint: "Fork" };
  }
  return { ...familyWith(kinds, { 4: "dparvis" }, { trees: 0, around: true }), bodies };
}
const FAMILIES: Record<TownId, Family> = { barrows: familyOf(PLACES.barrows), camp: familyOf(PLACES.camp), necropolis: familyOf(PLACES.necropolis), cathedral: familyOf(PLACES.cathedral), foundry: familyOf(PLACES.foundry), junction: familyOf(PLACES.junction), launchsite: familyOf(PLACES.launchsite) };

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
/** The directions of the centres, in degrees, one after the other on opposite sides: the first south, the third west. */
const AROUND = [-90, 90, 180, 0, 135, -40];
/** Tiles from the middle the place never passes. */
const REACH = 64;

export interface TownTile {
  x: number;
  y: number;
  name: string;
  turn: number;
}
export interface Town {
  /** The houses: their cut tiles, those that hang together. */
  houses: { kind: string; tiles: TownTile[] }[];
  /** What stands whole: its kind, its tile of lowest x and y, its size; `thing`: what is drawn there (a place: none). */
  stamps: { kind: string; thing?: string; x: number; y: number; w: number; d: number }[];
  /** The ways the engine laid to the doors. */
  ways: Spot[];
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
export function growTown(id: TownId, seed: number, rng: () => number, ground: Ground): Town | null {
  const place = PLACES[id], family = FAMILIES[id], standing = [place.work, ...place.greats ?? [], ...place.pieces];
  const { floor, paths, court, way } = ground, at = (x: number, y: number) => `${x},${y}`;
  const box = Array.from({ length: (2 * REACH + 1) ** 2 }, (_, i) => at(i % (2 * REACH + 1) - REACH, Math.floor(i / (2 * REACH + 1)) - REACH));
  const ask: GrowAsk = { config: "", seed, reach: REACH, blocked: [], units: [] };
  /** The ground of a court is ragged: its slits and holes are filled before anything is set on it. */
  const off = () => {
    fill(floor, box);
    return box.filter((k) => !floor.has(k));
  };
  for (let x = -15; x <= 15; x++) for (let y = -15; y <= 15; y++) if (x * x + y * y <= 230) floor.add(at(x, y));
  court(0, 0, 23);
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
  const greats = [...place.greats ?? []], stands = (stamp: string) => made.grown.some(([, , n]) => made.names[n] === `${cap(stamp)}Lone0`);
  grow(middleOf(place));

  const hearts: Spot[] = [], polar = ([x, y]: Spot, a: number, d: number): Spot => [Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d)];
  const lay = (a: Spot, b: Spot) => {
    const bend = (rng() - 0.5) * 9, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const mid: Spot = [Math.round((a[0] + b[0]) / 2 - (b[1] - a[1]) / d * bend), Math.round((a[1] + b[1]) / 2 + (b[0] - a[0]) / d * bend)];
    way(a, mid), way(mid, b);
  };
  /** One more centre: a way to it, a court, ways and courts about it, then what stands there. */
  const centre = (from: Spot, to: Spot, angle: number, i: number) => {
    lay(from, to);
    court(to[0], to[1], 10 + Math.floor(rng() * 3));
    for (const side of [-1, 1]) {
      if (side > 0 && rng() < 0.4) continue;
      const q = polar(to, angle + side * (0.5 + rng() * 1.1), 11 + Math.floor(rng() * 6));
      lay(to, q);
      court(q[0], q[1], 5 + Math.floor(rng() * 3));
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
  const angles = AROUND.map((a) => (a + (rng() - 0.5) * 24) * Math.PI / 180);
  angles.forEach((a, i) => centre(polar([0, 0], a, 13), polar([0, 0], a, 27 + Math.floor(rng() * 11)), a, i));
  // one more, farther out past one of those that are no gate's
  const past = [1, 3, 4, 5][Math.floor(rng() * 4)], far = angles[past] + (rng() < 0.5 ? -0.35 : 0.35);
  centre(hearts[past], polar(hearts[past], far, 19 + Math.floor(rng() * 5)), far, angles.length);
  // a great work that found no room: about the earlier centres again
  for (const h of hearts) {
    if (!greats.length) break;
    court(h[0], h[1], 20);
    grow([greats[0].stamp], h);
    if (stands(greats[0].stamp)) greats.shift();
  }

  const tiles = new Map<string, TownTile>(), paved = new Map<string, Spot>(), stamps: Town["stamps"] = [];
  for (const [x, y, n, turn] of made.closed) {
    if (/^D[a-z]+(End|Line|Turn|Fork|Head)\d$/.test(made.names[n])) tiles.set(at(x, y), { x, y, name: made.names[n], turn });
    else if (/^Ground/.test(made.names[n])) paved.set(at(x, y), [x, y]);
  }
  // what stands whole is told by its tiles in order, the first marked 0
  let last: { kind: string; cells: Spot[] } | undefined;
  const flush = () => {
    if (!last) return;
    const xs = last.cells.map((c) => c[0]), ys = last.cells.map((c) => c[1]), x = Math.min(...xs), y = Math.min(...ys);
    const thing = standing.find((s) => s.stamp === last!.kind)?.thing;
    stamps.push({ kind: last.kind, thing, x, y, w: Math.max(...xs) - x + 1, d: Math.max(...ys) - y + 1 });
  };
  for (const [x, y, n] of made.grown) {
    const m = made.names[n].match(/^([A-Z][a-z]+)Lone(\d+)$/), kind = m && Object.keys(family.kinds).find((k) => cap(k) === m[1]);
    if (!kind) continue;
    if (m[2] === "0") flush(), last = { kind, cells: [] };
    last!.cells.push([x, y]);
  }
  flush();

  const houses: Town["houses"] = [], seen = new Set<string>();
  for (const [k, first] of tiles) {
    if (seen.has(k)) continue;
    const house = [first];
    seen.add(k);
    for (const { x, y } of house) {
      for (const n of [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)]) if (tiles.has(n) && !seen.has(n)) seen.add(n), house.push(tiles.get(n)!);
    }
    const kind = Object.keys(place.halls).find((k) => house.some((t) => place.halls[k].some((hall) => t.name.startsWith(cap(hall)))))!;
    houses.push({ kind, tiles: house });
  }
  return { houses, stamps, ways: [...paved.values()], hearts };
}
