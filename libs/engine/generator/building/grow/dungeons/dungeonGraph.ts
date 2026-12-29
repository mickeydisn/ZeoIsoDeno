/**
 * The layout of a dungeon, one an age: a great walled place in the mountains, grown as a town by the engine of the
 * quarters (dungeonTown.ts): from a middle court, ways to one centre after the other, courts made of blocks of 2x2 and
 * 3x3 tiles, so the outline is ragged and the wall follows it. Every tile has a level: terraces, one small step at most
 * between neighbours. Tiles only; drawn by voxelBuilding/dungeonScene.ts. Pure, the same for the same (id, seed). Not
 * in the rules, not in the game yet. What a dungeon is made of is said in dungeons/*.json (dungeonConfig.ts).
 */
import { subRng } from "../../../../asset/voxelEnv/params.ts";
import { type DungeonId, type DungeonRelief, DUNGEONS, type DungeonSize, LAYOUT } from "./dungeonConfig.ts";
import { type Cell, CELL, cell, type Decor, type DungeonThing, forecourts, furnisher, grower, key, rect, SIDES } from "./dungeonTools.ts";
import { growTown, type Town } from "./dungeonTown.ts";

export { type DungeonId, type DungeonRelief, DUNGEONS, type DungeonSize };
export * from "./dungeonTools.ts";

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
  /** Set on a dungeon that grows (dungeonGrowing.ts): each detail of its drawing has a stream of its own. */
  steady?: true;
}

export function dungeonLayout(id: DungeonId, seed: number, size: DungeonSize = "large", relief: DungeonRelief = "gentle"): DungeonLayout {
  const def = DUNGEONS[id];
  if (!def) throw new Error(`no dungeon ${id}`);
  // the larger ones may shut a way with a great work: then another throw of the same seed
  for (let n = 0; ; n++) {
    const o = throwLayout(id, seed, n ? `dungeon ${id} ${n}` : `dungeon ${id}`, size, relief);
    if (n === LAYOUT.retries || open(o)) return o;
  }
}

/** Whether every open tile is walked to from the gates. */
export function open(o: DungeonLayout): boolean {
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

function throwLayout(id: DungeonId, seed: number, salt: string, size: DungeonSize, relief: DungeonRelief): DungeonLayout {
  const def = DUNGEONS[id];
  const rng = subRng(seed, salt);
  const { floor, paths, add, court, way } = grower(rng);

  // the town grows of itself, centre after centre: its ground is what was laid for it
  const town = growTown(id, Math.floor(subRng(seed, `town ${salt}`)() * 0x7fffffff), rng, { floor, paths, court, way }, size);
  // (one throw kept, so that a seed still gives the same place)
  rng();

  closing(floor);
  // the gates: by the centre the farthest south and the farthest west
  const least = (i: 0 | 1) => [...town?.hearts ?? [[0, 0] as Cell]].sort((a, b) => a[i] - b[i])[0];
  const gates = [porch(floor, paths, "south", least(1)), porch(floor, paths, "west", least(0))];
  // the wider courts may throw a block off on its own: it goes
  connected(floor);
  const { outside, round, wall, X0, X1, Y0, Y1 } = outlined(floor);

  const things: DungeonThing[] = [], taken = new Set<string>();
  const { put, room } = furnisher(rng, floor, paths, round, things, taken);
  for (const g of gates) for (const [x, y] of g.cells) add(rect(x - 3, y - 3, 7, 7), taken);

  const places = townThings(town, id, put, things, (tiles) => add(tiles, taken));
  // the ways to the doors, made two wide
  const stands = new Set(things.flatMap((t) => t.solid).map(key)), clear = (c: Cell) => floor.has(key(c)) && !stands.has(key(c));
  for (const [x, y] of town?.ways ?? []) {
    if (!clear([x, y])) continue;
    const squares = [[0, 0], [-1, 0], [0, -1], [-1, -1]].map(([a, b]) => rect(x + a, y + b, 2, 2)).filter((sq) => sq.every(clear));
    add(squares.find((sq) => sq.every((c) => paths.has(key(c)))) ?? squares[0] ?? [[x, y]], paths);
  }
  add(things.flatMap((t) => t.solid), taken);

  // full masses of rock along the ways
  for (let i = 0; i < Math.round(def.masses * LAYOUT.sizes[size].masses); i++) {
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
      // only the places are paved, and the great court of the middle
      if (!tiles.some((c) => places.has(key(c))) && Math.hypot(x, y) > 16) continue;
      add(tiles, yard);
    }
  }
  for (const c of front.courts) yard.delete(key(c));

  // shift to 0, then the levels
  const all: Cell[] = [...floor].map(cell).concat(wall);
  const ox = Math.min(...all.map((c) => c[0])), oy = Math.min(...all.map((c) => c[1]));
  const move = ([x, y]: Cell): Cell => [x - ox, y - oy];
  const ground = all.map(move), w = Math.max(...ground.map((c) => c[0])) + 1, h = Math.max(...ground.map((c) => c[1])) + 1;
  for (const t of things) {
    t.x -= ox, t.y -= oy, t.solid = t.solid.map(move);
    for (const p of t.parts ?? []) p.x -= ox, p.y -= oy;
    for (const c of t.tiles ?? []) c.x -= ox, c.y -= oy;
  }
  const entries = gates.map((g) => ({ side: g.side, cells: g.cells.map(move) }));
  const entrances = entries.flatMap((g) => g.cells);
  const walls = wall.map(move).filter((c) => !entrances.some((e) => key(e) === key(c)));
  const courts = front.courts.map(move), decor = front.decor.map((d) => ({ kind: d.kind, cells: d.cells.map(move) }));
  const stops = new Set(things.flatMap((t) => t.solid).map(key));
  const yards = [...yard].map(cell).map(move), around = [...round].map(cell).map(move);
  const level = levels(ground, things, entries, yards, w, h, rng, relief);
  return { id, w, h, ground, wall: walls, entrances, gates: entries, paths: [...paths].map(cell).filter((c) => floor.has(key(c))).map(move).filter((c) => !stops.has(key(c))), yards, ring: around, things, courts, decor, level };
}

/** The closing of the town: all that was grown, its hollows and corners rounded, and the room of the walk about it. */
export function closing(floor: Set<string>): void {
  const disc = (r: number) => rect(-r, -r, 2 * r + 1, 2 * r + 1).filter(([x, y]) => x * x + y * y <= r * r + 1);
  const grown = [...floor].map(cell), far = disc(9), near = disc(5), xs = grown.map((c) => c[0]), ys = grown.map((c) => c[1]);
  // on a grid with room for both discs all round
  const x0 = Math.min(...xs) - 15, y0 = Math.min(...ys) - 15, w = Math.max(...xs) + 16 - x0, wide = new Uint8Array(w * (Math.max(...ys) + 16 - y0)), met: number[] = [];
  const steps = (cells: Cell[]) => cells.map(([a, b]) => b * w + a), farther = steps(far), nearer = steps(near);
  for (const [x, y] of grown) {
    const i = (y - y0) * w + x - x0;
    for (const d of farther) if (!wide[i + d]) wide[i + d] = 1, met.push(i + d);
  }
  for (const i of met) if (nearer.every((d) => wide[i + d])) floor.add(key([i % w + x0, Math.floor(i / w) + y0]));
}

/** A porch at a gate, past all else on its side: a straight piece of wall. */
export function porch(floor: Set<string>, paths: Set<string>, side: "south" | "west", [ex, ey]: Cell): DungeonLayout["gates"][number] {
  const flip = (c: Cell): Cell => side === "south" ? c : [c[1], c[0]];
  const [a, b] = flip([ex, ey]);
  const low = Math.min(...[...floor].map((k) => flip(cell(k))).filter(([x]) => x >= a - 3 && x <= a + 4).map(([, y]) => y));
  for (const c of rect(a - 2, low - 3, 6, 4)) floor.add(key(flip(c)));
  for (const c of rect(a, low - 4, 2, Math.max(1, b - low + 4))) paths.add(key(flip(c)));
  return { side, cells: [flip([a, low - 4]), flip([a + 1, low - 4])] };
}

/** Only what holds to the middle stays. */
export function connected(floor: Set<string>): void {
  const joined = new Set([key([0, 0])]), from: Cell[] = [[0, 0]];
  for (const [x, y] of from) {
    for (const [dx, dy] of SIDES) {
      const k = key([x + dx, y + dy]);
      if (floor.has(k) && !joined.has(k)) joined.add(k), from.push([x + dx, y + dy]);
    }
  }
  for (const k of floor) if (!joined.has(k)) floor.delete(k);
}

/** Fills the floor out to a clean outline: what is outside of it, the way round just inside, the wall, the box looked at. */
export function outlined(floor: Set<string>): { outside: Set<string>; round: Set<string>; wall: Cell[]; X0: number; X1: number; Y0: number; Y1: number } {
  const all = [...floor].map(cell), xs = all.map((c) => c[0]), ys = all.map((c) => c[1]);
  const X0 = Math.min(...xs) - 4, X1 = Math.max(...xs) + 4, Y0 = Math.min(...ys) - 4, Y1 = Math.max(...ys) + 4;
  // on a grid, with a rim of two so that what is about a tile is always in it
  const w = X1 - X0 + 5, size = w * (Y1 - Y0 + 5), at = ([x, y]: Cell) => (y - Y0 + 2) * w + x - X0 + 2, tile = (i: number): Cell => [i % w + X0 - 2, Math.floor(i / w) + Y0 - 2];
  const about = (r: number) => rect(-r, -r, 2 * r + 1, 2 * r + 1).map(([x, y]) => y * w + x), by = SIDES.map(([x, y]) => y * w + x), box: number[] = [];
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) box.push(at([x, y]));
  const inBox = new Uint8Array(size), laid = new Uint8Array(size), covered = new Uint8Array(size), out = new Uint8Array(size), near = new Uint8Array(size);
  for (const i of box) inBox[i] = 1;
  for (const c of all) laid[at(c)] = 1;
  const add = (i: number) => { if (!laid[i]) laid[i] = 1, floor.add(key(tile(i))); };
  // no slit and no nook: what is not floor holds a square of three, else it is floor
  const three = about(1), five = about(2);
  for (const i of box) if (three.every((d) => inBox[i + d] && !laid[i + d])) for (const d of three) covered[i + d] = 1;
  for (const i of box) if (!covered[i]) add(i);
  // the corners of the box were never floor: what they reach is the outside, the rest are holes
  const beyond = [at([X0, Y0])];
  out[beyond[0]] = 1;
  for (const i of beyond) for (const d of by) if (inBox[i + d] && !laid[i + d] && !out[i + d]) out[i + d] = 1, beyond.push(i + d);
  // nothing but floor within two of the outside: there goes the way round
  for (const i of beyond) for (const d of five) near[i + d] = 1;
  for (const i of box) if (!out[i] && near[i]) add(i);
  const round = new Set([...floor].filter((k) => near[at(cell(k))]));
  // the holes are floor, to be paved
  for (const c of box) {
    if (laid[c] || out[c]) continue;
    const hole = [c];
    add(c);
    for (const i of hole) for (const d of by) if (!laid[i + d]) add(i + d), hole.push(i + d);
  }
  const outside = new Set(beyond.map((i) => key(tile(i)))), wall = beyond.filter((i) => three.some((d) => laid[i + d])).map(tile);
  return { outside, round, wall, X0, X1, Y0, Y1 };
}

/** Sets on the place what the town grew: its houses and great works as things; gives the tiles of its places. */
export function townThings(town: Omit<Town, "hearts"> | null, id: DungeonId, put: ReturnType<typeof furnisher>["put"], things: DungeonThing[], take: (tiles: Cell[]) => void): Set<string> {
  const def = DUNGEONS[id], places = new Set<string>();
  for (const h of town?.houses ?? []) {
    const xs = h.tiles.map((c) => c.x), ys = h.tiles.map((c) => c.y), x = Math.min(...xs), y = Math.min(...ys);
    put(h.kind, x, y, Math.max(...xs) - x + 1, Math.max(...ys) - y + 1, 0, h.tiles.map((c): Cell => [c.x - x, c.y - y]), false, true);
    things[things.length - 1].tiles = h.tiles;
  }
  for (const s of town?.stamps ?? []) {
    const tiles = rect(s.x, s.y, s.w, s.d);
    const great = [def.middle, ...def.ends].find((l) => l.kind === s.thing);
    // (turned when the engine set it the other way round)
    if (s.thing) put(s.thing, s.x, s.y, s.w, s.d, great && great.w !== s.w ? 3 : 0, great?.solid ?? rect(0, 0, s.w, s.d), !!great);
    else tiles.forEach((c) => places.add(key(c))), take(tiles);
  }
  return places;
}

/** The heights smoothed `times` over, each group of tiles at its mean: hills and hollows about what is flat, no cliffs. */
function softened(ground: Cell[], group: Map<string, string>, raw: (x: number, y: number) => number, times: number): (x: number, y: number) => number {
  let at = new Map(ground.map(([x, y]) => [key([x, y]), raw(x, y)]));
  const level = () => {
    const sums = new Map<string, [number, number]>();
    for (const [k, z] of at) {
      const s = sums.get(group.get(k)!) ?? [0, 0];
      sums.set(group.get(k)!, [s[0] + z, s[1] + 1]);
    }
    for (const k of at.keys()) { const [z, n] = sums.get(group.get(k)!)!; at.set(k, z / n); }
  };
  level();
  for (let t = 0; t < times; t++) {
    // over five tiles, along x then along y
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      at = new Map(ground.map(([x, y]) => {
        const near = [-2, -1, 0, 1, 2].map((d) => at.get(key([x + dx * d, y + dy * d]))).filter((z) => z !== undefined) as number[];
        return [key([x, y]), near.reduce((s, z) => s + z, 0) / near.length];
      }));
    }
    level();
  }
  return (x, y) => at.get(key([x, y]))!;
}

/** Terraces rising to the back; a thing and a gate stand flat; one step at most between neighbours. */
function levels(ground: Cell[], things: DungeonThing[], gates: DungeonLayout["gates"], yards: Cell[], w: number, h: number, rng: () => number, relief: DungeonRelief): number[] {
  const { rise, tilt, waves: [across = [0, 0], along = [0, 0]], terrace, soft } = LAYOUT.reliefs[relief];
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
  const value = new Map<string, number>(), raw = (x: number, y: number) =>
    rise + (x + y - (w + h) / 2) * tilt + across[0] * Math.sin(x * across[1] + a) + along[0] * Math.sin(y * along[1] + b);
  const height = soft ? softened(ground, group, raw, soft) : raw;
  for (const [x, y] of ground) {
    const v = Math.max(0, Math.round(height(x, y) / terrace) * terrace), g = group.get(key([x, y]))!;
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
