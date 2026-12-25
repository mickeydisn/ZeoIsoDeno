/**
 * A dense storage (a graph with a path tile and `blockGap: 0`): ONE massive body and a small forecourt before it, on
 * the side of the road. Nothing is drawn by the solver.
 *
 *   body       the block parts (reserve, granary) joined, L, U or long rectangle: it deepens to a few rows, then
 *              widens; each unit adds `steps` pairs of tiles, every tile in a 2x2 square of its part when it can
 *   forecourt  the rows before the body: the things of one tile and the relay against it, one row kept to walk in
 *   fence      round the forecourt only: where the building is the edge, its walls are the fence
 *
 * A higher part keeps its own walls against a lower one (the wall goes on above the low roof); a lower one runs into
 * the higher one. What was grown stays where it is, whatever way it was laid out. Pure.
 */
import type { GrowAnswer, GrowAsk, GrowCell } from "../../../game/growTypes.ts";
import { createRng } from "../../../core/rng.ts";
import { pickVariantIndex } from "../assets/pick.ts";
import { tileLayer } from "../config/model.ts";
import type { TileDef } from "../types.ts";
import { type Placed, shapeAt, type shapesOf, type Spot } from "./blocks.ts";
import { fencePiece } from "./yard.ts";

export interface DenseKit {
  defs: Map<string, TileDef>;
  blocks: Map<string, { cell: string; shapes: ReturnType<typeof shapesOf>; signs: ReturnType<typeof shapesOf> }>;
  lane?: string;
}

/** N, E, S, W. */
const SIDES: readonly [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const ROUND: readonly [number, number][] = [...SIDES, [1, -1], [1, 1], [-1, 1], [-1, -1]];
/** The parts that make the body, from the low one to the high one. */
const BODY = ["reserve", "granary"];
/** The column the way goes in by, beside the keeper's booth on the start tile. */
const LANE_U = -1;
const YARD = "YardIn";
const key = (x: number, y: number) => `${x},${y}`;
const spot = (k: string): [number, number] => k.split(",").map(Number) as [number, number];

/** The side the forecourt is on: as the gate stands, else a road, else the camera's. */
function frontOf(ask: GrowAsk, tried: (d: number) => boolean): number {
  const gate = ask.from?.closed?.find((c) => ask.from!.names[c[2]] === "FenceGate");
  if (gate) return (gate[3] + 2) % 4;
  const roads = (ask.roads ?? []).map(spot);
  const near = (d: number) => roads.filter(([x, y]) => x * SIDES[d][0] + y * SIDES[d][1] > 0 && Math.abs(x * SIDES[d][1] - y * SIDES[d][0]) <= 3).length;
  return [0, 3, 1, 2].sort((a, b) => near(b) - near(a)).find(tried) ?? 0;
}

export function denseGrow(kit: DenseKit, ask: GrowAsk, isBlocked: (x: number, y: number) => boolean): GrowAnswer {
  const random = createRng(ask.seed ^ 0x51ab);
  const names = ask.from ? [...ask.from.names] : [...kit.defs.keys()];
  const layerOf = (name: string) => kit.defs.has(name) ? tileLayer(kit.defs.get(name)!) : "";
  const encode = (t: Placed): GrowCell => {
    let i = names.indexOf(t.name);
    if (i < 0) i = names.push(t.name) - 1;
    const def = kit.defs.get(t.name);
    return [t.x, t.y, i, t.turn, def ? pickVariantIndex(def, { seed: ask.seed, x: t.x, y: t.y }) : -1];
  };
  const grown: Placed[] = ask.from
    ? ask.from.grown.map(([x, y, n, turn]) => ({ x, y, name: names[n], turn }))
    : [{ x: 0, y: 0, name: [...kit.defs].find(([, d]) => tileLayer(d) === "H")![0], turn: 0 }];
  const taken = new Map(grown.filter((t) => layerOf(t.name) !== "0").map((t) => [key(t.x, t.y), layerOf(t.name)]));
  const free = (x: number, y: number) => !taken.has(key(x, y)) && !isBlocked(x, y);
  const first = { x: 0, y: 0 };
  /** Room for a first block behind the start, on side d's far side. */
  const room = (d: number) => {
    const [fx, fy] = SIDES[d], [sx, sy] = SIDES[(d + 1) % 4];
    return [1, 2].every((v) => [-1, 0].every((u) => free(first.x + u * sx - v * fx, first.y + u * sy - v * fy)));
  };
  const front = frontOf(ask, room);
  if (!ask.from && !room(front)) return { ok: false, why: "no_room" };
  const [fx, fy] = SIDES[front], [sx, sy] = SIDES[(front + 1) % 4];
  /** Local places: u along the front, v behind it (0 and less: the forecourt). */
  const at = (u: number, v: number): Spot => ({ x: u * sx - v * fx, y: u * sy - v * fy });
  const local = (x: number, y: number) => ({ u: x * sx + y * sy, v: -(x * fx + y * fy) });
  const body = () => [...taken].filter(([, l]) => BODY.includes(l)).map(([k]) => spot(k));
  const width = () => {
    // and as wide as what already stands before it
    const us = [LANE_U, 0, 1, ...[...taken.keys()].map((k) => local(...spot(k)).u)];
    return [Math.min(...us), Math.max(...us)];
  };

  /** The next tiles of a body part: a pair that keeps squares, else a new square against the body. */
  function move(layer: string): Spot[] | null {
    const all = body(), n = all.length;
    const deep = Math.max(2, Math.min(5, Math.round(Math.sqrt((n + 4) / 1.35))));
    const wide = Math.max(2, Math.ceil((n + 4) / deep));
    const has = (x: number, y: number) => BODY.includes(taken.get(key(x, y)) ?? "");
    const found = new Map<string, { cells: Spot[]; v: number }>();
    const weigh = (cells: Spot[]) => {
      const mine = new Set(cells.map((c) => key(c.x, c.y)));
      let shared = 0, v = 0;
      for (const c of cells) {
        const l = local(c.x, c.y);
        if (l.v < 1) return;
        for (const [dx, dy] of SIDES) if (has(c.x + dx, c.y + dy) && !mine.has(key(c.x + dx, c.y + dy))) shared++;
        v -= 6 * Math.max(0, l.v - deep) + 5 * Math.max(0, Math.abs(l.u + 0.5) - wide / 2) + 0.4 * Math.abs(l.u + 0.5);
        // the high part to the back, the low one before it
        v += (layer === "granary" ? 0.7 : -0.7) * l.v;
      }
      if (n && !shared) return;
      v += 3 * shared - (n ? 0 : cells.reduce((a, c) => a + 2 * local(c.x, c.y).v, 0));
      const id = [...mine].sort().join(" ");
      if (!found.has(id)) found.set(id, { cells, v: v + random() * 0.8 });
    };
    const around: [number, number][] = n ? all.flatMap(([x, y]) => ROUND.map(([dx, dy]): [number, number] => [x + dx, y + dy])) : [];
    if (!n) for (let v = 1; v <= 4; v++) for (let u = -3; u <= 2; u++) around.push([at(u, v).x, at(u, v).y]);
    const squares = around.flatMap(([x, y]) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].map(([dx, dy]) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => ({ x: x + dx + i, y: y + dy + j }))));
    for (const sq of squares) {
      const add = sq.filter((c) => taken.get(key(c.x, c.y)) !== layer);
      if (add.length === 2 && add.every((c) => free(c.x, c.y))) weigh(add);
    }
    if (!found.size) for (const sq of squares) if (sq.every((c) => free(c.x, c.y))) weigh(sq);
    return [...found.values()].sort((a, b) => b.v - a.v)[0]?.cells ?? null;
  }

  /** The free places of the forecourt, nearest the body first; the way in and the walked row left out. */
  function slots(rows = [0, -2, -3, -4]): Spot[] {
    const [u0, u1] = width(), mid = (u0 + u1) / 2, out: Spot[] = [];
    for (const v of rows) {
      const us = Array.from({ length: u1 - u0 + 1 }, (_, i) => u0 + i).sort((a, b) => Math.abs(b - mid) - Math.abs(a - mid));
      for (const u of us) {
        const p = at(u, v);
        if (!(v === 0 && u === 0) && u !== LANE_U && free(p.x, p.y)) out.push(p);
      }
    }
    return out;
  }

  const steps: { cell: GrowCell; unit: number }[] = [];
  const kept: GrowCell[] = ask.from ? [...ask.from.grown] : grown.map(encode);
  ask.units.forEach((unit, i) => {
    const added: Placed[] = [];
    const put = (p: Spot, name: string, turn = 0) => {
      added.push({ x: p.x, y: p.y, name, turn });
      taken.set(key(p.x, p.y), layerOf(name));
    };
    const block = kit.blocks.get(unit.target);
    if (BODY.includes(unit.target) && block) {
      while (added.length < 2 * unit.steps) {
        const cells = move(unit.target);
        if (!cells) break;
        for (const c of cells) put(c, block.cell);
      }
    } else if (unit.target === "FP") {
      // open ground is walked: the walked row serves first; two rows full, it widens
      while (added.length < unit.steps) {
        const [u0, u1] = width();
        const p = slots([-1, 0])[0] ?? [-1, 0].flatMap((v) => [at(u1 + 1, v), at(u0 - 1, v)]).find((c) => free(c.x, c.y)) ?? slots()[0];
        if (!p) break;
        put(p, YARD, Math.floor(random() * 4));
      }
    } else if (block) {
      // the relay: two tiles side by side, its marker on one
      const open = slots(), has = new Set(open.map((p) => key(p.x, p.y)));
      const a = open.find((p) => has.has(key(p.x + sx, p.y + sy)));
      const sign = block.signs.get("03");
      if (a && sign) put(a, sign.name, sign.turn), put({ x: a.x + sx, y: a.y + sy }, block.cell);
    } else {
      const name = [...kit.defs].find(([, d]) => tileLayer(d) === unit.target)?.[0];
      const p = slots()[0];
      if (name && p) put(p, name, Math.floor(random() * 4));
    }
    for (const t of added) {
      grown.push(t);
      const cell = encode(t);
      kept.push(cell);
      steps.push({ cell, unit: i });
    }
  });
  if (ask.units.length && !steps.length) return { ok: false, why: "no_room" };

  // the forecourt: a rectangle before the body, two rows at least
  const [u0, u1] = width();
  const low = Math.min(-1, ...[...taken].map(([k]) => local(...spot(k)).v));
  const yard = new Set<string>(), inner = new Set<string>();
  for (let u = u0; u <= u1; u++) {
    for (let v = low; v <= 0; v++) {
      const p = at(u, v);
      if (!isBlocked(p.x, p.y) && !BODY.includes(taken.get(key(p.x, p.y)) ?? "")) yard.add(key(p.x, p.y));
    }
  }
  for (const k of taken.keys()) inner.add(k);
  for (const k of yard) inner.add(k);
  // no hole in the ground: a cell shut in on three sides is taken in
  for (let more = true; more;) {
    more = false;
    for (const k of [...inner]) {
      const [x, y] = spot(k);
      for (const [dx, dy] of SIDES) {
        const n = key(x + dx, y + dy);
        if (inner.has(n) || isBlocked(x + dx, y + dy) || SIDES.filter(([a, b]) => inner.has(key(x + dx + a, y + dy + b))).length < 3) continue;
        inner.add(n), yard.add(n), more = true;
      }
    }
  }

  // the fence: only where the forecourt is the edge
  const ring = new Map<string, { name: string; turn: number }>();
  for (const k of yard) {
    const [x, y] = spot(k);
    for (const [dx, dy] of ROUND) {
      const n = key(x + dx, y + dy);
      if (inner.has(n) || isBlocked(x + dx, y + dy)) continue;
      const beside = SIDES.map(([a, b]) => key(x + dx + a, y + dy + b)).filter((c) => inner.has(c));
      if (beside.length && !beside.some((c) => yard.has(c))) continue;
      const piece = fencePiece(inner, n);
      if (piece) ring.set(n, piece);
    }
  }
  const wall = (p: Spot) => ring.get(key(p.x, p.y))?.name === "FenceWall";
  const gate = (p: Spot) => wall(p) && (ring.get(key(p.x, p.y))!.name = "FenceGate");
  // one gate in front, on the way in; a second one on a side when the front is long
  const ahead = [LANE_U, 0, LANE_U - 1, 1, 2, -3].map((u) => at(u, low - 1)).find(wall);
  if (ahead) gate(ahead);
  if (u1 - u0 >= 5 || !ahead) gate([at(u1 + 1, -1), at(u0 - 1, -1), at(u1 + 1, 0), at(u0 - 1, 0)].find(wall) ?? { x: NaN, y: NaN });
  const gates = [...ring].filter(([, t]) => t.name === "FenceGate");
  if (!gates.length) {
    const any = [...ring].find(([, t]) => t.name === "FenceWall");
    if (any) any[1].name = "FenceGate";
  }

  // the way: from the front gate up to the booth and the body
  const lane = new Set(Array.from({ length: 1 - low }, (_, i) => at(LANE_U, low + i)).map((p) => key(p.x, p.y)));
  const held = new Set(grown.filter((t) => layerOf(t.name) !== "0").map((t) => key(t.x, t.y)));
  const closed: Placed[] = [...yard].filter((k) => !held.has(k)).map((k) => {
    const [x, y] = spot(k);
    return { x, y, name: kit.lane && lane.has(k) ? kit.lane : YARD, turn: kit.lane && lane.has(k) ? 0 : (x * 7 + y * 13) & 3 };
  });
  for (const [k, t] of gates.length ? [...gates, ...[...ring].filter(([, t]) => t.name !== "FenceGate")] : ring) {
    closed.push({ x: spot(k)[0], y: spot(k)[1], ...t });
  }
  // the shapes of the body, part by part, and where its signs stand
  const parts = body().map(([x, y]) => key(x, y));
  for (const [layer, block] of kit.blocks) {
    if (!BODY.includes(layer)) continue;
    const own = new Set(parts.filter((k) => taken.get(k) === layer));
    // the low part runs into the high one; the high one keeps its walls above it
    const joined = layer === BODY[0] ? new Set(parts) : own;
    const shaped = [...own].map((k) => {
      const [x, y] = spot(k);
      return { x, y, shape: shapeAt(joined, x, y) };
    });
    // signs: the corners nearest the camera first, three tiles apart, one for so many tiles
    const signed: Spot[] = [];
    const corners = shaped.filter((t) => block.signs.has(t.shape) && /^(01|12|23|03)$/.test(t.shape))
      .sort((a, b) => Number(b.shape === "03") - Number(a.shape === "03") || a.x + a.y - b.x - b.y || a.x - b.x);
    for (const c of corners) {
      if (signed.length < Math.max(1, Math.floor(own.size / 8)) && signed.every((s) => Math.max(Math.abs(s.x - c.x), Math.abs(s.y - c.y)) >= 3)) signed.push(c);
    }
    for (const t of shaped) {
      const tile = (signed.includes(t) ? block.signs : block.shapes).get(t.shape);
      if (tile) closed.push({ x: t.x, y: t.y, ...tile });
    }
  }
  return { ok: true, names, grown: kept, closed: closed.map(encode), steps, unresolved: 0 };
}
