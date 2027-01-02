/**
 * The rules of the quarters (quarters/types.ts): what may still be added to a growing building that has `levels`
 * (places, branches, trades, `asks`, `most`, what must be near), the price of a monument block, and the deposits or
 * the water such a block works on. Pure.
 */
import { isFree, WAY_MOST } from "../growing/free.ts";
import { tileKey } from "../roads/graph.ts";
import type { GrowRoom, GrowWhy } from "../growing/room.ts";
import type { GrowKind, GrowsDef } from "../growing/types.ts";
import type { QuarterSettings } from "./types.ts";
import { buildOf, postRule } from "../rules/lookup.ts";
import { asksOf, kindAllowed } from "../rules/ageBands.ts";
import type { BuildDef, ExtractorDef, GameState, Placed, Point, Rules, WorldView } from "../types.ts";

/** What the game says to the rules of the quarters. Without it (or without `settings.quarters`) they sleep. */
export interface RoomContext {
  age: number;
  settings: QuarterSettings;
  /** Is what the block works on in reach? Absent: not judged. */
  near?: (k: GrowKind) => boolean;
  /** Is the block of an age this quarter does not take (rules/ageBands.ts)? Absent: not judged. */
  barred?: (k: GrowKind) => boolean;
  /** What the block asks for in this quarter (rules/ageBands.ts). Absent: its `asks`. */
  asks?: (k: GrowKind) => string[];
  /** The monument of this block stands or is ordered somewhere else. */
  standing?: (k: GrowKind) => boolean;
  /** The people the first stage of this monument block still waits for. */
  short?: (k: GrowKind) => { have: number; need: number } | undefined;
}

/** The context of the quarter `p` (absent: of any quarter). `view`: the land, to judge `near`. */
export function roomContext(s: GameState, rules: Rules, p?: Placed, view?: WorldView): RoomContext | undefined {
  const settings = rules.settings.quarters;
  if (!settings) return undefined;
  const quarter = p && buildOf(rules, p.build), g = quarter?.grows;
  const monument = (k: GrowKind) => {
    const def = k.role === "monument" && k.gives?.work ? buildOf(rules, k.gives.work.build) : undefined;
    return def?.stages?.length ? def : undefined;
  };
  return {
    age: s.age,
    settings,
    ...(quarter && g ? { barred: (k: GrowKind) => !kindAllowed(rules, quarter, k), asks: (k: GrowKind) => asksOf(rules, quarter, k) } : {}),
    ...(p && g && view ? { near: (k: GrowKind) => nearSpots(s, rules, view, p, g.reach, k)?.length !== 0 } : {}),
    standing: (k) => {
      const def = monument(k);
      return !!def && s.placed.some((q) => {
        if (q.id === p?.id || (p && q.part?.of === p.id)) return false;
        if (q.build === def.id) return true;
        const units = [...q.grow?.done ?? [], ...q.grow?.order?.units ?? []];
        return units.some((u) => buildOf(rules, q.build)?.grows?.kinds.find((x) => x.id === u.kind)?.gives?.work?.build === def.id);
      });
    },
    short: (k) => {
      const need = monument(k)?.stages![0].people ?? 0;
      return s.citizens.length < need ? { have: s.citizens.length, need } : undefined;
    },
  };
}

/** `growRoom` for a quarter with `levels`. */
export function quarterRoom(g: GrowsDef, done: { kind: string; n: number }[], units: { kind: string; n: number }[], unlocks: string[], max: number, at: RoomContext): GrowRoom {
  const set = at.settings, sized = g.sizes?.findIndex((n) => n >= max) ?? 0, level = g.levels![sized < 0 || sized >= g.levels!.length ? g.levels!.length - 1 : sized];
  const count = new Map<string, number>(), by = new Map(g.kinds.map((k) => [k.id, k]));
  let total = 0, i = 0, refused: GrowRoom["refused"];
  const asks = (k: GrowKind) => at.asks?.(k) ?? k.asks ?? [];
  const add = (kind: string, n: number) => (count.set(kind, (count.get(kind) ?? 0) + n), total += isFree(by.get(kind)) ? 0 : n);
  for (const d of done) add(d.kind, d.n);

  const tally = () => {
    let used = 0, places = level.start, decor = 0, rest = 0, key = false;
    const taken = new Set<string>(), trades = new Set<string>();
    for (const [id, n] of count) {
      const k = by.get(id);
      if (!k || !n) continue;
      if (!k.role && !k.way) used += n;
      if (!k.role && k.gives?.work) trades.add(k.gives.work.build);
      if (k.role === "court") places += (k.places ?? 0) * n;
      if (k.role === "decor") decor += n;
      if (k.role === "rest") rest += n;
      if (k.opens === "branch") key = true;
      if (k.branch) taken.add(k.branch);
    }
    return { used, places, decor, rest, key, taken, trades };
  };
  type Tally = ReturnType<typeof tally>;

  const branches = at.age >= set.from.branches, keys = at.age >= set.from.keys && g.family === "craft";
  /** Why the branch `b`, not yet taken, may not be started. */
  const shut = (b: string, t: Tally): "branch" | "branch_key" | undefined => {
    if (!branches || t.taken.has(b)) return undefined;
    const pairs = g.family && set.neighbours[g.family];
    if (level.branches !== undefined && t.taken.size >= level.branches) return "branch";
    if (pairs && [...t.taken].some((a) => !pairs.some((p) => p.includes(a) && p.includes(b)))) return "branch";
    return keys && t.taken.size && !t.key ? "branch_key" : undefined;
  };
  /** The reason why one more block of `k` may not come, the first that holds. */
  const judge = (k: GrowKind, t: Tally): GrowWhy | undefined => {
    const n = count.get(k.id) ?? 0;
    if (at.barred?.(k)) return "age";
    if (k.unlock && !unlocks.includes(k.unlock)) return "locked";
    // (the lamps are put by the quarter itself, never ordered: lamps.ts)
    if (isFree(k)) return k.free || n >= (k.most ?? WAY_MOST) ? "most" : undefined;
    if (total + 1 > max) return "full";
    if (n >= (k.most ?? Infinity) || at.standing?.(k)) return "most";
    if (!k.role && t.used >= t.places) return "places";
    const asked = asks(k);
    if (asked.length && !asked.some((id) => count.get(id))) return "asks";
    const branch = k.branch ? shut(k.branch, t) : undefined;
    if (branch) return branch;
    const build = !k.role ? k.gives?.work?.build : undefined;
    if (build && branches && level.trades !== undefined && !t.trades.has(build) && t.trades.size >= level.trades) return "trades";
    return k.near && at.near && !at.near(k) ? "near" : undefined;
  };
  const names = (k: GrowKind) => asks(k).map((id) => by.get(id)?.name ?? id);

  for (const u of units) {
    for (let n = 0; n < u.n; n++, i++) {
      const k = by.get(u.kind), why = refused ? undefined : k ? judge(k, tally()) : "unknown" as const;
      if (why) refused = { at: i, kind: u.kind, why, ...(why === "asks" ? { asks: names(k!) } : {}) };
      add(u.kind, 1);
    }
  }
  const t = tally();
  const kinds = g.kinds.map((k) => {
    const short = at.short?.(k), why = judge(k, t) ?? (short ? "people" as const : undefined);
    return {
      id: k.id, count: count.get(k.id) ?? 0, limit: k.most ?? (isFree(k) ? WAY_MOST : g.max), locked: why === "locked", can: !why,
      ...(why ? { why } : {}), ...(why === "asks" ? { asks: names(k) } : {}), ...(why === "people" ? { people: short! } : {}),
    };
  });
  const offered = g.family ? Object.keys(set.branches[g.family] ?? {}) : [];
  return {
    total, max, kinds, next: kinds.filter((k) => k.can && !isFree(by.get(k.id))).map((k) => k.id), ...(refused ? { refused } : {}),
    quarter: {
      places: { used: t.used, max: t.places },
      ...(offered.length ? { branches: { taken: [...t.taken], open: offered.filter((b) => !t.taken.has(b) && !shut(b, t)), ...(branches && level.branches !== undefined ? { max: level.branches } : {}), ...(offered.some((b) => shut(b, t) === "branch_key") ? { key: true } : {}) } } : {}),
      ...(branches && level.trades !== undefined ? { trades: { used: t.trades.size, max: level.trades } } : {}),
      decor: t.decor,
      rest: t.rest,
    },
  };
}

const isSeam = (label: string): boolean => label.startsWith("vox_ore_");

/** The deposit tiles within `reach` of `at`, worked out or not: all minerals. Without `near` (a page that previews), the land says where, not what. */
function seamsAbout(s: GameState, view: WorldView, at: Point, reach: number): (Point & { sheet?: string; label?: string })[] {
  if (view.near) return view.near(at.x, at.y, Math.ceil(reach * Math.SQRT2)).filter((t) => isSeam(t.label) && Math.max(Math.abs(t.x - at.x), Math.abs(t.y - at.y)) <= reach);
  const ore = view.growLand?.(s).ore, out: Point[] = [];
  if (ore) for (let x = at.x - reach; x <= at.x + reach; x++) for (let y = at.y - reach; y <= at.y + reach; y++) if (ore(x, y)) out.push({ x, y });
  return out;
}

/** The deposit a block of `k` can dig: does it take this tile? Unknown (no label): yes. */
function digs(rules: Rules, k: GrowKind, t: { sheet?: string; label?: string }): boolean {
  const ex = k.gives?.work ? buildOf(rules, k.gives.work.build)?.extractor : undefined;
  return !!ex && (t.label === undefined || postRule(rules, ex, t.sheet!, t.label) !== undefined);
}

/**
 * Where the next block of the quarter `p` must stand, from its start tile. In a quarter of mines the deposits are
 * taken ground (`seams`), but for the mine that stands on its own (`on`); a block of water stands on the shore.
 */
export function seatOf(s: GameState, rules: Rules, view: WorldView | undefined, p: Placed, g: GrowsDef, k: GrowKind | undefined): { seams?: string[]; on?: string[]; shore?: string[] } {
  if (!view) return {};
  const key = (t: Point) => `${t.x - p.x},${t.y - p.y}`, far = (t: Point) => Math.hypot(t.x - p.x, t.y - p.y), nearest = (l: Point[]) => l.sort((a, b) => far(a) - far(b)).map(key);
  const out: { seams?: string[]; on?: string[]; shore?: string[] } = {};
  if (g.kinds.some((x) => x.near === "ore")) {
    const seams = seamsAbout(s, view, p, g.reach);
    out.seams = seams.map(key);
    if (k?.near === "ore") {
      const taken = new Set(p.cells.map((t) => tileKey(t.x, t.y)));
      out.on = nearest(seams.filter((t) => !taken.has(tileKey(t.x, t.y)) && digs(rules, k, t)));
    }
  }
  const land = k?.near === "water" ? view.growLand?.(s) : undefined;
  if (land) {
    const wet: Point[] = [];
    for (let x = p.x - g.reach; x <= p.x + g.reach; x++) for (let y = p.y - g.reach; y <= p.y + g.reach; y++) if (land.water(x, y)) wet.push({ x, y });
    out.shore = nearest(wet);
  }
  return out;
}

/** Is there a deposit on `t` that `def` does not dig? Nothing else is ever built on one. */
function onForeignSeam(s: GameState, rules: Rules, view: WorldView, def: BuildDef, t: Point): boolean {
  if (view.amount?.(t.x, t.y) === undefined || s.harvested[tileKey(t.x, t.y)] === null) return false;
  const ex = def.extractor;
  return !ex || !view.near?.(t.x, t.y, 0).some((p) => p.x === t.x && p.y === t.y && postRule(rules, ex, p.sheet, p.label) !== undefined);
}

/** Why these cells may not take `def`: on a deposit it does not dig; a quarter of mines: no deposit in reach, or on one. */
export function campRefusal(s: GameState, rules: Rules, view: WorldView | undefined, def: BuildDef, cells: readonly Point[]): { code: string; vars: Record<string, string> } | null {
  const mine = mineRefusal(s, rules, view, def, cells);
  if (mine || !view) return mine;
  return cells.some((t) => onForeignSeam(s, rules, view, def, t)) ? { code: "grow_seam_taken", vars: { name: def.name } } : null;
}

function mineRefusal(s: GameState, rules: Rules, view: WorldView | undefined, def: BuildDef, cells: readonly Point[]): { code: string; vars: Record<string, string> } | null {
  const g = def.grows, mines = g?.kinds.filter((k) => k.near === "ore") ?? [];
  if (!g || !mines.length || !view?.near || !rules.settings.quarters) return null;
  const seams = seamsAbout(s, view, cells[0], g.reach), own = new Set(cells.map((t) => tileKey(t.x, t.y)));
  if (!seams.some((t) => mines.some((k) => digs(rules, k, t)))) return { code: "grow_no_seam", vars: { name: def.name } };
  return seams.some((t) => own.has(tileKey(t.x, t.y))) ? { code: "grow_on_seam", vars: { name: def.name } } : null;
}

const DEPOSITS = new WeakMap<WorldView, Map<string, Point[]>>();
/** The deposits `ex` digs within `reach` of `p`, worked out or not, the nearest first. The map does not change: kept from one step to the next. */
function depositsOf(rules: Rules, view: WorldView, p: Point, reach: number, ex: ExtractorDef, build: string): Point[] {
  const map = view.map ?? view;
  let of = DEPOSITS.get(map);
  if (!of) DEPOSITS.set(map, of = new Map());
  const key = `${build}:${p.x},${p.y}:${reach}`, known = of.get(key);
  if (known) return known;
  const far = (t: Point) => Math.hypot(t.x - p.x, t.y - p.y);
  const found = view.near!(p.x, p.y, Math.ceil(reach * Math.SQRT2)).filter((t) => Math.max(Math.abs(t.x - p.x), Math.abs(t.y - p.y)) <= reach && postRule(rules, ex, t.sheet, t.label) !== undefined).map(({ x, y }) => ({ x, y })).sort((a, b) => far(a) - far(b));
  of.set(key, found);
  return found;
}

const SPOTS = new WeakMap<WorldView, Map<string, Point[]>>();
/** Seconds the deposits and the water found about a quarter are kept. */
const KEPT = 30;

/**
 * The tiles a block works on, within the reach of the quarter `p`, the nearest first: the deposits of what it digs, or
 * one tile of water. Undefined: the block needs nothing near, or the land cannot tell.
 */
export function nearSpots(s: GameState, rules: Rules, view: WorldView, p: Pick<Placed, "x" | "y">, reach: number, k: GrowKind): Point[] | undefined {
  const build = k.gives?.work?.build, ex = k.near === "ore" && build ? buildOf(rules, build)?.extractor : undefined;
  const land = k.near === "water" ? view.growLand?.(s) : undefined;
  if (!(ex && view.near) && !land) return undefined;
  let of = SPOTS.get(view);
  if (!of) SPOTS.set(view, of = new Map());
  const key = `${k.near}:${ex ? build : ""}:${p.x},${p.y}:${reach}:${Math.floor(s.time / KEPT)}`, known = of.get(key);
  if (known) return known;
  const far = (t: Point) => Math.hypot(t.x - p.x, t.y - p.y);
  let found: Point[] = [];
  if (ex) {
    found = depositsOf(rules, view, p, reach, ex, build!).filter((t) => s.harvested[tileKey(t.x, t.y)] === undefined);
  } else {
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dy = -reach; dy <= reach; dy++) {
        const t = { x: p.x + dx, y: p.y + dy };
        if ((!found.length || far(t) < far(found[0])) && land!.water(t.x, t.y)) found = [t];
      }
    }
  }
  if (of.size > 200) of.clear();
  of.set(key, found);
  return found;
}
