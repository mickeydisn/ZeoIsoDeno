/** What must hold of the ground of a quarter laid out by grow/research.ts, read from its tiles alone: for the tests. */
import type { GrowAnswer } from "../../../game/growing/types.ts";
import { halves } from "../../../game/quarters/heights.ts";
import { HALL_DOORS } from "../grow/quarters/siteKinds.ts";
import type { Family } from "../grow/quarters/siteKinds.ts";
import { around, cap, key } from "../grow/research/researchTiles.ts";
import { SLIM_PARTS } from "../grow/research/standing/slim.ts";

type Grown = Extract<GrowAnswer, { ok: true }>;
const turned = (x: number, y: number, q: number): [number, number] => {
  for (let i = 0; i < (q & 3); i++) [x, y] = [-y, x];
  return [x, y];
};

export interface Faults {
  /** Links that climb more than one level. */
  steep: string[];
  /** Buildings on two levels. */
  split: string[];
  /** Doors whose tile outside is not at their level, or that nobody comes to. */
  doors: string[];
  /** Ways two tiles wide whose halves are apart. */
  halves: string[];
}

/** `free`: ground outside the quarter somebody can walk on. */
export function faultsOf(a: Grown, family: Family, free: (x: number, y: number) => boolean = () => true): Faults {
  const out: Faults = { steep: [], split: [], doors: [], halves: [] }, cells = [...a.grown, ...a.closed];
  const at = new Map(cells.map((c, i) => [key(c[0], c[1]), a.relief?.[i] ?? 0])), top = new Map(cells.map((c) => [key(c[0], c[1]), { name: a.names[c[2]], turn: c[3] }]));
  for (const [k, v] of at) for (const n of around(k)) if (at.has(n) && Math.abs(at.get(n)! - v) > 1) out.steep.push(`${k}>${n}`);
  const kinds = new Map(Object.keys(family.kinds).map((k) => [cap(k), k])), solid = new Set<string>();
  const stamps: { kind: string; x: number; y: number; turn: number }[] = [];
  for (const [x, y, n, turn] of a.grown) {
    const m = a.names[n].match(/^([A-Z][a-z_]+\d?)(Lone|[ABC])(\d*)$/), kind = m && kinds.get(m[1]);
    if (kind && family.kinds[kind].how !== "side") solid.add(key(x, y));
    // a piece that stands on another (a stage of the rocket on its pad) has no door of its own
    if (kind && !+(m[3] || 0) && !family.kinds[kind].onto && !["hall", "side", "thing", "field", "slim"].includes(family.kinds[kind].how ?? "")) stamps.push({ kind, x, y, turn });
  }
  // the houses laid tile by tile: the tiles of their halls that hang together, open where a way goes through
  const hall = (k: string) => {
    const m = top.get(k)?.name.match(/^([A-Z][a-z_]+\d?)(End|Line|Turn|Fork|Head)(\d+)$/), kind = m && kinds.get(m[1]);
    return kind && family.kinds[kind].how === "hall" ? { part: m[2], i: family.kinds[kind].tower ? +m[3] % 9 : +m[3], turn: top.get(k)!.turn, through: !!family.kinds[kind].between && m[2] === "Line" && +m[3] > 2 && +m[3] < 6 } : null;
  };
  const houses: Set<string>[] = [], done = new Set<string>();
  for (const start of top.keys()) {
    if (done.has(start) || !hall(start)) continue;
    const house = new Set([start]);
    for (const k of house) for (const n of around(k)) if (hall(n)) house.add(n);
    for (const k of house) if (done.add(k), !hall(k)!.through) solid.add(k);
    houses.push(house);
  }
  // the slim houses: those of their tiles that hang together
  const slim = (k: string) => {
    const m = top.get(k)?.name.match(/^([A-Z][a-z_]+\d?)(Head0|Head1|Tail0|Tail1|Line|Door|Bend|Notch)$/), kind = m && kinds.get(m[1]);
    return kind && family.kinds[kind].how === "slim" ? { part: m![2], turn: top.get(k)!.turn } : null;
  };
  const narrow: Set<string>[] = [];
  for (const start of top.keys()) {
    if (done.has(start) || !slim(start)) continue;
    const house = new Set([start]);
    for (const k of house) for (const n of around(k)) if (slim(n)) house.add(n);
    for (const k of house) done.add(k), solid.add(k);
    narrow.push(house);
  }
  // who comes in by the gate walks over all that is not built
  const from = new Set(["0,0"]), xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 2, Math.max(...xs) + 2, Math.min(...ys) - 2, Math.max(...ys) + 2];
  for (const k of from) for (const n of around(k)) {
    const [x, y] = n.split(",").map(Number);
    if (!from.has(n) && !solid.has(n) && x >= x0 && x <= x1 && y >= y0 && y <= y1 && (at.has(n) || free(x, y))) from.add(n);
  }
  for (const s of stamps) {
    const { w, d } = family.kinds[s.kind], cell = (i: number, j: number) => {
      const [a, b] = turned(i, j, s.turn);
      return key(s.x + a, s.y + b);
    };
    const own = Array.from({ length: w * d }, (_, i) => cell(i % w, Math.floor(i / w))), up = at.get(own[0]);
    if (own.some((k) => at.get(k) !== up)) out.split.push(`${s.kind} ${s.x},${s.y}`);
    const doors = Array.from({ length: w }, (_, i) => i).sort((a, b) => Math.abs(a - (w - 1) / 2) - Math.abs(b - (w - 1) / 2)).slice(0, 2).map((i) => cell(i, -1)).filter((k) => from.has(k)).slice(0, 1);
    if (!doors.length || doors.some((k) => !from.has(k) || (at.has(k) && at.get(k) !== up))) out.doors.push(`${s.kind} ${s.x},${s.y}: ${doors} ${doors.map((k) => at.get(k))} for ${up}`);
  }
  const ways = new Set([...top].filter(([, t]) => t.name.startsWith("Ground")).map(([k]) => k));
  // a house is on one level, and so is the way before its doors and at both ends of its ways through; one door at least has one
  for (const house of houses) {
    const [first] = house, up = at.get(first), fronts: string[] = [], ends: string[] = [];
    if ([...house].some((k) => at.get(k) !== up)) out.split.push(`house ${first}`);
    for (const k of house) {
      const h = hall(k)!;
      if (h.through) ends.push(...around(k).filter((n) => !house.has(n)));
      else if (h.i === [1, 5, 7, 3][HALL_DOORS[h.part]]) fronts.push(around(k)[(HALL_DOORS[h.part] + h.turn) % 4]);
    }
    const reached = fronts.filter((k) => ways.has(k) && from.has(k) && at.get(k) === up);
    if (!reached.length || ends.some((k) => !ways.has(k) || !from.has(k) || Math.abs(at.get(k)! - up!) > 1)) out.doors.push(`house ${first}: ${fronts} ${ends} for ${up}`);
  }
  // one level, and a way before a door of it
  for (const house of narrow) {
    const [first] = house, up = at.get(first);
    if ([...house].some((k) => at.get(k) !== up)) out.split.push(`house ${first}`);
    const fronts = [...house].flatMap((k) => {
      const h = slim(k)!, side = SLIM_PARTS.find((p) => p.part === h.part)!.sides.indexOf("door");
      return side < 0 ? [] : [around(k)[(side + h.turn) % 4]];
    });
    if (!fronts.some((k) => ways.has(k) && from.has(k) && at.get(k) === up)) out.doors.push(`house ${first}: ${fronts} for ${up}`);
  }
  for (const [p, q] of halves(ways)) if (at.get(p) !== at.get(q)) out.halves.push(`${p}|${q}`);
  return out;
}
