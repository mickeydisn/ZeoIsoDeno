/** What must hold of the ground of a quarter laid out by grow/research.ts, read from its tiles alone: for the tests. */
import type { GrowAnswer } from "../../../game/growTypes.ts";
import { halves } from "../../../game/quarterHeights.ts";
import { HALL_DOORS } from "../grow/researchKinds.ts";
import type { Family } from "../grow/researchKinds.ts";
import { around, cap, key, SIDES } from "../grow/researchTiles.ts";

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
    const m = a.names[n].match(/^([A-Z][a-z]+\d?)(Lone|[ABC])(\d*)$/), kind = m && kinds.get(m[1]);
    if (kind && family.kinds[kind].how !== "side") solid.add(key(x, y));
    if (kind && !+(m[3] || 0) && !["side", "thing"].includes(family.kinds[kind].how ?? "")) stamps.push({ kind, x, y, turn });
  }
  // who comes in by the gate walks over all that is not built
  const from = new Set(["0,0"]), xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 2, Math.max(...xs) + 2, Math.min(...ys) - 2, Math.max(...ys) + 2];
  for (const k of from) for (const n of around(k)) {
    const [x, y] = n.split(",").map(Number);
    if (!from.has(n) && !solid.has(n) && x >= x0 && x <= x1 && y >= y0 && y <= y1 && (at.has(n) || free(x, y))) from.add(n);
  }
  for (const s of stamps) {
    const { w, d, how, between } = family.kinds[s.kind], cell = (i: number, j: number) => {
      const [a, b] = turned(i, j, s.turn);
      return key(s.x + a, s.y + b);
    };
    const own = Array.from({ length: w * d }, (_, i) => cell(i % w, Math.floor(i / w))), up = at.get(own[0]);
    if (own.some((k) => at.get(k) !== up)) out.split.push(`${s.kind} ${s.x},${s.y}`);
    let doors: string[];
    if (how === "hall") {
      const mid = cell(1, 1), [x, y] = mid.split(",").map(Number), t = top.get(mid)!, part = t.name.match(/(Lone|End|Line|Turn|Fork)\d+$/)?.[1] ?? "Lone";
      const side = (q: number) => key(x + 2 * SIDES[(HALL_DOORS[part] + t.turn + q) % 4][0], y + 2 * SIDES[(HALL_DOORS[part] + t.turn + q) % 4][1]);
      doors = [side(0)];
      if (between && part === "Line" && family.manners.everyDoor && from.has(side(2)) && at.has(side(2)) && at.get(side(2)) !== up) out.doors.push(`${s.kind} ${s.x},${s.y} behind`);
    } else doors = Array.from({ length: w }, (_, i) => i).sort((a, b) => Math.abs(a - (w - 1) / 2) - Math.abs(b - (w - 1) / 2)).slice(0, 2).map((i) => cell(i, -1)).filter((k) => from.has(k)).slice(0, 1);
    if (!doors.length || doors.some((k) => !from.has(k) || (at.has(k) && at.get(k) !== up))) out.doors.push(`${s.kind} ${s.x},${s.y}: ${doors} ${doors.map((k) => at.get(k))} for ${up}`);
  }
  const ways = new Set([...top].filter(([, t]) => t.name.startsWith("Ground")).map(([k]) => k));
  for (const [p, q] of halves(ways)) if (at.get(p) !== at.get(q)) out.halves.push(`${p}|${q}`);
  return out;
}
