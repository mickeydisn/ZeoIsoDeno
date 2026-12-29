/**
 * The seven dungeons grown as one city, in one throw, with the growth of dungeonGraph.ts (for a showpiece picture, not
 * game code). Level 1 is the middle; from it a way carries the growth on to level 2, and so on to 7, each larger than
 * the last, turning about the first like a shell. A tile is of the district that laid it first. Between two levels
 * either a fence with its gates, or nothing at all; between districts that do not follow, always a fence. One way in,
 * at level 1; one outer fence; the way round inside it. `gradeCity` lays it on a ground. Pure, the same for the same seed.
 */
import { subRng } from "../../../asset/voxelEnv/params.ts";
import {
  type Cell, CELL, cell, cellTiles, type Decor, forecourts, type DungeonId, DUNGEONS, type DungeonThing, furnisher, grower, key, partsOf, raiseTall, rect, SHAPES, SIDES, turnCells,
} from "./dungeonGraph.ts";

export const CITY_IDS = (Object.keys(DUNGEONS) as DungeonId[]).sort((a, b) => DUNGEONS[a].age - DUNGEONS[b].age);
/** Whether a fence parts level i + 1 from level i + 2 (else the two merge). */
export const CITY_FENCED = [true, false, true, false, true, true];
/** Where the middle of each district is: degrees and tiles from that of the first. */
const PLACE = [[0, 0], [-25, 58], [32, 61], [89, 65], [144, 71], [196, 79], [245, 92]];
/** How large the great work of each middle is drawn. */
const SIZE = [1, 1, 1.1, 1.3, 1.45, 1.6, 1.85];

export interface CityGate {
  /** The middle of the opening. */
  x: number;
  y: number;
  /** The fence runs along x. */
  alongX: boolean;
  /** The district it opens onto. */
  to: number;
}
export interface City {
  /** Every tile inside the outer fence, and its district. */
  owner: Map<string, number>;
  /** The outer fence, and the district it is drawn as; the fences between districts. */
  walls: Map<string, number>;
  fences: Set<string>;
  paths: Cell[];
  yards: Cell[];
  ring: Cell[];
  things: { d: number; t: DungeonThing }[];
  /** The plaza and decor forecourts of the composed buildings. */
  courts: Cell[];
  decor: Decor[];
  gates: CityGate[];
  entrance: Cell[];
  middles: Cell[];
  /** The level of each tile of `owner` and `walls`, once laid on a ground (`gradeCity`). */
  level?: Map<string, number>;
}

/**
 * Lay the city on a ground of this many levels at each tile: one step at most between tiles one walks on, the buildings,
 * plazas squares and gates flat, and as near the ground as that allows.
 */
export function gradeCity(o: City, ground: (x: number, y: number) => number): void {
  const bare = new Set([...o.owner.keys()].filter((k) => !o.walls.has(k) && !o.fences.has(k)));
  const group = new Map([...bare].map((k) => [k, k]));
  const flat = (cells: Cell[], name: string) => cells.forEach((c) => group.has(key(c)) && group.set(key(c), group.get(key(c))!.includes(":") ? group.get(key(c))! : name));
  o.things.forEach(({ t }, n) => flat(t.kind === "mass" ? t.solid : rect(t.x, t.y, t.w, t.h), `t:${n}`));
  o.gates.forEach((g, n) => flat(rect(Math.floor(g.x) - 2, Math.floor(g.y) - 2, 5, 5), `g:${n}`));
  for (const c of o.yards) flat([c], `y:${Math.floor(c[0] / CELL)},${Math.floor(c[1] / CELL)}`);
  const near = new Map<string, Set<string>>(), low = new Map<string, number>(), high = new Map<string, number>();
  for (const k of bare) {
    const [x, y] = cell(k), g = group.get(k)!, h = Math.round(ground(x, y));
    low.set(g, Math.min(h, low.get(g) ?? h)), high.set(g, Math.max(h, high.get(g) ?? h));
    const by = near.get(g) ?? near.set(g, new Set()).get(g)!;
    for (const [dx, dy] of SIDES) {
      const n = group.get(key([x + dx, y + dy]));
      if (n !== undefined && n !== g) by.add(n);
    }
  }
  // the highest ground under it with no step over one, and the lowest above it: halfway has none either
  for (const [v, s] of [[low, 1], [high, -1]] as const) {
    const queue = [...v.keys()];
    for (const g of queue) {
      for (const n of near.get(g)!) {
        if ((v.get(n)! - v.get(g)! - s) * s > 0) v.set(n, v.get(g)! + s), queue.push(n);
      }
    }
  }
  const level = new Map([...bare].map((k) => [k, Math.floor((low.get(group.get(k)!)! + high.get(group.get(k)!)! + 1) / 2)]));
  // the fences follow the ground beside them
  for (const k of new Set([...o.walls.keys(), ...o.fences])) {
    const [x, y] = cell(k), by = AROUND.map(([dx, dy]) => level.get(key([x + dx, y + dy]))).filter((v) => v !== undefined) as number[];
    const h = Math.round(ground(x, y));
    level.set(k, by.length ? Math.max(Math.min(...by), Math.min(Math.max(...by), h)) : h);
  }
  o.level = level;
}

const AROUND: Cell[] = [...SIDES, [1, 1], [-1, -1], [1, -1], [-1, 1]];

export function cityLayout(seed: number, salt = "city"): City {
  const rng = subRng(seed, salt), int = (n: number) => Math.floor(rng() * n), wide = (a: number) => (rng() - 0.5) * 2 * a;
  const { floor, paths, add, court, way, works, clear, claim } = grower(rng);
  const owner = new Map<string, number>(), workOf: number[] = [];
  const label = (i: number) => floor.forEach((k) => owner.has(k) || owner.set(k, i));
  const middles: Cell[] = PLACE.map(([a, d]) => [Math.round(Math.cos(a * Math.PI / 180) * d), Math.round(Math.sin(a * Math.PI / 180) * d)]);
  /** The straight piece of the way between two levels, where the gate stands. */
  const passes: { m: Cell; alongX: boolean; s: number }[] = [];
  const allMids: Cell[][] = [];
  const web = (x: number, y: number) => add(rect(Math.round(x - 1), Math.round(y - 1), 2, 2).filter((c) => floor.has(key(c))), paths);
  const link = ([x0, y0]: Cell, [x1, y1]: Cell) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let t = 0; t <= n; t++) web(x0 + (x1 - x0) * t / n, y0 + (y1 - y0) * t / n);
  };

  CITY_IDS.forEach((id, i) => {
    const def = DUNGEONS[id], [cx, cy] = middles[i], size = SIZE[i];
    const great = size === 1 ? def.middle : { ...def.middle, w: Math.round(def.middle.w * size), h: Math.round(def.middle.h * size), solid: undefined };
    claim(great, cx - Math.floor(great.w / 2), cy - Math.floor(great.h / 2));
    workOf.push(i);
    court(cx, cy, 10 + i);
    if (i) {
      // the growth comes over from the level before, straight where the two meet
      const [px, py] = middles[i - 1], alongX = Math.abs(cy - py) > Math.abs(cx - px), s = Math.sign(alongX ? cy - py : cx - px);
      const snap = (v: number) => Math.round(v / CELL) * CELL, m: Cell = [snap((px + cx) / 2), snap((py + cy) / 2)];
      const step = (d: number): Cell => alongX ? [m[0], m[1] + d * s] : [m[0] + d * s, m[1]];
      way([px, py], step(-10)), way(step(-10), step(10)), way(step(10), [cx, cy]);
      passes.push({ m, alongX, s });
    }
    // the arms of the star, none back towards the middle of the city
    const count = 7 + int(2), turn = 6.283 / count, home = Math.atan2(-cy, -cx), away = i ? home + Math.PI : 0;
    const angles = Array.from({ length: count }, (_, n) => -Math.PI / 2 + n * turn + (n || i ? wide(turn * 0.22) : 0)).filter((a) => !i || Math.cos(a - home) < 0.82);
    if (i) angles.sort((a, b) => Math.cos(b - away) - Math.cos(a - away));
    else angles.sort((a, b) => Math.abs(Math.sin(a) + 1) - Math.abs(Math.sin(b) + 1)).push(angles.shift()!);
    const mids: { mid: Cell; angle: number }[] = [];
    angles.forEach((a, n) => {
      const l = def.ends[n], c = Math.cos(a), s = Math.sin(a);
      let d = 17 + int(9) + def.reach + (l ? Math.max(l.w, l.h) / 2 : 0);
      const corner = (): Cell => l ? [Math.round(cx + c * d - l.w / 2), Math.round(cy + s * d - l.h / 2)] : [Math.round(cx + c * d), Math.round(cy + s * d)];
      const free = () => {
        const [x, y] = corner();
        return clear(x, y, l!.w, l!.h) && rect(x - 2, y - 2, l!.w + 4, l!.h + 4).every((t) => (owner.get(key(t)) ?? i) === i);
      };
      if (l) for (let t = 0; t < 60 && !free(); t++) d++;
      const end: Cell = [Math.round(cx + c * d), Math.round(cy + s * d)], bend = wide(5);
      const mid: Cell = [Math.round(cx + c * d * 0.55 - s * bend), Math.round(cy + s * d * 0.55 + c * bend)];
      way([cx, cy], mid), way(mid, end);
      if (l && free()) claim(l, ...corner()), workOf.push(i);
      else court(end[0], end[1], 5 + int(2) + def.grow);
      court(mid[0], mid[1], 4 + int(3) + def.grow);
      mids.push({ mid, angle: a });
    });
    for (let n = 3, k = int(mids.length); n > 0; n--, k = (k + 2) % mids.length) {
      const f = mids[k], a = f.angle + (rng() < 0.5 ? -1 : 1) * (0.9 + rng() * 0.5), d = 10 + int(7) + def.reach / 2;
      const end: Cell = [Math.round(f.mid[0] + Math.cos(a) * d), Math.round(f.mid[1] + Math.sin(a) * d)];
      way(f.mid, end);
      court(end[0], end[1], 4 + int(2) + def.grow);
    }
    for (const r of [13, 23 + def.reach / 2]) for (let a = 0; a < 6.283; a += 0.6 / r) web(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    const round = [...mids].sort((a, b) => a.angle - b.angle).map((f) => f.mid);
    round.forEach((p, n) => link(p, round[(n + 1) % round.length]));
    allMids.push(round);
    label(i);
  });

  // where two levels merge, two more ways meet
  CITY_FENCED.forEach((fenced, i) => {
    if (fenced) return;
    const pairs = allMids[i].flatMap((a) => allMids[i + 1].map((b) => [a, b])).sort(([a, b], [c, d]) => Math.hypot(a[0] - b[0], a[1] - b[1]) - Math.hypot(c[0] - d[0], c[1] - d[1]));
    const first = pairs[0], second = pairs.find(([a, b]) => Math.hypot(a[0] - first[0][0], a[1] - first[0][1]) > 14 && Math.hypot(b[0] - first[1][0], b[1] - first[1][1]) > 14);
    for (const [a, b] of [first, second ?? first]) way(a, b);
  });

  // the hollows between all arms, filled in blocks of three
  const filled = new Set<string>();
  {
    const at = (v: number) => Math.floor(v / CELL), full = new Set([...floor].map((k) => key(cell(k).map(at) as unknown as Cell)));
    const r = 4, disc = rect(-r, -r, 2 * r + 1, 2 * r + 1).filter(([x, y]) => x * x + y * y <= r * r + 1);
    const spread = new Set([...full].flatMap((k) => disc.map(([x, y]) => key([cell(k)[0] + x, cell(k)[1] + y]))));
    for (const k of spread) {
      const [x, y] = cell(k);
      if (full.has(k) || !disc.every(([a, b]) => spread.has(key([x + a, y + b])))) continue;
      const tiles = rect(x * CELL, y * CELL, CELL, CELL);
      add(tiles), add(tiles, filled);
    }
  }

  // the one way in: a porch to the south of the first level, past all else
  const [ex, ey] = [0, -20];
  const low = Math.min(...[...floor].map(cell).filter(([x]) => x >= ex - 4 && x <= ex + 5).map(([, y]) => y));
  add(rect(ex - 2, low - 3, 6, 4));
  const avenue = rect(ex - 3, low - 4, 8, ey - low + 4);
  add(rect(ex - 2, low - 3, 6, ey - low + 3));
  add(rect(ex, low - 4, 2, ey - low + 4));
  add(rect(ex, low - 4, 2, ey - low + 4), paths);
  const entrance: Cell[] = [[ex, low - 4], [ex + 1, low - 4]];

  // only what holds together
  const spreadFrom = (from: Cell[], ok: (k: string, c: Cell, at: Cell) => boolean) => {
    const seen = new Set(from.map(key)), queue = [...from];
    for (const [x, y] of queue) {
      for (const [dx, dy] of SIDES) {
        const n: Cell = [x + dx, y + dy], k = key(n);
        if (!seen.has(k) && ok(k, n, [x, y])) seen.add(k), queue.push(n);
      }
    }
    return seen;
  };
  const joined = spreadFrom([[0, 0]], (k) => floor.has(k));
  for (const k of floor) if (!joined.has(k)) floor.delete(k);

  // no slit and no nook; then the outside, and two tiles of floor along it for the way round
  const all = [...floor].map(cell);
  const X0 = Math.min(...all.map((c) => c[0])) - 6, X1 = Math.max(...all.map((c) => c[0])) + 6;
  const Y0 = Math.min(...all.map((c) => c[1])) - 6, Y1 = Math.max(...all.map((c) => c[1])) + 6;
  const box = rect(X0, Y0, X1 - X0 + 1, Y1 - Y0 + 1), covered = new Set<string>();
  for (let x = X0; x <= X1 - 2; x++) for (let y = Y0; y <= Y1 - 2; y++) {
    const sq = rect(x, y, 3, 3);
    if (sq.every((c) => !floor.has(key(c)))) add(sq, covered);
  }
  for (const c of box) if (!covered.has(key(c))) floor.add(key(c));
  const outside = spreadFrom([[X0, Y0]], (k, [x, y]) => x >= X0 && x <= X1 && y >= Y0 && y <= Y1 && !floor.has(k));
  const nearOut = ([x, y]: Cell) => rect(x - 2, y - 2, 5, 5).some((n) => outside.has(key(n)));
  for (const c of box) if (!outside.has(key(c)) && nearOut(c)) floor.add(key(c));
  const holes: Cell[][] = [], holed = new Set<string>();
  for (const c of box) {
    if (floor.has(key(c)) || outside.has(key(c)) || holed.has(key(c))) continue;
    const hole = [c];
    holed.add(key(c));
    for (const [x, y] of hole) {
      for (const [dx, dy] of SIDES) {
        const n: Cell = [x + dx, y + dy];
        if (!floor.has(key(n)) && !holed.has(key(n))) holed.add(key(n)), hole.push(n);
      }
    }
    if (hole.length < 9 || hole.length > 60) add(hole), add(hole, filled);
    else holes.push(hole);
  }

  // whose each block of three is: what most of it was laid by, else what is nearest
  const at = (k: string) => key(cell(k).map((v) => Math.floor(v / CELL)) as unknown as Cell);
  const votes = new Map<string, number[]>();
  for (const k of [...floor, ...holed]) {
    const b = at(k), v = votes.get(b) ?? votes.set(b, new Array(8).fill(0)).get(b)!;
    v[owner.get(k) ?? 7]++;
  }
  const block = new Map<string, number>();
  for (const [b, v] of votes) {
    const best = v.slice(0, 7).indexOf(Math.max(...v.slice(0, 7)));
    if (v[best]) block.set(b, best);
  }
  const front = [...block.keys()].map(cell);
  for (const [x, y] of front) {
    for (const [dx, dy] of SIDES) {
      const n: Cell = [x + dx, y + dy];
      if (votes.has(key(n)) && !block.has(key(n))) block.set(key(n), block.get(key([x, y]))!), front.push(n);
    }
  }
  // about its middle, a district is at home
  middles.forEach(([x, y], i) => block.forEach((_, k) => {
    const [a, b] = cell(k);
    if (Math.hypot(a * CELL + 1 - x, b * CELL + 1 - y) < 15 + i) block.set(k, i);
  }));
  // a district is in one piece: what is cut off from its middle goes to a neighbour
  const kept = new Set<string>();
  middles.forEach(([x, y], i) => {
    const from: Cell = [Math.floor(x / CELL), Math.floor(y / CELL)];
    spreadFrom([from], (k) => block.get(k) === i).forEach((k) => kept.add(k));
  });
  const loose = [...block.keys()].filter((k) => !kept.has(k));
  for (let again = true; again;) {
    again = false;
    for (const k of loose) {
      if (kept.has(k)) continue;
      const [x, y] = cell(k), n = SIDES.map(([dx, dy]) => key([x + dx, y + dy])).find((n) => kept.has(n));
      if (n) block.set(k, block.get(n)!), kept.add(k), again = true;
    }
  }
  for (const k of [...floor, ...holed]) owner.set(k, block.get(at(k))!);
  for (const k of [...owner.keys()]) if (!floor.has(k) && !holed.has(k)) owner.delete(k);
  const own = (c: Cell, i: number) => owner.has(key(c)) && owner.set(key(c), i);
  // by each pass a straight border; then the porch and the great works keep their ground
  passes.forEach(({ m, alongX, s }, i) => {
    for (const c of rect(m[0] - 8, m[1] - 8, 16, 16)) own(c, ((alongX ? c[1] - m[1] : c[0] - m[0]) + 0.5) * s < 0 ? i : i + 1);
  });
  for (const c of avenue) own(c, 0);
  works.forEach(({ l, x, y }, n) => rect(x - 2, y - 2, l.w + 4, l.h + 4).forEach((c) => own(c, workOf[n])));

  // the fences, on the side of the lower level
  const fences = new Set<string>();
  for (const k of floor) {
    const [x, y] = cell(k), a = owner.get(k)!;
    const shut = AROUND.some(([dx, dy]) => {
      const b = owner.get(key([x + dx, y + dy]));
      return b !== undefined && b > a && (b - a > 1 || CITY_FENCED[a]);
    });
    if (shut) fences.add(k);
  }
  const gates: CityGate[] = [];
  passes.forEach(({ m, alongX, s }, i) => {
    if (!CITY_FENCED[i]) return;
    for (let d = -2; d <= 1; d++) for (const p of [-1, 0]) fences.delete(key(alongX ? [m[0] + p, m[1] + d] : [m[0] + d, m[1] + p]));
    const line = m[alongX ? 1 : 0] - s * 0.5;
    gates.push({ x: alongX ? m[0] : line, y: alongX ? line : m[1], alongX, to: i + 1 });
  });

  const round = new Set([...floor].filter((k) => nearOut(cell(k))));
  // the way round goes through the fence from a level to the next, by a gate of its own
  const open = [...fences].filter((k) => {
    const [x, y] = cell(k), a = owner.get(k)!;
    const near = AROUND.map(([dx, dy]) => owner.get(key([x + dx, y + dy]))).filter((b) => b !== undefined) as number[];
    return round.has(k) && near.every((b) => b <= a + 1) && near.some((b) => b === a + 1);
  });
  open.forEach((k) => fences.delete(k));
  const openings = new Set(open);
  while (openings.size) {
    const part = [cell(openings.values().next().value!)];
    openings.delete(key(part[0]));
    for (const [x, y] of part) for (const [dx, dy] of AROUND) if (openings.delete(key([x + dx, y + dy]))) part.push([x + dx, y + dy]);
    const xs = part.map((c) => c[0]), ys = part.map((c) => c[1]), dx = Math.max(...xs) - Math.min(...xs), dy = Math.max(...ys) - Math.min(...ys);
    const far = (x: number, y: number) => gates.every((g) => Math.hypot(g.x - x, g.y - y) > 16);
    if (part.length > 1 && far((Math.max(...xs) + Math.min(...xs) + 1) / 2, (Math.max(...ys) + Math.min(...ys) + 1) / 2)) gates.push({ x: (Math.max(...xs) + Math.min(...xs) + 1) / 2, y: (Math.max(...ys) + Math.min(...ys) + 1) / 2, alongX: dx >= dy, to: owner.get(key(part[0]))! + 1 });
  }

  // what the fences shut off for good is rock again
  const walked = spreadFrom(entrance, (k) => floor.has(k) && !fences.has(k));
  for (const k of [...floor]) if (!walked.has(k) && !fences.has(k)) floor.delete(k), owner.delete(k);

  const walls = new Map<string, number>();
  for (const [k, i] of owner) {
    const [x, y] = cell(k);
    for (const [dx, dy] of AROUND) {
      const n = key([x + dx, y + dy]);
      if (!owner.has(n)) walls.set(n, i);
    }
  }
  for (const c of entrance) walls.delete(key(c));

  const things: DungeonThing[] = [], taken = new Set<string>(), of: number[] = [];
  const done = (i: number) => {
    while (of.length < things.length) of.push(i);
  };
  const open2 = new Set([...floor].filter((k) => !fences.has(k)));
  const { put } = furnisher(rng, open2, paths, round, things, taken);
  works.forEach(({ l, x, y }, n) => {
    const i = workOf[n];
    put(l.kind, x, y, l.w, l.h, 0, l.blocks ? cellTiles(l.blocks) : l.solid ?? rect(0, 0, l.w, l.h), true);
    const t = things[things.length - 1];
    if (l.blocks) t.parts = partsOf(l.blocks, x, y, l.addon);
    if (l.kind === DUNGEONS[CITY_IDS[i]].middle.kind && SIZE[i] !== 1) t.scale = SIZE[i];
    done(i);
  });
  for (const hole of holes) {
    if (hole.some((c) => !owner.has(key(c)))) continue;
    const xs = hole.map((c) => c[0]), ys = hole.map((c) => c[1]), x = Math.min(...xs), y = Math.min(...ys);
    put("mass", x, y, Math.max(...xs) - x + 1, Math.max(...ys) - y + 1, 0, hole.map(([a, b]): Cell => [a - x, b - y]), false, true);
    done(owner.get(key(hole[0]))!);
  }
  for (const g of gates) add(rect(Math.round(g.x) - 3, Math.round(g.y) - 3, 7, 7), taken);
  for (const [x, y] of entrance) add(rect(x - 3, y - 3, 7, 7), taken);
  CITY_IDS.forEach((id, i) => {
    const def = DUNGEONS[id], here = new Set([...open2].filter((k) => owner.get(k) === i));
    const { put, room } = furnisher(rng, here, paths, round, things, taken);
    raiseTall(subRng(seed, `tall ${salt} ${id}`), def, here, paths, round, things, taken);
    const ruins = def.ruins;
    for (let n = 0; n < ruins.n + 2; n++) {
      for (const pick of [int(SHAPES.length - 3), SHAPES.length - 3, SHAPES.length - 2, SHAPES.length - 1]) {
        const shape = turnCells(SHAPES[pick], int(4)), tiles = cellTiles(shape);
        const w = Math.max(...tiles.map((c) => c[0])) + 1, d = Math.max(...tiles.map((c) => c[1])) + 1;
        const p = room(w, d, tiles);
        if (!p) continue;
        put(ruins.types[n % ruins.types.length], p[0], p[1], w, d, 0, tiles, false, true);
        things[things.length - 1].parts = partsOf(shape, p[0], p[1], n % 3 === 2 ? undefined : ruins.addons[n % ruins.addons.length]);
        break;
      }
    }
    for (let n = 0; n < def.masses; n++) {
      const p = room(4);
      if (p) put("mass", p[0], p[1], 4, 4, 0, rect(0, 0, 4, 4), false);
    }
    done(i);
  });
  const shut = new Set([...entrance, ...gates.map((g): Cell => [Math.floor(g.x), Math.floor(g.y)])].flatMap(([x, y]) => rect(x - 3, y - 3, 7, 7)).map(key));
  const { courts, decor } = forecourts(subRng(seed, `courts ${salt}`), things, open2, new Set([...paths, ...round]), shut);
  const busy = new Set([...things.flatMap((t) => t.solid), ...decor.flatMap((d) => d.cells)].map(key)), yards: Cell[] = [];
  const paved = new Set(courts.map(key));
  for (let x = Math.floor(X0 / CELL) * CELL; x <= X1; x += CELL) {
    for (let y = Math.floor(Y0 / CELL) * CELL; y <= Y1; y += CELL) {
      const tiles = rect(x, y, CELL, CELL);
      if (tiles.some((c) => !floor.has(key(c)) || busy.has(key(c)) || round.has(key(c)) || fences.has(key(c)))) continue;
      yards.push(...tiles.filter((c) => !paved.has(key(c))));
    }
  }
  const free = (k: string) => floor.has(k) && !fences.has(k) && !busy.has(k);
  return {
    owner, walls, fences, yards, gates, entrance, middles, courts, decor,
    paths: [...paths].filter(free).map(cell),
    ring: [...round].filter(free).map(cell),
    things: things.map((t, n) => ({ d: of[n], t })),
  };
}

export interface CityCheck {
  errors: string[];
  /** For each pair of levels that touch on foot, the number of steps across. */
  crossings: Map<string, number>;
}

/** By flood fill from the way in: all is reached, and one goes from a level only to the next. */
export function checkCity(o: City): CityCheck {
  const solid = new Set([...o.walls.keys(), ...o.fences, ...o.things.flatMap(({ t }) => t.solid).map(key), ...o.decor.flatMap((d) => d.cells).map(key)]);
  const open = (k: string) => o.owner.has(k) && !solid.has(k);
  const step = (a: string, b: string) => Math.abs((o.level?.get(a) ?? 0) - (o.level?.get(b) ?? 0)) <= 1;
  const flood = (most: number) => {
    const seen = new Set(o.entrance.map(key)), queue = [...o.entrance];
    for (const [x, y] of queue) {
      for (const [dx, dy] of SIDES) {
        const k = key([x + dx, y + dy]);
        if (!seen.has(k) && open(k) && step(key([x, y]), k) && o.owner.get(k)! <= most) seen.add(k), queue.push([x + dx, y + dy]);
      }
    }
    return seen;
  };
  const errors: string[] = [], crossings = new Map<string, number>(), seen = flood(6);
  const lost = [...o.owner.keys()].filter((k) => open(k) && !seen.has(k)).length;
  if (lost) errors.push(`${lost} open tiles not reached`);
  const lostYards = [...o.yards, ...o.courts].filter((c) => !seen.has(key(c))).length;
  if (lostYards) errors.push(`${lostYards} plaza tiles not reached`);
  for (const { d, t } of o.things) {
    if (!t.solid.some(([x, y]) => SIDES.some(([dx, dy]) => seen.has(key([x + dx, y + dy])) && step(key([x, y]), key([x + dx, y + dy]))))) errors.push(`${t.kind} of level ${d + 1} not reached`);
  }
  for (const k of seen) {
    const [x, y] = cell(k), a = o.owner.get(k);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const n = key([x + dx, y + dy]), b = o.owner.get(n);
      if (a === undefined || b === undefined || !seen.has(n) || !step(k, n) || b <= a) continue;
      crossings.set(`${a + 1}-${b + 1}`, (crossings.get(`${a + 1}-${b + 1}`) ?? 0) + 1);
    }
  }
  for (const pair of crossings.keys()) {
    const [a, b] = pair.split("-").map(Number);
    if (b !== a + 1) errors.push(`a way from level ${a} straight to ${b}`);
  }
  for (let n = 0; n < 7; n++) {
    const reached = flood(n);
    const [x, y] = o.middles[n];
    const near = rect(x - 16, y - 16, 33, 33).some((c) => o.owner.get(key(c)) === n && reached.has(key(c)));
    if (!near) errors.push(`level ${n + 1} not reached through the levels before it`);
  }
  return { errors, crossings };
}
