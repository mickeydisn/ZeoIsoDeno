/**
 * Food, hunting and planting. Pure: nothing here touches the page.
 *
 *  - `regrowOf`      when a cut plant is back (a wild tree never; a planted one yes);
 *  - `animalsNear`   the wild game of the world, computed from the seed (never stored in the save);
 *  - `withFarm`      the world view of the page plus the planted plants and the game animals;
 *  - `stepNurseries` the nurseries put seeds in the ground (trees, wheat).
 */
import { roomFor as storeRoom } from "./stacks.ts";
import { extractorOf, levelSpeed } from "./levels.ts";
import { createRng } from "../core/rng.ts";
import { fieldPace } from "./weather.ts";
import { mine } from "./cutPlants.ts";
import type { Ctx } from "./ctx.ts";
import { accepts, isOff } from "./conf.ts";
import { builtTiles } from "./built.ts";
import { centerOf, tileKey } from "./graph.ts";
import { tilesWithin, zoneAt } from "./zones.ts";
import { count } from "./inventory.ts";
import { givesItem, goneCode, harvestRuleFor, postRule, unlockOf } from "./rules.ts";
import { addTo, amountOf } from "./piles.ts";
import type { BuildDef, GameState, HarvestRule, Placed, Point, Rules, WorldView } from "./types.ts";

/** How much faster planted trees come back at this age. */
export function regrowPace(s: GameState, rules: Rules): number {
  const list = rules.settings.quarters?.regrow;
  return list?.[Math.min(s.age, list.length) - 1] || 1;
}

/** Seconds before the plant at `key` is back, or null (never). Wild plants may follow `rule.wild`. */
export function regrowOf(s: GameState, rule: HarvestRule, key: string, rules?: Rules): number | null {
  const planted = s.planted !== undefined && key in s.planted;
  if (!planted && rule.wild !== undefined) return rule.wild;
  return planted && rules && rule.regrow !== null ? rule.regrow / regrowPace(s, rules) : rule.regrow;
}

/** What a finished gesture also gives (the seeds of a cut tree), or null (nothing, the research is not done, or the village has `most` of it). */
export function bonusOf(s: GameState, rule: HarvestRule): { id: string; n: number } | null {
  const b = rule.bonus;
  if (!b || !s.unlocks.includes(b.needs)) return null;
  if (b.most !== undefined && count(s.inventory, b.id) + s.placed.reduce((n, p) => n + (p.built ? amountOf(p.store, b.id) : 0), 0) >= b.most) return null;
  return { id: b.id, n: b.n };
}

// ---------- the wild game ----------

/** One chunk of the world is this many tiles wide (a herd lives in a chunk). */
const CHUNK = 10;
const SHEET_GAME = "Faune";
export const GAME_MEAT = "faune_gibier";
export const GAME_HIDE = "faune_peau";

/** What a wild herd is: the drawing and the pens read it (the rules of the harvest only read the label of each beast). */
export const WILD_KINDS = ["deer", "boar", "rabbit", "sheep", "cow", "hen", "horse", "goat"] as const;
export type WildKind = typeof WILD_KINDS[number];

export interface Herd {
  kind: WildKind;
  beasts: { x: number; y: number; sheet: string; label: string }[];
}

/**
 * The herd of the square (cx, cy) of the land, or null. Computed from the seed: nothing is saved but the beasts taken
 * (`GameState.harvested`, like a cut plant), so a hunted place is empty and fills again one beast at a time.
 */
export function herdAt(seed: number, cx: number, cy: number): Herd | null {
  const rnd = createRng((seed * 7919 + cx * 104729 + cy * 1299709) >>> 0);
  if (rnd() >= 0.5) return null; // no herd in this square
  const n = 3 + Math.floor(rnd() * 4), beasts: Herd["beasts"] = [];
  for (let i = 0; i < n; i++) {
    const x = cx * CHUNK + Math.floor(rnd() * CHUNK), y = cy * CHUNK + Math.floor(rnd() * CHUNK);
    beasts.push({ x, y, sheet: SHEET_GAME, label: i % 3 === 2 ? GAME_HIDE : GAME_MEAT });
  }
  // its own draw: the places of the beasts stay the ones of the old saves
  const kind = WILD_KINDS[Math.floor(createRng((seed * 31 + cx * 7907 + cy * 6007) >>> 0)() * WILD_KINDS.length)];
  return { kind, beasts };
}

/** The herds whose square is within `radius` tiles of (x, y). */
export function herdsNear(seed: number, x: number, y: number, radius: number): Herd[] {
  const out: Herd[] = [];
  const c0x = Math.floor((x - radius) / CHUNK), c1x = Math.floor((x + radius) / CHUNK);
  const c0y = Math.floor((y - radius) / CHUNK), c1y = Math.floor((y + radius) / CHUNK);
  for (let cx = c0x; cx <= c1x; cx++) {
    for (let cy = c0y; cy <= c1y; cy++) {
      const herd = herdAt(seed, cx, cy);
      if (herd) out.push(herd);
    }
  }
  return out;
}

/**
 * The beasts within `radius` of (x, y). About half of the squares hold a herd of 3 to 6; one in three gives hides,
 * the others meat. A beast that was taken comes back after the `regrow` of its rule.
 */
export function animalsNear(seed: number, x: number, y: number, radius: number) {
  return herdsNear(seed, x, y, radius).flatMap((h) => h.beasts).filter((b) => Math.hypot(b.x - x, b.y - y) <= radius);
}

// ---------- the view ----------

/** The plants put in the ground, by squares of SQUARE tiles: asked at every step by every post, a walk through all of them froze a big village. */
const SQUARE = 8;
type Grown = { x: number; y: number; sheet: string; label: string; t: number };
const SQUARES = new WeakMap<object, Map<string, Grown[]>>();

function squaresOf(planted: NonNullable<GameState["planted"]>): Map<string, Grown[]> {
  let map = SQUARES.get(planted);
  if (map) return map;
  SQUARES.set(planted, map = new Map());
  for (const [k, e] of Object.entries(planted)) {
    const [x, y] = k.split(",").map(Number), at = tileKey(Math.floor(x / SQUARE), Math.floor(y / SQUARE));
    (map.get(at) ?? map.set(at, []).get(at)!).push({ x, y, sheet: e.sheet, label: e.label, t: e.t });
  }
  return map;
}

/**
 * The page's world view, plus what the rules own: the plants put in the ground (once grown) and the game.
 * A plant the page still shows at a place where a seed was put is hidden until it is grown.
 * Without `view.near` (a test without a world) nothing changes.
 */
export function withFarm(view: WorldView | undefined, s: GameState): WorldView | undefined {
  if (!view?.near) return view;
  const near = view.near;
  return {
    ...view,
    near(x, y, radius) {
      const planted = s.planted ?? {}, squares = squaresOf(planted), mine: Grown[] = [];
      for (let i = Math.floor((x - radius) / SQUARE); i <= Math.floor((x + radius) / SQUARE); i++) {
        for (let j = Math.floor((y - radius) / SQUARE); j <= Math.floor((y + radius) / SQUARE); j++) mine.push(...squares.get(tileKey(i, j)) ?? []);
      }
      if (!mine.length) return [...near(x, y, radius), ...animalsNear(s.seed, x, y, radius)];
      const out = near(x, y, radius).filter((p) => {
        const e = planted[tileKey(p.x, p.y)];
        return !e || e.t <= s.time; // a seed not grown yet is not a plant
      });
      const here = new Set(out.map((p) => tileKey(p.x, p.y)));
      for (const p of mine) if (p.t <= s.time && !here.has(tileKey(p.x, p.y)) && Math.hypot(p.x - x, p.y - y) <= radius) out.push({ x: p.x, y: p.y, sheet: p.sheet, label: p.label });
      for (const a of animalsNear(s.seed, x, y, radius)) out.push(a);
      return out;
    },
  };
}

/** The seeds a cut tree also gives (once the research is done), put in the first reserve with room that takes them (a post cut it). */
export function seedsOf(c: Ctx, rule: HarvestRule) {
  const more = bonusOf(c.s, rule);
  if (!more) return;
  for (const p of c.s.placed) {
    const def = c.rules.builds.find((b) => b.id === p.build);
    if (!p.built || def?.role !== "depot" || storeRoom(c.rules, p, more.id) < more.n || !accepts(p, more.id)) continue;
    addTo(p.store, more.id, more.n);
    return;
  }
}

// ---------- the nurseries ----------

/** Is a plant giving `item` put in the ground within `radius` tiles of `mid` (grown or not)? Its post is not dry. */
export function seedComing(c: Ctx, mid: Point, radius: number, item: string): boolean {
  return Object.entries(c.s.planted ?? {}).some(([k, e]) => {
    const [x, y] = k.split(",").map(Number);
    return Math.hypot(x - mid.x, y - mid.y) <= radius && givesItem(harvestRuleFor(c.rules, e.sheet, e.label), item);
  });
}

/** The free cells around a nursery, nearest first (then by place): nothing built, no path, no plant, not water or a slope. */
function freeCells(c: Ctx, p: Placed, def: BuildDef): Point[] {
  const { s } = c;
  const mid = centerOf(p);
  const zone = zoneAt(s, c.rules, p)!, r = zone.radius;
  const taken = new Set<string>();
  // (only those near enough to matter)
  if (!zone.tiles) for (const q of s.placed) for (const cell of q.cells) if (Math.abs(cell.x - mid.x) <= r + 1 && Math.abs(cell.y - mid.y) <= r + 1) taken.add(tileKey(cell.x, cell.y));
  const out: Point[] = [];
  const open = ({ x, y }: Point) => {
    const k = tileKey(x, y);
    if (!(k in s.paths) && !(s.planted && k in s.planted) && !c.view?.blocked?.([{ x, y }])) out.push({ x, y });
  };
  // its plantations are inside its building; round it, nothing built is planted
  if (zone.tiles) zone.tiles.forEach(open);
  else tilesWithin(mid, r).filter((t) => !taken.has(tileKey(t.x, t.y))).forEach(open);
  out.sort((a, b) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(b.x - mid.x, b.y - mid.y) || a.x - b.x || a.y - b.y);
  // a cell holding a live plant (or one that is coming back) is not free; the stump of a wild tree cut for good is
  const live = new Set<string>();
  for (const pl of c.view?.near?.(mid.x, mid.y, r + 1) ?? []) {
    if (pl.sheet === SHEET_GAME) continue;
    const k = tileKey(pl.x, pl.y);
    if (s.harvested[k] !== null) live.add(k);
  }
  return out.filter((q) => !live.has(tileKey(q.x, q.y)));
}

const hasSeed = (c: Ctx, item: string) => c.s.placed.some((p) => p.built && amountOf(p.store, item) > 0 && c.rules.builds.find((b) => b.id === p.build)?.role === "depot");

/** Takes one `item` from the reserves (as the meal does). False: there is none. */
function takeSeed(c: Ctx, item: string): boolean {
  for (const p of c.s.placed) {
    const def = c.rules.builds.find((b) => b.id === p.build);
    if (!p.built || def?.role !== "depot" || amountOf(p.store, item) < 1) continue;
    p.store = p.store.map((x) => x.id === item ? { id: x.id, n: x.n - 1 } : x).filter((x) => x.n > 0);
    return true;
  }
  return false;
}

/**
 * The nurseries work while the village has people: every `60 / perMin` seconds (faster fed, like the posts)
 * one seed from the reserves goes into a free cell of the zone. The plant can be cut after `grow` seconds
 * (a wild plant under it that was cut for good is replaced). Nothing happens without a world view.
 */
export function stepNurseries(c: Ctx, dt: number, speed: number) {
  const { s, rules } = c;
  if (!c.view?.near || !s.citizens.length) return;
  for (const p of s.placed) {
    const def = rules.builds.find((b) => b.id === p.build);
    const pl = def?.planter;
    if (!p.built || !pl || isOff(p)) continue;
    // a nursery or a field made bigger plants faster, as a post made bigger cuts faster
    p.cycle = (p.cycle ?? 0) + dt * speed * levelSpeed(def, p) * fieldPace(s, rules, pl.winterStop) * (p.part?.n ?? 1);
    const every = 60 / pl.perMin;
    if (p.cycle < every) continue;
    // time is up: plant one seed if there is one and a free cell, else wait (the time is not stored up)
    p.cycle = every;
    if (!hasSeed(c, pl.item)) continue;
    const cell = freeCells(c, p, def).at(0);
    if (!cell) {
      p.cycle = Math.max(0, every - 2); // no room: it looks again in 2 seconds
      continue;
    }
    takeSeed(c, pl.item);
    const grow = pl.grow / regrowPace(s, rules);
    const k = tileKey(cell.x, cell.y);
    s.planted = { ...(s.planted ?? {}), [k]: { t: s.time + grow, sheet: pl.sheet, label: pl.label } };
    delete mine(s, "harvested")[k];
    delete mine(s, "hits")[k];
    p.cycle = 0;
    c.events.push({ type: "planted", x: cell.x, y: cell.y, sheet: pl.sheet, label: pl.label, t: s.time + grow });
  }
}

/** Pieces in the pocket that opens again in a worked-out seam. */
export const POCKET = 24;

/**
 * Wild plants come back by themselves where a post ran out of them, slowly (`extractor.regrowPerMin`
 * pieces a minute, about a third of what the post cuts): a post never stops for good, a nursery does
 * much better. A worked-out seam does the same with ore (`restPerMin`): a small pocket of POCKET
 * pieces opens again in the nearest tile, so a mine never falls to zero. Nothing happens without a world view.
 */
export function stepRegrowth(c: Ctx, dt: number) {
  const { s, rules } = c;
  if (!c.view?.near) return;
  for (const p of s.placed) {
    if (!p.built || !p.empty) continue;
    const ex = extractorOf(rules.builds.find((b) => b.id === p.build), p);
    const pace = ex?.regrowPerMin ?? ex?.restPerMin;
    if (!ex || !pace || p.empty !== goneCode(ex)) continue;
    const mid = centerOf(p);
    // what a building cleared does not come back under it; a seam does
    const built = (x: number, y: number) => builtTiles(s.placed).has(tileKey(x, y));
    const stumps = c.view.near(mid.x, mid.y, ex.radius)
      .flatMap((pl) => {
        const rule = postRule(rules, ex, pl.sheet, pl.label), k = tileKey(pl.x, pl.y);
        return rule?.gives && s.harvested[k] === null ? [{ x: pl.x, y: pl.y, k, n: ex.restPerMin ? POCKET : rule.gives.n, whole: pl.n ?? rule.gives.n }] : [];
      })
      .sort((a, b) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(b.x - mid.x, b.y - mid.y) || a.x - b.x || a.y - b.y);
    const stump = ex.restPerMin ? stumps.at(0) : stumps.find((t) => !built(t.x, t.y));
    if (!stump) continue;
    p.cycle = (p.cycle ?? 0) + dt;
    if (p.cycle < (stump.n * 60) / pace) continue;
    delete mine(s, "harvested")[stump.k];
    if (stump.whole > stump.n) mine(s, "hits")[stump.k] = stump.whole - stump.n;
    delete p.cycle;
    delete p.empty;
    c.events.push({ type: "regrown", tiles: [{ x: stump.x, y: stump.y }] });
  }
}

/** The rule of a plant (a helper for the tests and the page). */
export const ruleOf = (rules: Rules, sheet: string, label: string) => harvestRuleFor(rules, sheet, label);
export const researchDone = (s: GameState, rules: Rules, id: string) => !!unlockOf(rules, id) && s.unlocks.includes(id);
