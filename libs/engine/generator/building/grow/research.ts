/**
 * The layout of a growing site: a court with a way round it, and buildings about them. The research buildings and the
 * homes share it, each with its own `Family` (researchKinds.ts, homesKinds.ts): its kinds, its courts, its manners.
 *
 *   start      a sign at the gate, the way in and the core of the building's age (one to four tiles), the walk round it. A
 *              quarter of an older save stands about its court of five by five, and goes on as it did
 *   units      each one stands whole where it fits best: near the court, facing it, what is tall on the far side from
 *              the camera, one tile free about it. Halls join end to end, turn and fork; towers and lofts lean on them;
 *              a gallery covers one side of the way round the court; things stand in the gaps
 *   links      a covered way between two halls that face each other
 *   ground     the way round the court and the shortest way to each door, in the paving of its age, its edge ragged
 *   edge       no fence: the halls, the galleries, bits of hedge, stones and trees say where it ends
 *
 *   levels     each building stands on one level, the one that moves the least earth near it; the ground follows the land
 *              between them (earth.ts). What moves much earth is a worse place, what no level fits is none
 *   flag       a point the player gave: the places toward it are better ones, and a way goes that way
 *
 * What was grown stays: everything is read back from the tiles. Pure.
 */
import type { GrowAnswer, GrowAsk, GrowCell } from "../../../game/growTypes.ts";
import { halves } from "../../../game/quarterHeights.ts";
import { Earth, Fixed, type Levels, spots } from "./earth.ts";
import { CORE_SIZES, coreOf, COURT_SIZE, type Family, HALL_DOORS, HALL_PARTS, LOOKS, RESEARCH } from "./researchKinds.ts";
import { findPiece, flanks, freshOf, middleOf, nextTo } from "./wayPieces.ts";
import { around, cap, groundShape, hash, key, type Placed, SIDES, type Spot, spot } from "./researchTiles.ts";

/** One thing that stands: its tile 0 and how it is turned; the cell of its middle for a hall. */
export interface Stamp {
  kind: string;
  x: number;
  y: number;
  turn: number;
  look: string;
  /** Its level, from that of the start tile. */
  up: number;
}

const LANE_U = -1;
/** How far from the gate the start begins: the walk round it takes the line before. */
const START_V = 3;
/** The first hall stands this far from the middle of a small start: nearer, its row has no room to turn. */
const OUT = 4;
const turned = (x: number, y: number, q: number): [number, number] => {
  for (let i = 0; i < (q & 3); i++) [x, y] = [-y, x];
  return [x, y];
};
type Kinds = Family["kinds"];
const sizeOf = (kinds: Kinds, kind: string) => kinds[kind] ?? (/^core\d$/.test(kind) ? CORE_SIZES[+kind.slice(4)] : { w: COURT_SIZE, d: COURT_SIZE });
/** The cells of a stamp, in the order of its tiles. */
function tilesUnder(kinds: Kinds, s: Pick<Stamp, "kind" | "x" | "y" | "turn">): Spot[] {
  const { w, d } = sizeOf(kinds, s.kind);
  return Array.from({ length: w * d }, (_, i) => {
    const [a, b] = turned(i % w, Math.floor(i / w), s.turn);
    return { x: s.x + a, y: s.y + b };
  });
}
/** The cells before its front, those of the door first. */
function sideOf(kinds: Kinds, s: Pick<Stamp, "kind" | "x" | "y" | "turn">, side = 0): string[] {
  const { w, d } = sizeOf(kinds, s.kind), n = side % 2 ? d : w;
  return Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2)).map((i) => {
    const [a, b] = side === 0 ? [i, -1] : side === 1 ? [w, i] : side === 2 ? [i, d] : [-1, i], [x, y] = turned(a, b, s.turn);
    return key(s.x + x, s.y + y);
  });
}
/** The shape of a hall module that goes on toward `open` sides, and how it is turned. `better`: of two, the one to take. */
function hallPart(open: number[], better: (door: number) => number): { part: string; turn: number } {
  const all = Object.entries(HALL_PARTS).flatMap(([part, sides]) => [0, 1, 2, 3].filter((q) => sides.length === open.length && sides.every((s) => open.includes((s + q) % 4))).map((turn) => ({ part, turn })));
  return all.sort((a, b) => better((HALL_DOORS[a.part] + a.turn) % 4) - better((HALL_DOORS[b.part] + b.turn) % 4))[0];
}

/** Steps to a door past which no way is laid: a row is reached by its nearest doors, the others open on the grass. */
const FAR = 6;
/** The pull of the flag, for each tile nearer to it: a little more than what a tile away from the court costs. */
const PULL = 0.9;
/** Before the gate, the tiles kept free of buildings, along the front. */
const AVENUE = [-2, 1];
/** The cost of what cannot be. */
const NONE = 1e9;
/** The longest way laid toward the flag, and how near it must come to be worth laying. */
const SPUR = 10, NEARER = 3;

export function researchGrow(age: number, ask: GrowAsk, family: Family = RESEARCH): GrowAnswer {
  const { kinds: KINDS, manners } = family, courtKind = family.courts[age], coreKind = coreOf(age);
  const cellsOf = (s: Pick<Stamp, "kind" | "x" | "y" | "turn">) => tilesUnder(KINDS, s), doorsOf = (s: Pick<Stamp, "kind" | "x" | "y" | "turn">, side = 0) => sideOf(KINDS, s, side);
  const middle = (s: Stamp): Spot => {
    const c = cellsOf(s);
    return { x: (c[0].x + c[c.length - 1].x) / 2, y: (c[0].y + c[c.length - 1].y) / 2 };
  };
  /** Halls of one row: of the same kind, or of kinds that join. */
  const row = (kind: string) => KINDS[kind]?.join ?? kind;
  const names = [...ask.from?.names ?? []], kept: GrowCell[] = [...ask.from?.grown ?? []], stamps: Stamp[] = [];
  const nameId = (n: string) => names.indexOf(n) < 0 ? names.push(n) - 1 : names.indexOf(n);
  const encode = (t: Placed): GrowCell => [t.x, t.y, nameId(t.name), t.turn, 0]; // one picture for each tile
  const blocked = new Set(ask.blocked), roads = new Set(ask.roads ?? []);
  /** The widened stretches of way (`GrowKind.way`): grown ground tiles, with the age of their paving. */
  const wide = new Map(kept.flatMap(([x, y, n]) => { const m = names[n].match(/^Ground(\d)/); return m ? [[key(x, y), +m[1]] as [string, number]] : []; }));
  /** The planted squares (wayPieces.ts): nobody walks or builds there. */
  const beds = new Set(kept.flatMap(([x, y, n]) => /^Plants\d/.test(names[n]) ? [key(x, y)] : []));
  const free = (x: number, y: number) => Math.max(Math.abs(x), Math.abs(y)) < ask.reach && !blocked.has(key(x, y)) && !roads.has(key(x, y));

  // what stands already
  const earth = new Earth(ask), ups = new Map<string, number>(kept.map(([x, y], i) => [key(x, y), ask.from?.relief?.[i] ?? 0]));
  const atStart = () => {
    const f = new Fixed();
    f.set("0,0", 0);
    return f;
  };
  const layers = new Map([...Object.keys(KINDS), courtKind, coreKind].map((k) => [cap(k), k]));
  for (const [x, y, n, turn] of kept) {
    const m = names[n].match(/^([A-Z][a-z]+\d?)(Lone|[ABC])(\d*)$/), kind = m && layers.get(m[1]);
    if (kind && !+(m[3] || 0)) stamps.push({ kind, x, y, turn, look: m[2], up: ups.get(key(x, y))! });
  }
  // what it starts with: the core, or the court a quarter of before already stands about
  const big = !stamps.some((s) => s.kind === coreKind) && stamps.some((s) => s.kind === courtKind), startKind = big ? courtKind : coreKind;
  /** The rectangle of the start seen from the gate, the lines of the walk round it, and its middle (half a tile off an even side: only for distances). */
  const { w, d } = sizeOf(KINDS, big ? "" : coreKind), u0 = LANE_U - Math.floor((w - 1) / 2), u1 = u0 + w - 1, v0 = START_V, v1 = v0 + d - 1;
  const MID: Spot = { x: (u0 + u1) / 2, y: (v0 + v1) / 2 }, span = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const us = span(u0 - 1, u1 + 1), vs = span(v0 - 1, v1 + 1), frame = us.flatMap((u) => vs.map((v): Spot => ({ x: u, y: v })));
  let side = stamps.find((s) => s.kind === startKind);
  const front = side?.turn ?? frontOf();
  const [fx, fy] = SIDES[front], [sx, sy] = SIDES[(front + 1) % 4];
  /** Local places: u along the front, v from the gate inward. */
  const at = (u: number, v: number): Spot => ({ x: u * sx - v * fx, y: u * sy - v * fy });
  const local = (p: Spot) => ({ u: p.x * sx + p.y * sy, v: -(p.x * fx + p.y * fy) });
  const court = at(MID.x, MID.y);
  // the flag gives a direction past the reach; the start is only a gate and a court
  const flag = ask.from && ask.flag && (() => {
    const [dx, dy] = [ask.flag[0] - court.x, ask.flag[1] - court.y], far = Math.hypot(dx, dy), f = Math.min(1, ask.reach / (far || 1));
    return { x: court.x + dx * f, y: court.y + dy * f };
  })();
  /** The quarter lies behind its gate, but where a flag calls it before the gate, or once called it: then on both sides of an avenue (`AVENUE`) kept free to the gate. */
  const before = (!!flag && local(flag).v < 0) || stamps.some((s) => cellsOf(s).some((p) => local(p).v < 0)), first = before ? -Infinity : 0;
  const lane = new Set<string>([0, 1].map((v) => at(LANE_U, v)).map((p) => key(p.x, p.y))), ring = new Map<string, number>();
  // the sides of the ring are counted as those of the tiles: 0 front, then clockwise; a corner belongs to two
  for (const q of frame) if (q.x < u0 || q.x > u1 || q.y < v0 || q.y > v1) { const p = at(q.x, q.y); ring.set(key(p.x, p.y), 0); }

  /** The side of the building the gate is on: along the road, else toward the camera, where there is room. */
  function frontOf(): number {
    const room = (d: number) => {
      const [fx, fy] = SIDES[d], [sx, sy] = SIDES[(d + 1) % 4];
      let n = 0;
      for (const u of us) for (let v = 0; v <= v1 + 1; v++) if (!free(u * sx - v * fx, u * sy - v * fy)) n++;
      return n;
    };
    const near = (d: number) => [1, 2, 3].flatMap((v) => [-3, -2, -1, 0, 1].map((u) => [u * SIDES[(d + 1) % 4][0] + v * SIDES[d][0], u * SIDES[(d + 1) % 4][1] + v * SIDES[d][1]])).filter(([x, y]) => roads.has(key(x, y))).length;
    const camera = hash(ask.seed, 3) < 0.5 ? [0, 3, 1, 2] : [3, 0, 2, 1];
    // where the court and the walk round it can stand, then where the least earth moves
    const moved = new Map(camera.map((d) => {
      const [fx, fy] = SIDES[d], [sx, sy] = SIDES[(d + 1) % 4], cells = frame.map((q): Spot => ({ x: q.x * sx - q.y * fx, y: q.x * sy - q.y * fy }));
      return [d, earth.room(atStart()).best(cells)?.cost ?? NONE];
    }));
    return camera.sort((a, b) => +(moved.get(a) === NONE) - +(moved.get(b) === NONE) || room(a) - room(b) || near(b) - near(a) || moved.get(a)! - moved.get(b)!)[0];
  }

  if (!ask.from) {
    const c = at(u0, v0), s: Stamp = { kind: startKind, x: c.x, y: c.y, turn: front, look: "Lone", up: 0 };
    if ([...cellsOf(s), ...[...ring.keys(), ...lane].map((k) => ({ x: spot(k)[0], y: spot(k)[1] }))].some((p) => !free(p.x, p.y))) return { ok: false, why: "no_room" };
    const flat = earth.room(atStart()).best(spots([...cellsOf(s).map((p) => key(p.x, p.y)), ...ring.keys()]));
    if (!flat) return { ok: false, why: "no_room" };
    s.up = flat.up;
    kept.push(encode({ x: 0, y: 0, name: "HouseStart", turn: front })), ups.set("0,0", 0);
    stamps.push(s), kept.push(...tilesOf(s).map(encode)), raise(s);
  }

  function tilesOf(s: Stamp): Placed[] {
    const c = cellsOf(s);
    return c.map((p, i) => ({ ...p, name: `${cap(s.kind)}${s.look}${c.length > 1 ? i : ""}`, turn: s.turn }));
  }
  const inAvenue = (p: Spot) => local(p).v < 1 && local(p).u >= AVENUE[0] && local(p).u <= AVENUE[1];
  function raise(s: Stamp): void {
    for (const p of cellsOf(s)) ups.set(key(p.x, p.y), s.up);
  }
  /** The levels nothing may change any more: what stands, the tiles before the doors that never move, the walk round the court. */
  function pins(more: readonly Stamp[] = []): Fixed {
    const out = new Fixed();
    if (earth.flat) return out;
    const yard = side?.up ?? 0;
    for (const k of ring.keys()) out.set(k, yard, true);
    for (const s of [...stamps, ...more]) if (hasDoor(s)) for (const k of doorsOf(s).slice(0, 2)) if (free(...spot(k))) out.set(k, s.up, true);
    for (const [k, v] of ups) out.set(k, v);
    for (const s of more) for (const p of cellsOf(s)) out.set(key(p.x, p.y), s.up);
    return out;
  }
  const hasDoor = (s: Stamp) => s !== side && !["hall", "side", "thing"].includes(KINDS[s.kind]?.how ?? "");
  type HallDoor = NonNullable<ReturnType<typeof doorHall>> & { far: string };
  /**
   * The door of each hall among these, each on ground that can be at its level beside `fixed`, which then holds it too;
   * a passage has two. Null: one has none.
   */
  function hallDoors(all: readonly Stamp[], from: ReadonlyMap<string, string>, fixed: Fixed, walk?: ReadonlyMap<string, number>): Map<Stamp, HallDoor> | null {
    const out = new Map<Stamp, HallDoor>();
    for (const s of all) {
      if (!isHall(s)) continue;
      const p = doorHall(s, all, from, walk, (k) => earth.holds(fixed, k, s.up, true));
      if (!p) return null;
      let far = "";
      fixed.set(p.door, s.up, true);
      if (manners.everyDoor && KINDS[s.kind].between && p.part === "Line") {
        const m = middle(s), d = SIDES[(HALL_DOORS.Line + p.turn + 2) % 4], k = key(m.x + 2 * d[0], m.y + 2 * d[1]);
        if (from.has(k)) {
          if (!earth.holds(fixed, k, s.up, true)) return null;
          far = k, fixed.set(k, s.up, true);
        }
      }
      out.set(s, { ...p, far });
    }
    return out;
  }
  const solids = () => new Map([["0,0", ""], ...[...beds].map((k) => [k, "bed"] as [string, string]), ...stamps.filter((s) => KINDS[s.kind]?.how !== "side").flatMap((s, i) => cellsOf(s).map((p) => [key(p.x, p.y), `${s.kind} ${i}`] as [string, string]))]);
  const isHall = (s: Stamp) => KINDS[s.kind]?.how === "hall", isThing = (s: Stamp) => KINDS[s.kind]?.how === "thing";
  /** The halls beside a hall, by side of the map. */
  const joined = (s: Stamp, all: readonly Stamp[] = stamps) => {
    const c = middle(s);
    return [0, 1, 2, 3].filter((d) => all.some((o) => o !== s && row(o.kind) === row(s.kind) && middle(o).x === c.x + 3 * SIDES[d][0] && middle(o).y === c.y + 3 * SIDES[d][1]));
  };

  /** The ground somebody can walk to from the gate, once `more` stand too; null: something is shut in. */
  function reach(more: Stamp[] = []): Map<string, string> | null {
    const all = [...stamps, ...more], full = solids();
    for (const s of more) for (const p of cellsOf(s)) full.set(key(p.x, p.y), "+");
    const start = [...lane][0], from = new Map(full.has(start) ? [] : [[start, ""]]);
    for (const k of from.keys()) {
      for (const n of around(k)) {
        const [x, y] = spot(n), p = local({ x, y });
        if (!from.has(n) && !full.has(n) && free(x, y) && p.v >= first) from.set(n, k);
      }
    }
    const seen = (k: string) => from.has(k);
    for (const s of all) {
      if (KINDS[s.kind]?.how === "side" || s === side) continue;
      if (isHall(s)) { if (!doorHall(s, all, from)) return null; } else if (!(isThing(s) ? cellsOf(s).flatMap((p) => around(key(p.x, p.y))) : doorsOf(s).slice(0, 2)).some(seen)) return null;
    }
    if (![...ring.keys(), ...lane, ...wide.keys()].every(seen)) return null;
    return earth.flat || !more.length || hallDoors(all, from, pins(more)) ? from : null;
  }
  /** How a hall is drawn among the others, with a door that can be reached. */
  function doorHall(s: Stamp, all: readonly Stamp[], from: ReadonlyMap<string, string>, walk?: ReadonlyMap<string, number>, level: (k: string) => boolean = () => true): (ReturnType<typeof hallPart> & { door: string }) | null {
    const c = middle(s), cell = (d: number) => key(c.x + 2 * SIDES[d][0], c.y + 2 * SIDES[d][1]);
    const p = hallPart(joined(s, all), (d) => (from.has(cell(d)) && level(cell(d)) ? 0 : 100) + (d === 0 || d === 3 ? 0 : 0.5) + (walk ? (walk.get(cell(d)) ?? 0) / 4 : Math.hypot(spot(cell(d))[0] - court.x, spot(cell(d))[1] - court.y) / 10));
    const door = cell((HALL_DOORS[p.part] + p.turn) % 4);
    return from.has(door) && level(door) ? { ...p, door } : null;
  }

  /** Does the passage of this trade go into a hall whose middle is `m`: the wall is flat there, a side of the row or its gable, the passage well inside it. */
  const joins = (o: Stamp, m: Spot): boolean => {
    const k = KINDS[o.kind], [bx, by] = SIDES[(o.turn + 2) % 4], [jx, jy] = turned((k.joint ?? 0) + (k.w - 1) / 2, k.d, o.turn), at = { x: o.x + jx, y: o.y + jy };
    return Math.abs((at.x - m.x) * by) <= 0.8 && Math.abs((at.y - m.y) * bx) <= 0.8 && Math.abs((at.x - m.x) * bx + (at.y - m.y) * by + 1) < 0.1;
  };
  /** Does a hall in the middle `c` lie wholly along the back of this trade. */
  const behind = (o: Stamp, c: Spot): boolean => {
    const [bx, by] = SIDES[(o.turn + 2) % 4];
    return cellsOf(o).every((p) => (c.x - p.x) * bx + (c.y - p.y) * by >= 2);
  };
  /** Some works fork one of their rows: a T. The hall it forks at has no side left for a trade: seldom where trades lean. */
  const forks = !!manners.bends && hash(ask.seed, 23) < (manners.beside ? 0.4 : 0.9);
  /** The sides of the first hall where the row may still go on, to become a fork. */
  const wingsLeft = (): Spot[] => {
    const h = stamps.find(isHall), on = h ? joined(h) : [], c = h && middle(h);
    return !c || on.length > 2 ? [] : [0, 1, 2, 3].filter((d) => !on.includes(d)).map((d) => ({ x: c.x + 3 * SIDES[d][0], y: c.y + 3 * SIDES[d][1] })).filter((p) => { const q = local(p); return free(p.x, p.y) && Math.max(u0 - q.u, q.u - u1, v0 - q.v, q.v - v1) > 2; });
  };
  /** The best place of one more `kind`. */
  function place(kind: string, n: number, group: readonly Stamp[] = []): Stamp | null {
    const k = KINDS[kind], full = solids(), thing = k.how === "thing";
    const variant = Math.floor(3 * hash(ask.seed, n, 9));
    const things = new Set([...beds, ...stamps.filter(isThing).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y)))]);
    const halls = new Map(stamps.filter(isHall).flatMap((s) => cellsOf(s).map((p) => [key(p.x, p.y), s] as const)));
    const doors = new Set(stamps.flatMap((s) => isHall(s) ? row(s.kind) === row(kind) || (manners.lean && k.joint !== undefined) ? [] : [0, 1, 2, 3].flatMap((d) => doorsOf(s, d).slice(0, 1)) : isThing(s) ? [] : doorsOf(s).slice(0, 2)));
    const found: { s: Stamp; cost: number }[] = [], span = ask.reach;
    // the ground the fence goes round: what makes it larger costs
    const xs = [...full.keys(), ...ring.keys()].map(spot), box = [Math.min(...xs.map((c) => c[0])), Math.min(...xs.map((c) => c[1])), Math.max(...xs.map((c) => c[0])), Math.max(...xs.map((c) => c[1]))], area = (box[2] - box[0] + 1) * (box[3] - box[1] + 1);
    const room = earth.room(pins()), spread = wayRoom(), level = (s: Stamp, cells: readonly Spot[], at?: number) => room.best(cells, hasDoor(s) ? doorsOf(s).slice(0, 2).filter((k) => free(...spot(k))) : [], at);
    const wings = forks ? wingsLeft() : [], same = stamps.filter((s) => row(s.kind) === row(kind)), look = LOOKS[(variant + group.length) % 3];
    for (let x = -span; x <= span; x++) {
      for (let y = -span; y <= span; y++) {
        for (let turn = 0; turn < (k.how === "hall" ? 1 : 4); turn++) {
          const s: Stamp = { kind, x, y, turn, look: thing ? look : "Lone", up: 0 }, cells = cellsOf(s);
          if (cells.some((p) => !free(p.x, p.y) || full.has(key(p.x, p.y)) || wide.has(key(p.x, p.y)) || ring.has(key(p.x, p.y)) || lane.has(key(p.x, p.y)) || doors.has(key(p.x, p.y)) || local(p).v < (thing ? first : before ? -Infinity : 1) || (before && inAvenue(p)))) continue;
          const c = middle(s), l = local(c), far = Math.max(Math.abs(l.u - MID.x), Math.abs(l.v - MID.y));
          const [dx, dy] = SIDES[turn], facing = (court.x - c.x) * dx + (court.y - c.y) * dy, aside = Math.abs((court.x - c.x) * dy) + Math.abs((court.y - c.y) * dx);
          let cost = 0.35 * hash(ask.seed, x, y, n), joinsAt: number[] = [];
          if (flag) cost += PULL * (thing ? 0.3 : 1) * (Math.hypot(c.x - flag.x, c.y - flag.y) - Math.hypot(court.x - flag.x, court.y - flag.y));
          if (thing) {
            // beside a way, in a gap no larger thing can use
            const by = around(key(x, y)), ways = by.filter((b) => ring.has(b) || lane.has(b) || wide.has(b)).length, walls = by.filter((b) => full.has(b)).length;
            if (!ways && !walls) continue;
            if (by.some((b) => things.has(b))) continue;
            // the others of its unit: a few tiles away, along the ways, never piled up
            if (group.length) {
              const apart = Math.min(...group.map((o) => Math.max(Math.abs(o.x - x), Math.abs(o.y - y))));
              if (apart < 3) continue;
              cost += 0.8 * Math.abs(apart - 4) + (ways ? 0 : 3);
            }
            if (wings.some((p) => Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) <= 1)) continue;
            cost += (ways ? 0 : 1.5) + (walls ? 0 : 2) + Math.abs(l.u) * 0.05 + (lane.has(by[turn]) || ring.has(by[turn]) ? 0 : 1) - (l.v < 2 && Math.abs(l.u - LANE_U) === 1 ? 2 : 0) + near(s, stamps.filter(isThing)) * 0.8;
          } else {
            // one tile free all round, but for the halls it joins or leans on
            const rim = new Map<string, Stamp | undefined>(), own = new Set(cells.map((p) => key(p.x, p.y)));
            for (const p of cells) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const r = key(p.x + i, p.y + j); if (!own.has(r) && full.has(r) && !things.has(r)) rim.set(r, halls.get(r)); }
            // a row goes on along the back of the trades that lean on it, and a hall comes to a trade that still stands alone
            if (manners.beside && k.how === "hall" && rim.size) {
              for (const o of stamps) {
                if (KINDS[o.kind]?.how !== "lean" || !behind(o, c)) continue;
                const on = stamps.some((h) => isHall(h) && joins(o, middle(h)));
                if (!on && !joins(o, c)) continue;
                if (!on) cost -= 6;
                joinsAt.push(o.up);
                for (const p of cellsOf(o)) rim.delete(key(p.x, p.y));
              }
            }
            const touched = [...new Set(rim.values())];
            joinsAt = [...new Set([...joinsAt, ...touched.flatMap((o) => o ? [o.up] : [])])];
            // two rows on two levels are not joined
            if (joinsAt.length > 1) continue;
            if (rim.size) {
              if (touched.includes(undefined)) continue;
              if (k.how === "hall") {
                const links = joined(s, [...stamps, s]);
                if (!links.length || touched.some((o) => row(o!.kind) !== row(kind)) || touched.length > 3) continue;
                // no block of four, no cross, no corner to corner without a joint
                const mids = new Set([...stamps.filter((o) => row(o.kind) === row(kind)).map(middle), c].map((p) => key(p.x, p.y)));
                const near4 = (p: Spot) => SIDES.filter(([a, b]) => mids.has(key(p.x + 3 * a, p.y + 3 * b))).length;
                if ([[3, 3], [3, -3], [-3, 3], [-3, -3]].some(([a, b]) => mids.has(key(c.x + a, c.y + b)) && (mids.has(key(c.x + a, c.y)) === mids.has(key(c.x, c.y + b))))) continue;
                if (near4(c) > 2 || [...stamps.filter((o) => row(o.kind) === row(kind) && near4(middle(o)) > 3)].length) continue;
                if (touched.some((o) => !SIDES.some(([a, b]) => middle(o!).x === c.x + 3 * a && middle(o!).y === c.y + 3 * b) && ![3, 0].includes(Math.abs(middle(o!).x - c.x)))) continue;
                // a passage stays between two others, in a straight row
                const gates = [...touched.filter((o) => KINDS[o!.kind].between), ...(k.between ? [s] : [])];
                if (gates.some((g) => { const j = joined(g!, [...stamps, s]); return j.length > 2 || (j.length === 2 && (j[0] + 2) % 4 !== j[1]); })) continue;
                if (manners.varied) cost += rowCost(kind, touched[0]!, links);
                if (manners.bends) {
                  // rather a wing than a hall alone; the row turns, and here and there it forks
                  const by = touched.find((o) => links.some((d) => middle(o!).x === c.x + 3 * SIDES[d][0] && middle(o!).y === c.y + 3 * SIDES[d][1]))!, on = joined(by), fork = on.length === 2 && forks && by === stamps.find(isHall);
                  cost -= 3;
                  if (on.length) cost += fork ? -9 : links.length === 1 && on.includes(links[0]) ? (manners.beside ? 1 : 5) : -2.5;
                }
                const wing = groupSize(touched[0]!), most = manners.row + Math.floor(3 * hash(ask.seed, 21, same.length));
                if (wing >= most) cost += 6;
                cost -= 3.2 - (links.length > 1 ? 1 : 0);
                const o = links.length === 1 ? joined(touched[0]!) : [];
                if (o.length === 1 && o[0] !== links[0]) cost -= 0.9;
              } else if (k.how === "lean") {
                if (manners.lean) {
                  const [bx, by] = SIDES[(turn + 2) % 4], host = touched.find((o) => joins(s, middle(o!)));
                  // a wide one may lie along several halls of one row
                  if (!host || touched.some((o) => o !== host && !(manners.along && (middle(o!).x - middle(host).x) * bx + (middle(o!).y - middle(host).y) * by === 0))) continue;
                  // one trade at a hall leaves it sides to grow a wing from
                  const taken = stamps.filter((o) => KINDS[o.kind]?.how === "lean" && cellsOf(o).some((p) => around(key(p.x, p.y)).some((b) => halls.get(b) === host))).length;
                  cost += (manners.beside ? taken * 2.5 : taken * 4 + [7, 0, forks ? 7 : 0, 7][Math.min(3, joined(host).length)]) - manners.lean;
                } else if (touched.length > 1 || [...rim.keys()].some((r) => doorsOf(s).includes(r))) continue;
                // flat against it, not by a corner
                if ([...rim.keys()].filter((r) => around(r).some((b) => own.has(b))).length < 2) continue;
                cost -= 1.6;
              } else continue;
            }
            const w = [Math.min(box[0], ...cells.map((p) => p.x)), Math.min(box[1], ...cells.map((p) => p.y)), Math.max(box[2], ...cells.map((p) => p.x)), Math.max(box[3], ...cells.map((p) => p.y))];
            cost += ((w[2] - w[0] + 1) * (w[3] - w[1] + 1) - area) * 0.02 + far * 0.7 + (Math.abs(l.u - MID.x) + Math.abs(l.v - MID.y)) * 0.12;
            if (k.how !== "hall") cost += (facing <= 0 ? 1.4 : aside > facing * 1.2 ? 0.8 : 0) + (turn === 1 || turn === 2 ? 1.6 : 0);
            // a place is kept at the corner of a wing, for the row to fork
            if (forks && k.how !== "hall" && wings.some((p) => !(manners.beside && k.how === "lean" && !joins(s, middle(stamps.find(isHall)!)) && behind(s, p)) && cells.some((q) => Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) <= 2))) cost += 14;
            // low toward the camera, tall behind
            cost += k.tall * ((court.x - c.x) + (court.y - c.y)) * 0.075;
            // alike apart
            if (manners.loose && k.age === 1 && k.gives === "beds") cost += near(s, stamps.filter((o) => KINDS[o.kind]?.gives === "beds")) * 2.2 + (facing <= 0 ? 2 : 0);
            if (k.how !== "hall") cost += near(s, same) * 1.2;
            else if (!same.length && !big) cost += Math.max(0, OUT - far) * 2;
            else if (!rim.size && same.length) cost += 1.5 - (same.some((o) => links(o, s).length) ? 1.3 : 0);
          }
          const best = level(s, cells, joinsAt[0]);
          if (!best) continue;
          s.up = best.up, cost += best.cost;
          // the ways are free, but no longer than the size of the quarter allows
          if (spread && !thing) {
            const over = spread(k.how === "hall" ? SIDES.map(([a, b]) => key(c.x + 2 * a, c.y + 2 * b)) : doorsOf(s).slice(0, 2));
            if (over === null) continue;
            cost += over;
          }
          // the houses line up along the ways of the little squares and the wide ones
          if (!thing && k.how !== "hall" && doorsOf(s).slice(0, 2).some((d) => wide.has(d))) cost -= 2.5;
          found.push({ s, cost });
        }
      }
    }
    found.sort((a, b) => a.cost - b.cost);
    return found.find(({ s }) => reach([s]))?.s ?? null;
  }
  /** What a door costs for the way to it: nothing within the allowance of the size the quarter has. Null: past that of its full size. */
  function wayRoom(): ((doors: readonly string[]) => number | null) | null {
    if (!ask.ways) return null;
    const ground = reach();
    if (!ground) return null;
    const laid = (ask.from?.closed ?? []).filter((c) => names[c[2]].startsWith("Ground")).map((c) => key(c[0], c[1])).filter((k) => ground.has(k));
    const used = laid.filter((k) => !ring.has(k) && !lane.has(k) && !wide.has(k)).length, steps = stepsFrom([...ring.keys(), ...lane, ...wide.keys(), ...laid], ground), { now, most } = ask.ways;
    return (doors) => {
      const more = Math.min(...doors.map((d) => steps.get(d) ?? Infinity));
      if (more === Infinity) return 0; // `reach` says whether somebody can come
      return more > FAR && used + more > most ? null : Math.max(0, used + more - now) * 0.5 * (more > 2 ? 1 : 0);
    };
  }
  /** One more house on a row: after a passage the row goes on beyond it; no two alike side by side, no long straight row. */
  function rowCost(kind: string, by: Stamp, links: readonly number[]): number {
    const past = joined(by), gate = KINDS[by.kind].between;
    let cost = !KINDS[kind].between && by.kind === kind ? 0.9 : 0;
    if (gate && past.length === 1) cost += past[0] === links[0] ? -7 : 5;
    if (links.length === 1 && past.includes(links[0]) && !gate) cost += KINDS[kind].between ? -0.8 : 1.4;
    return cost;
  }
  /** 1: beside one of these, 0: far from all. */
  function near(s: Stamp, all: readonly Stamp[]): number {
    const c = middle(s);
    return Math.max(0, ...all.map((o) => Math.max(0, 1 - Math.hypot(middle(o).x - c.x, middle(o).y - c.y) / 9)));
  }
  function groupSize(s: Stamp): number {
    const seen = new Set([s]);
    for (const a of seen) for (const d of joined(a)) { const o = stamps.find((o) => row(o.kind) === row(a.kind) && middle(o).x === middle(a).x + 3 * SIDES[d][0] && middle(o).y === middle(a).y + 3 * SIDES[d][1]); if (o) seen.add(o); }
    return seen.size;
  }
  /** The cells between the middles of two halls that face each other over a gap of one to three tiles. */
  function links(a: Stamp, b: Stamp): Spot[] {
    const p = middle(a), q = middle(b), dx = q.x - p.x, dy = q.y - p.y, n = Math.abs(dx + dy);
    if ((dx && dy) || n < 4 || n > 6) return [];
    return Array.from({ length: n - 3 }, (_, i) => ({ x: p.x + Math.sign(dx) * (i + 2), y: p.y + Math.sign(dy) * (i + 2) }));
  }
  /** The steps to each cell of `ground` from the nearest of these. */
  function stepsFrom(start: Iterable<string>, ground: ReadonlyMap<string, string>): Map<string, number> {
    const steps = new Map([...start].map((k) => [k, 0]));
    for (const [k, n] of steps) for (const b of around(k)) if (!steps.has(b) && ground.has(b)) steps.set(b, n + 1);
    return steps;
  }
  /** A worn way to a door: it wanders a little instead of turning square. None to a door far round the back. */
  function wind(g: { doors: string[]; age: number; far?: boolean }, ground: ReadonlyMap<string, string>, way: Map<string, number>, linked: ReadonlySet<string>): void {
    const cost = new Map([...way.keys()].map((k) => [k, 0])), back = new Map<string, string>(), todo = new Set(cost.keys()), goal = g.doors[0];
    while (todo.size) {
      let k = "", low = Infinity;
      for (const t of todo) if (cost.get(t)! < low) low = cost.get(t)!, k = t;
      todo.delete(k);
      if (k === goal) break;
      for (const n of around(k)) {
        if (!ground.has(n)) continue;
        // straight on costs a little more than a bend, so that a slant goes in small steps
        const b = back.get(k), on = b && spot(b)[0] + spot(n)[0] === 2 * spot(k)[0] && spot(b)[1] + spot(n)[1] === 2 * spot(k)[1];
        const c = low + 1 + (on ? 0.25 : 0) + 0.5 * hash(ask.seed, ...spot(n), 41);
        if (c < (cost.get(n) ?? Infinity)) cost.set(n, c), back.set(n, k), todo.add(n);
      }
    }
    const path: string[] = [];
    for (let k = goal; back.has(k); k = back.get(k)!) path.push(k);
    if (manners.everyDoor || g.far || path.length <= (manners.trails ? 18 : FAR)) for (const k of path) if (!linked.has(k)) way.set(k, g.age);
  }
  /** A way toward the flag, over ground still free, for what grows next to stand along. */
  function spur(way: Map<string, number>, ground: ReadonlyMap<string, string>, linked: ReadonlySet<string>): void {
    const steps = stepsFrom(way.keys(), ground), far = (k: string) => Math.hypot(spot(k)[0] - flag!.x, spot(k)[1] - flag!.y);
    const most = Math.min(SPUR, (ask.ways?.now ?? Infinity) - [...way.keys()].filter((k) => !ring.has(k)).length);
    const nearest = Math.min(...[...way.keys()].map(far));
    const end = [...steps].filter(([k, n]) => n > 0 && n <= most && !linked.has(k) && local({ x: spot(k)[0], y: spot(k)[1] }).v > first).map(([k, n]) => ({ k, worth: nearest - far(k) - n * 0.15 })).sort((a, b) => b.worth - a.worth)[0];
    if (end && end.worth >= NEARER) wind({ doors: [end.k], age, far: true }, ground, way, linked);
  }
  /** Trails leave out what of the walk leads nowhere, about a court one crosses. About a core the walk is whole. */
  const trails = !!manners.trails && big;
  /** Ways that lead nowhere go: an end that is no door, no thing and not the way in. */
  function prune(way: Map<string, number>, goals: readonly { doors: string[] }[], linked: ReadonlySet<string>): void {
    const keep = new Set([...goals.flatMap((g) => g.doors), ...lane, ...wide.keys(), ...(trails ? [] : ring.keys()), ...(manners.trails ? [] : stamps.filter(isThing).flatMap((s) => around(key(s.x, s.y))))]), square = new Set(trails ? stamps.filter((s) => s === side).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y))) : []);
    for (const k of way.keys()) for (let e = k; e && !keep.has(e) && way.has(e) && (trails || !ring.has(e));) {
      const on = around(e).filter((n) => way.has(n) || square.has(n) || ((manners.trails || manners.everyDoor) && linked.has(n)));
      if (on.length > 1) break;
      way.delete(e), e = on[0] ?? "";
    }
  }
  /** The next side of the ring to cover: never the front, those far from the camera first. */
  function coverSide(kind: string): Stamp[] | null {
    const had = new Set(stamps.filter((s) => KINDS[s.kind]?.how === "side").map((s) => key(s.x, s.y)));
    // the walk behind the start, then on its two sides, each run one way round
    const sides = [2, 1, 3].map((q) => {
      const run = q === 2 ? [...us].reverse().map((u) => at(u, v1 + 1)) : (q === 1 ? vs : [...vs].reverse()).map((v) => at(q === 1 ? u1 + 1 : u0 - 1, v));
      return { d: (front + q) % 4, cells: run };
    }).filter((s) => s.cells.slice(1, -1).some((p) => !had.has(key(p.x, p.y))));
    const best = sides.sort((a, b) => (SIDES[b.d][0] + SIDES[b.d][1]) - (SIDES[a.d][0] + SIDES[a.d][1]))[0];
    return best ? best.cells.filter((p) => !had.has(key(p.x, p.y))).map((p) => ({ kind, ...p, turn: (best.d + 1) % 2, look: "Lone", up: side!.up })) : null;
  }

  /**
   * A free piece of way (wayPieces.ts): a stretch made two tiles wide, or a little square with a way on each side.
   * What it paves is kept; the square holds a small thing or two, or plants. False: there is no room for one.
   */
  function addPiece(how: "wide" | "plaza", long: number, n: number, put: (t: Placed) => void): void {
    const ground = reach();
    if (!ground) return;
    const shut = ask.from?.closed ?? [], full = solids();
    const ways = new Set([...ring.keys(), ...lane, ...wide.keys(), ...shut.filter((c) => names[c[2]].startsWith("Ground")).map((c) => key(c[0], c[1]))].filter((k) => ground.has(k)));
    const upOf = new Map(shut.map((c, i) => [key(c[0], c[1]), ask.from?.relief?.[(ask.from?.grown.length ?? 0) + i] ?? 0]));
    for (const [k, v] of ups) upOf.set(k, v);
    const held = pins(), at0 = (k: string) => upOf.get(k) ?? 0, things0 = new Set([...beds, ...stamps.filter(isThing).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y)))]);
    const open = (k: string, from: string) => ground.has(k) && free(...spot(k)) && local({ x: spot(k)[0], y: spot(k)[1] }).v >= first && !full.has(k) && !wide.has(k) && !lane.has(k) && !ring.has(k) && (how === "plaza" || !ways.has(k)) && (earth.flat || earth.holds(held, k, at0(from), true));
    const piece = findPiece(how, {
      ways,
      along: (k, first) => !wide.has(k) && (earth.flat || (at0(k) === at0(first) && earth.holds(held, k, at0(first), true))),
      open,
      // a square must not cut the quarter in two
      keeps: (p) => how !== "plaza" || (() => {
        for (const k of p.strip) full.set(k, "+"), beds.add(k);
        const good = !!reach();
        for (const k of p.strip) full.delete(k), beds.delete(k);
        return good;
      })(),
      // between what stands and ground still free, near the court, away from the other pieces
      worth: (p, first) => {
        const c = middleOf([...p.strip, ...p.side]), [behind, ahead] = flanks(p);
        const built = (l: string[]) => l.filter((k) => [k, ...nextTo(k)].some((m) => full.has(m) && !things0.has(m))).length;
        const near = freshOf(p).some((k) => nextTo(k).some((m) => wide.has(m) && !p.stretch.includes(m)));
        // ground that was not paved yet is better: the piece adds something
        const fresh = freshOf(p).filter((k) => !ways.has(k)).length;
        return (how === "plaza" ? 1.2 * built(behind) - 0.6 * built(ahead) + 0.8 * fresh : p.side.length) - (near ? 3 : 0) - 0.15 * Math.hypot(c.x - court.x, c.y - court.y);
      },
    }, long, (...m) => hash(ask.seed, n, ...m));
    if (!piece) return;
    const up = at0(piece.stretch[0]);
    const lay = (k: string, paving: number) => {
      const [x, y] = spot(k);
      wide.set(k, paving), ups.set(k, up), put({ x, y, name: `Ground${paving}SingleA`, turn: 0 });
    };
    // the square: a thing or two where its age has some, else paving of an older one
    const thing = Object.keys(KINDS).filter((k) => KINDS[k].how === "thing" && /^thing\d/.test(k) && KINDS[k].age <= age).sort((a, b) => KINDS[b].age - KINDS[a].age)[0];
    const size = piece.strip.length, two = size > 3 && hash(ask.seed, n, 65) < 0.6;
    const posts = piece.planted || !thing ? [] : two ? [0, size - 1] : [Math.floor(size * hash(ask.seed, n, 66))];
    piece.strip.forEach((k, i) => {
      const [x, y] = spot(k);
      if (piece.planted) beds.add(k), ups.set(k, up), put({ x, y, name: `Plants${age}${LOOKS[Math.floor(3 * hash(ask.seed, x, y, 67))]}`, turn: Math.floor(4 * hash(ask.seed, x, y, 68)) });
      else if (posts.includes(i)) {
        const s: Stamp = { kind: thing, x, y, turn: 0, look: LOOKS[Math.floor(3 * hash(ask.seed, x, y, 67))], up };
        stamps.push(s), raise(s), tilesOf(s).forEach(put);
      } else lay(k, Math.max(1, age - 2));
    });
    for (const k of [...piece.stretch, ...piece.side, ...piece.link]) lay(k, age);
  }

  side = stamps.find((s) => s.kind === startKind)!;
  const steps: { cell: GrowCell; unit: number }[] = [], done = ask.from?.done.reduce((a, d) => a + d.n, 0) ?? 0;
  ask.units.forEach((unit, i) => {
    const put = (t: Placed) => { const cell = encode(t); kept.push(cell), steps.push({ cell, unit: i }); };
    if (unit.way) return addPiece(unit.way, unit.group ?? 1, done + i, put);
    const kind = KINDS[unit.target];
    if (!kind || kind.age > age) return;
    const add = (s: Stamp) => { stamps.push(s), raise(s), tilesOf(s).forEach(put); };
    if (kind.how === "side") return (coverSide(unit.target) ?? []).forEach(add);
    // a small decoration comes several at a time: as many as find a place, at least one
    const group: Stamp[] = [];
    for (let j = 0; j < (kind.how === "thing" ? unit.group ?? 1 : 1); j++) {
      const s = place(unit.target, done + i, group);
      if (!s) break;
      group.push(s), add(s);
    }
  });
  if (ask.units.length && !steps.length) return { ok: false, why: "no_room" };

  // ---- what closes it: shapes of the halls and galleries, ways, plants, fence
  const from = reach() ?? new Map<string, string>(), full = solids(), closed: Placed[] = [];
  const near0 = (k: string) => { const p = local({ x: spot(k)[0], y: spot(k)[1] }); return Math.min(Math.abs(p.u - MID.x), Math.abs(p.v - MID.y)) < 1; };
  const way = new Map<string, number>([...ring.keys(), ...lane].filter((k) => !trails || lane.has(k) || near0(k)).map((k) => [k, age]));
  const roofs = new Map(stamps.filter((s) => KINDS[s.kind]?.how === "side").map((s) => [key(s.x, s.y), s]));
  for (const [k, s] of roofs) {
    way.delete(k);
    const open = [0, 1, 2, 3].filter((d) => roofs.has(around(k)[d])), corner = open.find((d) => open.includes((d + 1) % 4));
    // Line goes along y; Turn at turn 0 goes on toward E and S
    if (corner !== undefined) closed.push({ x: s.x, y: s.y, name: `${cap(s.kind)}Turn`, turn: (corner + 3) % 4 });
    else if (open.length && open[0] % 2 !== s.turn % 2) closed.push({ x: s.x, y: s.y, name: `${cap(s.kind)}Lone`, turn: open[0] % 2 });
  }
  // the doors, then the covered links between halls
  let fixed = pins();
  const walk = manners.winding ? stepsFrom(way.keys(), from) : undefined;
  let opens = hallDoors(stamps, from, fixed, walk);
  if (!opens) fixed = pins(), opens = hallDoors(stamps, from, fixed);
  const halls = stamps.filter(isHall), linked = new Set<string>();
  for (const [i, a] of halls.entries()) {
    for (const b of halls.slice(i + 1)) {
      const cells = links(a, b), of = Math.max(KINDS[a.kind].age, KINDS[b.kind].age);
      if (!cells.length || cells.some(({ x, y }) => [full, way, roofs, linked].some((m) => m.has(key(x, y))) || !from.has(key(x, y))) || a.up !== b.up || cells.some((c) => !earth.holds(fixed, key(c.x, c.y), a.up))) continue;
      for (const c of cells) fixed.set(key(c.x, c.y), a.up), linked.add(key(c.x, c.y)), closed.push({ ...c, name: `Gallery${of}Lone`, turn: middle(a).x === middle(b).x ? 0 : 1 });
    }
  }
  for (const [k, paving] of wide) way.set(k, paving);
  const covered = (k: string) => roofs.has(k) || linked.has(k);
  const goals: { doors: string[]; age: number; far?: boolean }[] = [];
  for (const s of stamps) {
    const k = KINDS[s.kind];
    if (!k || s === side || k.how === "side" || k.how === "thing") continue;
    if (k.how !== "hall") { goals.push({ doors: doorsOf(s).slice(0, 2).filter((d) => from.has(d)).slice(0, 1), age: k.age }); continue; }
    const p = opens?.get(s) ?? { ...hallPart(joined(s), () => 0), door: "", far: "" };
    if (p.door) goals.push({ doors: [p.door], age: k.age });
    if (p.far) goals.push({ doors: [p.far], age: k.age });
    if (p.part === "Lone" && !p.turn) continue;
    const c = middle(s), [a, b] = turned(-1, -1, p.turn);
    closed.push(...cellsOf({ ...s, x: c.x + a, y: c.y + b, turn: p.turn }).map((q, i) => ({ ...q, name: `${cap(s.kind)}${p.part}${i}`, turn: p.turn })));
  }
  if (manners.everyDoor) for (const l of linked) if (!around(l).some((n) => goals.some((g) => g.doors[0] === n && linked.has(n)))) goals.push({ doors: [l], age });
  // the ways, the near doors first, each from the nearest way there is
  goals.sort((a, b) => Math.hypot(spot(a.doors[0] ?? "0,0")[0] - court.x, spot(a.doors[0] ?? "0,0")[1] - court.y) - Math.hypot(spot(b.doors[0] ?? "0,0")[0] - court.x, spot(b.doors[0] ?? "0,0")[1] - court.y));
  for (const g of goals) {
    if (!g.doors.length) continue;
    if (manners.winding) {
      wind(g, from, way, linked);
      continue;
    }
    const back = new Map<string, string>([...way.keys(), ...roofs.keys()].map((k) => [k, ""]));
    for (const k of back.keys()) { if (g.doors.includes(k)) break; for (const n of around(k)) if (!back.has(n) && from.has(n)) back.set(n, k); }
    for (let k = g.doors[0]; k && !way.has(k) && !roofs.has(k); k = back.get(k) ?? "") if (!linked.has(k)) way.set(k, g.age);
  }
  // a widened stretch the ways went away from is joined to them again
  const joinedUp = new Set<string>();
  for (const start of wide.keys()) {
    if (joinedUp.has(start)) continue;
    const stretch = new Set([start]);
    for (const k of stretch) for (const n of around(k)) if (wide.has(n)) stretch.add(n);
    for (const k of stretch) joinedUp.add(k);
    if ([...stretch].some((k) => way.has(k) || around(k).some((n) => way.has(n)))) continue;
    const near = [...stretch].find((k) => from.has(k));
    if (!near) continue;
    if (manners.winding) wind({ doors: [near], age, far: true }, from, way, linked);
    else for (let k = near; k && !way.has(k) && !roofs.has(k); k = from.get(k) ?? "") way.set(k, age);
  }
  for (const [k, paving] of wide) way.set(k, paving);
  if (manners.winding) prune(way, goals, linked);
  if (flag) spur(way, from, linked);
  // a way widens here and there, by the doors and near the court
  if (manners.trails) {
    const doors = new Set(goals.flatMap((g) => g.doors)), laid = [...way.keys()].filter((k) => !lane.has(k));
    for (const k of laid) {
      const on = around(k).filter((n) => way.has(n));
      if (hash(ask.seed, ...spot(k), 51) > (doors.has(k) ? 0.75 : on.length > 2 ? 0.6 : 0.16)) continue;
      const beside = around(k).find((n) => from.has(n) && !way.has(n) && !linked.has(n) && !full.has(n) && around(n).filter((b) => way.has(b)).length > 1) ?? "";
      if (beside) way.set(beside, way.get(k)!);
    }
  }
  const ageAt = (x: number, y: number) => {
    let best = age, d = Infinity;
    for (const s of stamps) if (KINDS[s.kind] && s !== side && !isThing(s)) for (const p of cellsOf(s)) { const e = Math.abs(p.x - x) + Math.abs(p.y - y); if (e < d) d = e, best = KINDS[s.kind].age; }
    return best;
  };
  // a gap between walls and ways is paved too; the way in goes on to the road
  const step = at(LANE_U, -1), out = key(step.x, step.y);
  if (!blocked.has(out) && !roads.has(out) && (!manners.trails || around(out).some((n) => roads.has(n)))) way.set(out, age);
  const inner = new Set([...full.keys(), ...way.keys(), ...roofs.keys(), ...linked]), can = (k: string) => free(...spot(k)) && local({ x: spot(k)[0], y: spot(k)[1] }).v >= first;
  for (const k of [...inner]) for (const n of around(k)) if (!inner.has(n) && can(n) && around(n).every((b) => inner.has(b))) way.set(n, ageAt(...spot(n))), inner.add(n);
  // the ground about it: one tile, what is shut in, and the trees a little farther
  const about = new Set<string>(), round = (k: string) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => key(spot(k)[0] + i, spot(k)[1] + j)));
  for (const k of inner) for (const n of round(k)) if (!inner.has(n) && can(n)) about.add(n);
  const box = [...inner, ...about].map(spot), x0 = Math.min(...box.map((c) => c[0])) - 1, x1 = Math.max(...box.map((c) => c[0])) + 1, y0 = Math.min(...box.map((c) => c[1])) - 1, y1 = Math.max(...box.map((c) => c[1])) + 1, outside = new Set([key(x0, y0)]);
  for (const k of outside) for (const n of around(k)) { const [x, y] = spot(n); if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && !inner.has(n) && !about.has(n)) outside.add(n); }
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = key(x, y); if (!outside.has(k) && !inner.has(k) && can(k)) about.add(k); }
  // nothing grows on the walk to a thing
  const clear = new Set<string>(), trees: Spot[] = [], plants = new Map<string, string>(), pick = (k: string, n: number) => hash(ask.seed, ...spot(k), n);
  for (const s of stamps.filter(isThing)) {
    const by = around(key(s.x, s.y));
    if (!by.some((n) => way.has(n) || covered(n))) for (let k = by.find((n) => from.has(n)) ?? ""; k && !way.has(k) && !covered(k); k = from.get(k) ?? "") clear.add(k);
  }
  for (const k of new Set([...about].flatMap(round))) {
    const [x, y] = spot(k);
    if (clear.has(k) || !can(k) || round(k).some((n) => inner.has(n)) || pick(k, 31) > manners.trees || trees.some((t) => Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) < 3)) continue;
    trees.push({ x, y }), about.add(k), plants.set(k, `Grove${LOOKS[Math.floor(3 * pick(k, 32))]}`);
  }
  for (const k of about) {
    if (plants.has(k) || clear.has(k) || !around(k).some((n) => inner.has(n)) || pick(k, 31) > 0.46) continue;
    plants.set(k, `Plants${ageAt(...spot(k))}${LOOKS[Math.floor(3 * pick(k, 32))]}`);
  }
  for (const k of about) {
    const [x, y] = spot(k), name = plants.get(k) ?? "Grass";
    closed.push({ x, y, name, turn: name.startsWith("P") ? Math.max(0, around(k).findIndex((n) => way.has(n))) : Math.floor(4 * pick(k, 33)) });
  }
  /** The ground of every tile: what is fixed, and between it as near the land as whole levels go. */
  function levels(): Levels {
    const tiles = new Set([...kept.map(([x, y]) => key(x, y)), ...closed.map((c) => key(c.x, c.y)), ...way.keys()]);
    const held = new Fixed();
    for (const [k, v] of fixed.all) if (tiles.has(k)) held.set(k, v);
    // the way in meets the road it comes to
    const road = tiles.has(out) && around(out).filter((k) => roads.has(k)).map((k) => earth.at(...spot(k))).find((v) => v !== undefined);
    if (typeof road === "number") {
      const want = [0, 1, -1, -2].map((d) => road + d).find((v) => earth.holds(held, out, v));
      if (want !== undefined && !held.all.has(out)) held.set(out, want);
    }
    return earth.lay(tiles, held.all, halves(new Set(way.keys())));
  }
  let ground = levels();
  if (!earth.flat) {
    // where the two halves of a way cannot be level, it is one tile wide
    const court0 = stamps.filter((s) => s === side && big).flatMap((s) => cellsOf(s).map((p) => key(p.x, p.y)));
    const reached = () => {
      const on = new Set([...lane].slice(0, 1)), walk = new Set([...way.keys(), ...roofs.keys(), ...linked, ...court0]);
      for (const k of on) for (const n of around(k)) if (walk.has(n)) on.add(n);
      return goals.filter((g) => g.doors.some((d) => on.has(d))).length;
    };
    /** Takes a tile of the way off, unless something needs it. */
    const narrow = (k: string): boolean => {
      if (fixed.all.has(k) || lane.has(k) || k === out) return false;
      const was = way.get(k)!, all = reached();
      way.delete(k);
      if (reached() < all) return way.set(k, was), false;
      return inner.delete(k), closed.push({ x: spot(k)[0], y: spot(k)[1], name: "Grass", turn: Math.floor(4 * pick(k, 33)) }), true;
    };
    // each tile that goes moves the ground about it: looked at again
    for (let again = 0, gone = true; again < 4 && gone; again++) {
      if (again) ground = levels();
      gone = false;
      for (const pair of halves(new Set(way.keys()))) {
        if (ground.get(pair[0]) === ground.get(pair[1]) || !pair.every((k) => way.has(k))) continue;
        // one of the two, else one of those beside them
        const beside = pair.flatMap((k) => around(k).filter((n) => way.has(n) && !pair.includes(n) && around(n).some((m) => way.has(m) && !pair.includes(m) && around(m).some((q) => q !== k && pair.includes(q)))));
        if ([...pair, ...beside].some(narrow)) gone = true;
      }
    }
    ground = levels();
  }
  const posts = new Set(stamps.filter(isThing).map((s) => key(s.x, s.y)));
  for (const [k, a] of way) {
    const [x, y] = spot(k), { shape, turn } = groundShape([0, 1, 2, 3].filter((d) => k === out && d === front || inner.has(around(k)[d]) && !posts.has(around(k)[d])));
    closed.push({ x, y, name: `Ground${a}${shape}${LOOKS[Math.floor(3 * pick(k, 34))]}`, turn });
  }
  const shown = closed.map(encode);
  if (earth.flat) return { ok: true, names, grown: kept, closed: shown, steps, unresolved: 0, ...(!ask.from ? { gate: front } : {}) };
  const relief = [...kept, ...shown].map(([x, y]) => ground.get(key(x, y)) ?? 0);
  return { ok: true, names, grown: kept, closed: shown, steps, unresolved: 0, relief, ...(!ask.from ? { gate: front } : {}) };
}
