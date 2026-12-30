/**
 * The canals: a line of tiles that starts at water is dug to the level of that water and becomes water for every rule.
 * The banks are eased by steps of one level like the shoulders of a path (grade.ts); a path or a rail crossed becomes a
 * bridge. Filling a canal gives the ground back. The tiles are in the state (`canals`), with what the banks were
 * (`banks`). The plans are pure; the action is `canal`.
 */
import type { CanalRefused } from "./canalTexts.ts";
import { finite, give, Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { revealed } from "../land/fog.ts";
import { shoulders } from "../land/gradeSolve.ts";
import { tileKey } from "../roads/graph.ts";
import { bridgeCost, payAll, paths } from "../roads/paths.ts";
import { isBelt, kindOf } from "../roads/roads.ts";
import { unused } from "../goods/stats.ts";
import { recheckLinks } from "../towns/towns.ts";
import type { GameState, PathTile, Point, Stack } from "../types.ts";
import { viaductParts } from "./viaduct.ts";
import { bridgeLimit } from "../research/effects.ts";
import { monoTaken } from "../mono/look.ts";
import { type Change, type GradeLand, HIGH_DECK, MAX_CUT } from "../land/gradeTypes.ts";
import { ESWN } from "../../core/sides.ts";

/** Two waters that a canal joins, or the ground beside it: this many levels apart at most. */
const FALL = 2;
/** A building stands at most this high above the water dug at its foot. */
const WALL = 3;
/** How far from a filled tile the banks are looked at again. */
const NEAR = MAX_CUT + 1;

export interface CanalPlan {
  /** The level of the water. */
  level: number;
  /** The tiles dug (or filled), `from` the ground and `to` the water (or the other way round). */
  dug: Change[];
  /** The banks eased; `to` null (when filling): the ground of the map again. */
  banks: { x: number; y: number; from: number; to: number | null }[];
  /** The tiles dug where a path or a rail passes: a bridge each, `high` when boats already have room under it. When filling: the bridges that become ground at `level`. */
  crossed: { x: number; y: number; level: number; high: boolean; map?: boolean }[];
  refused?: CanalRefused;
  /** The tiles that stop it. */
  bad: Point[];
}

/** What the plan asks of the land besides its levels. */
export interface CanalLand extends GradeLand {
  /** A town stands there, or will. */
  town(x: number, y: number): boolean;
  /** A big rock, or ore. */
  rock(x: number, y: number): boolean;
}

const SIDES = ESWN;
const beside = (p: Point): Point[] => SIDES.map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy }));
const keyOf = (p: Point): string => tileKey(p.x, p.y);

/** Does the line on this tile pass straight over, from one side to the other? */
function straight(s: Pick<GameState, "paths" | "ramps">, p: Point): boolean {
  const on = beside(p).map((q) => s.paths[keyOf(q)] !== undefined);
  return !s.ramps?.[keyOf(p)] && !isBelt(s.paths[keyOf(p)]) && ((on[0] && on[2] && !on[1] && !on[3]) || (on[1] && on[3] && !on[0] && !on[2]) || street(s, p, on));
}
/** The middle or the edge of a wide street: straight along one of its ways, on every tile of its width. */
function street(s: Pick<GameState, "paths">, p: Point, on: boolean[]): boolean {
  const go = (a: number, b: number) => on[a] && on[b];
  return kindOf(s.paths[keyOf(p)]) !== "rail" && (go(0, 2) || go(1, 3));
}

/** The canal along `tiles`, in the order they were drawn. Tiles that are water already are passed over. */
export function planCanal(tiles: Point[], s: Pick<GameState, "paths" | "ramps">, land: CanalLand): CanalPlan {
  const seen = new Set<string>();
  const cells = tiles.filter((t) => !land.water(t.x, t.y) && !seen.has(keyOf(t)) && !!seen.add(keyOf(t)));
  const plan: CanalPlan = { level: 0, dug: [], banks: [], crossed: [], bad: [] };
  const no = (refused: CanalRefused, bad: Point[] = cells): CanalPlan => ({ ...plan, dug: [], banks: [], crossed: [], refused, bad });
  if (!cells.length) return no("canal_nothing", []);

  // the water it starts from, then every tile the water reaches
  const waters = (p: Point) => beside(p).filter((q) => land.water(q.x, q.y));
  const first = cells.find((c) => waters(c).length);
  if (!first) return no("canal_dry");
  const level = plan.level = Math.min(...waters(first).map((q) => land.level(q.x, q.y)));
  const dry = new Map(cells.map((c) => [keyOf(c), c])), flow = cells.filter((c) => waters(c).length);
  for (const c of flow) dry.delete(keyOf(c));
  for (let i = 0; i < flow.length; i++) {
    for (const q of beside(flow[i])) {
      const next = dry.get(keyOf(q));
      if (next) flow.push(next), dry.delete(keyOf(q));
    }
  }
  if (dry.size) return no("canal_apart", [...dry.values()]);

  // the middle arch of a viaduct lets the water through; its deck crosses that row on one tile
  const part = (c: Point) => land.viaduct?.(c.x, c.y);
  const under = (c: Point) => part(c) === "deck" && beside(c).filter((q) => part(q) === "channel").length === 2;
  const which = (test: (c: Point) => boolean) => cells.filter(test);
  const tries: [CanalRefused, (c: Point) => boolean][] = [
    ["canal_arch", (c) => (part(c) ?? "channel") !== "channel" && !under(c)],
    ["canal_built", (c) => land.built(c.x, c.y) && !part(c)],
    ["canal_town", (c) => land.town(c.x, c.y)],
    ["canal_rock", (c) => land.rock(c.x, c.y)],
    ["canal_deep", (c) => land.level(c.x, c.y) - level > MAX_CUT],
    // a path crossed must stay above the water
    ["canal_low", (c) => land.level(c.x, c.y) < level - (land.line(c.x, c.y) ? 0 : FALL)],
    ["canal_fall", (c) => waters(c).some((q) => Math.abs(land.level(q.x, q.y) - level) > FALL)],
    ["canal_line", (c) => !!land.line(c.x, c.y) && !straight(s, c)],
    // the water neither undermines a building nor runs into it
    ["canal_edge", (c) => beside(c).some((q) => land.built(q.x, q.y) && !part(q) && (land.level(q.x, q.y) - level > WALL || land.level(q.x, q.y) < level))],
  ];
  for (const [refused, test] of tries) {
    const bad = which(test);
    if (bad.length) return no(refused, bad);
  }

  plan.dug = cells.map((c) => ({ x: c.x, y: c.y, from: land.level(c.x, c.y), to: level }));
  plan.banks = bankOf(cells, () => level, land);
  plan.crossed = plan.dug.filter((c) => land.line(c.x, c.y) && !part(c)).map((c) => ({ x: c.x, y: c.y, level: c.from, high: c.from - level >= HIGH_DECK }));
  return plan;
}

/** The ground around the water: never under it, one level over it at its edge, then up by steps of one. */
function bankOf(cells: Point[], level: (p: Point) => number, land: GradeLand & { town?(x: number, y: number): boolean }): Change[] {
  const fixed: GradeLand = { ...land, built: (x, y) => land.built(x, y) || !!land.town?.(x, y) };
  return shoulders(cells.map((c) => ({ x: c.x, y: c.y, lo: level(c) + 1, hi: level(c) })), new Set(cells.map(keyOf)), fixed);
}

/** The level of the line that a bridge without a deck of its own carries: that of its higher bank. */
function lineLevel(s: Pick<GameState, "paths" | "bridges">, at: Point, land: GradeLand): number | undefined {
  const found: number[] = [];
  for (const [dx, dy] of SIDES) {
    let n = 1;
    while (n < 32 && s.bridges[tileKey(at.x + dx * n, at.y + dy * n)]) n++;
    const x = at.x + dx * n, y = at.y + dy * n;
    if (s.paths[tileKey(x, y)] !== undefined) found.push(land.level(x, y));
  }
  return found.length ? Math.max(...found) : undefined;
}

/** Filling `tiles`: each goes back to its ground, and so do the banks that no other canal needs. `landOf`: the land of a state. */
export function planFill<S extends Pick<GameState, "paths" | "placed" | "earth" | "canals" | "banks" | "bridges" | "decks">>(tiles: Point[], s: S, landOf: (s: S) => CanalLand): CanalPlan {
  const plan: CanalPlan = { level: 0, dug: [], banks: [], crossed: [], bad: [] };
  const viaducts = viaductParts(s); // the water under one goes with what feeds it
  const gone = new Map(tiles.filter((t) => s.canals?.[keyOf(t)] !== undefined && !viaducts.has(keyOf(t))).map((t) => [keyOf(t), t]));
  if (!gone.size) return { ...plan, refused: "canal_nothing" };
  const near = (k: string, reach: number) => {
    const [x, y] = k.split(",").map(Number);
    return [...gone.values()].some((t) => Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) <= reach);
  };
  const canals = Object.fromEntries(Object.entries(s.canals!).filter(([k]) => !gone.has(k)));
  const built = new Set(s.placed.flatMap((p) => p.cells.map(keyOf)));
  // the banks around as they were before, then eased again along the canals that stay
  const freed = Object.keys(s.banks ?? {}).filter((k) => near(k, NEAR) && !s.paths[k] && !built.has(k)), earth = { ...s.earth };
  for (const k of freed) {
    const was = s.banks![k];
    if (was === null) delete earth[k];
    else earth[k] = was;
  }
  const land = landOf({ ...s, canals, earth }), now = landOf(s), map = landOf({ ...s, canals: {}, earth: {} });
  const stay = Object.keys(canals).filter((k) => near(k, 2 * NEAR)).map((k) => ({ x: Number(k.split(",")[0]), y: Number(k.split(",")[1]) }));
  const eased = new Map(bankOf(stay, (p) => canals[keyOf(p)], land).map((c) => [keyOf(c), c]));
  for (const k of new Set([...freed, ...eased.keys()])) {
    const [x, y] = k.split(",").map(Number);
    plan.banks.push({ x, y, from: now.level(x, y), to: eased.get(k)?.to ?? null });
  }
  for (const [k, t] of gone) {
    const to = eased.get(k)?.to ?? land.level(t.x, t.y), deck = s.decks?.[k];
    plan.dug.push({ x: t.x, y: t.y, from: s.canals![k], to });
    // a bridge that has no more water nor hollow under it is a path again: the ground comes up to the line
    if (s.bridges[k] && (deck === undefined || deck - to < HIGH_DECK)) {
      const level = deck ?? lineLevel(s, t, now) ?? to;
      plan.crossed.push({ x: t.x, y: t.y, level, high: false, ...(level === map.level(t.x, t.y) ? { map: true } : {}) });
    }
  }
  return plan;
}

/** What digging this plan costs: each tile, and each level below the first. */
export function canalBill(rules: Ctx["rules"], plan: CanalPlan): Stack[] {
  const def = rules.settings.canal, bill = new Map<string, number>();
  if (!def) return [];
  const count = (l: Stack[], times: number) => l.forEach((st) => bill.set(st.id, (bill.get(st.id) ?? 0) + st.n * times));
  count(def.cost, plan.dug.length);
  count(def.deep, plan.dug.reduce((n, c) => n + Math.max(0, c.from - c.to - 1), 0));
  return [...bill].map(([id, n]) => ({ id, n })).filter((st) => st.n > 0);
}

/** All that digging this plan takes: its tiles, and the bridges of the lines crossed (`high`: raised when they are not yet). */
export function canalPrice(s: GameState, rules: Ctx["rules"], plan: CanalPlan, high = false): Stack[] {
  const bill = new Map(canalBill(rules, plan).map((st) => [st.id, st.n])), more = (id: string, n: number) => n && bill.set(id, (bill.get(id) ?? 0) + n);
  more("wood", plan.crossed.filter((t) => !s.bridges[keyOf(t)]).length * (bridgeCost(s, rules) ?? 0));
  if (high) for (const st of rules.settings.highBridge?.cost ?? []) more(st.id, st.n * plan.crossed.filter((t) => !t.high && s.decks?.[keyOf(t)] === undefined).length);
  return [...bill].map(([id, n]) => ({ id, n }));
}

/** A square of 2 x 2 tiles of canal, with those of the plan: it is wider than one tile. */
function isWide(s: GameState, plan: CanalPlan): boolean {
  const own = new Set(plan.dug.map(keyOf)), on = (x: number, y: number) => own.has(tileKey(x, y)) || s.canals?.[tileKey(x, y)] !== undefined;
  return plan.dug.some((c) => [0, -1].some((i) => [0, -1].some((j) => on(c.x + i, c.y + j) && on(c.x + i + 1, c.y + j) && on(c.x + i, c.y + j + 1) && on(c.x + i + 1, c.y + j + 1))));
}

/** The action `canal`: digs or fills `tiles`. `high`: the paths and rails crossed rise on high bridges. */
export function canal(c: Ctx, tiles: Point[], on: boolean, high = false): void {
  const { s, rules } = c, def = rules.settings.canal;
  if (!def || !c.view?.canal || !Array.isArray(tiles) || !tiles.every((t) => Number.isInteger(t?.x) && finite(t.x, t.y) && Number.isInteger(t.y))) throw new Refusal("unknown");
  if (s.age < def.age) throw new Refusal("canal_age", { age: def.age });
  if (on && !tiles.every((t) => revealed(s, rules, t.x, t.y))) throw new Refusal("in_fog");
  const plan = c.view.canal(tiles, s, on);
  if (plan.refused) throw new Refusal(plan.refused, { n: MAX_CUT });
  // no ground moves under the monorail
  if ([...plan.dug, ...plan.banks].some((t) => monoTaken(s).has(keyOf(t)))) throw new Refusal("ground_taken");
  if (on) dig(c, plan, high);
  else fill(c, plan);
  recheckLinks(c, on ? undefined : new Set(plan.dug.filter((t) => s.canals?.[keyOf(t)] === undefined).map(keyOf)));
  c.events.push({ type: "canalChanged", on, n: plan.dug.length });
}

/** The banks written in the state, with what they were. */
function keepBanks(s: GameState, banks: CanalPlan["banks"]): void {
  const earth = { ...s.earth }, was = { ...s.banks };
  for (const b of banks) {
    const k = keyOf(b);
    if (b.to === null) {
      if (typeof was[k] === "number") earth[k] = was[k];
      else delete earth[k];
      delete was[k];
      continue;
    }
    if (!(k in was)) was[k] = earth[k] ?? null;
    earth[k] = b.to;
  }
  s.earth = earth, s.banks = was;
}

function dig(c: Ctx, plan: CanalPlan, high: boolean): void {
  const { s, rules } = c, def = rules.settings.canal!;
  if (s.age < def.wideAge && isWide(s, plan)) throw new Refusal("canal_wide", { age: def.wideAge });
  const fresh = plan.crossed.filter((t) => !s.bridges[keyOf(t)]);
  if (fresh.length) {
    if (bridgeCost(s, rules) === undefined) throw new Refusal("need_bridge");
    if (fresh.length > bridgeLimit(s, rules)) throw new Refusal("too_much_water", { n: bridgeLimit(s, rules) });
  }
  payAll(c, canalPrice(s, rules, plan)); // the stone of a deck raised is paid by the line itself
  s.canals = { ...s.canals, ...Object.fromEntries(plan.dug.map((t) => [keyOf(t), t.to])) };
  keepBanks(s, plan.banks);
  for (const t of fresh) s.bridges[keyOf(t)] = true;
  const tall = fresh.filter((t) => t.high);
  if (tall.length) s.decks = { ...s.decks, ...Object.fromEntries(tall.map((t) => [keyOf(t), t.level])) };
  if (high) for (const t of plan.crossed) if (s.decks?.[keyOf(t)] === undefined) raise(c, t);
}

/** Raises the path or rail that crosses the new water at `t`: its straight run, over the banks, on a high bridge. */
function raise(c: Ctx, t: Point): void {
  const { s } = c, tile: PathTile = s.paths[keyOf(t)], alongX = s.paths[tileKey(t.x + 1, t.y)] !== undefined && s.paths[tileKey(t.x - 1, t.y)] !== undefined;
  const [dx, dy] = alongX ? [1, 0] : [0, 1], run = [t];
  for (const way of [1, -1]) {
    for (let n = 1; n <= 24; n++) {
      const p = { x: t.x + dx * way * n, y: t.y + dy * way * n };
      if (s.paths[keyOf(p)] !== tile) break;
      if (way === 1) run.push(p);
      else run.unshift(p);
      // the line turns or meets another one: it stays as it is from here on
      if (s.paths[tileKey(p.x + dy, p.y + dx)] !== undefined || s.paths[tileKey(p.x - dy, p.y - dx)] !== undefined) break;
    }
  }
  paths(c, run, true, kindOf(tile), undefined, true);
}

function fill(c: Ctx, plan: CanalPlan): void {
  const { s, rules } = c, gone = new Set(plan.dug.map(keyOf));
  s.canals = Object.fromEntries(Object.entries(s.canals!).filter(([k]) => !gone.has(k)));
  keepBanks(s, plan.banks);
  if (plan.crossed.length) {
    const earth = { ...s.earth }, decks = { ...s.decks };
    for (const t of plan.crossed) {
      const k = keyOf(t);
      // the ground of the map is written nowhere
      if (t.map) delete earth[k];
      else earth[k] = t.level;
      delete decks[k];
      delete s.bridges[k];
    }
    s.earth = earth;
    if (s.decks) s.decks = decks;
  }
  const back = (rules.settings.canal?.cost ?? []).map((st) => ({ id: st.id, n: Math.floor((st.n * plan.dug.length) / 2) }));
  back.push({ id: "wood", n: plan.crossed.length * (bridgeCost(s, rules) ?? 0) });
  for (const st of back) if (st.n > 0) give(c, st.id, st.n), unused(c, st.id, st.n);
}
