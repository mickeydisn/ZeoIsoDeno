/**
 * Food, hunting and planting. Pure: nothing here touches the page.
 *
 *  - `regrowOf`      when a cut plant is back (a wild tree never; a planted one yes);
 *  - `animalsNear`   the wild game of the world, computed from the seed (never stored in the save);
 *  - `withFarm`      the world view of the page plus the planted plants and the game animals.
 * The nurseries themselves are in planting.ts.
 */
import { roomFor as storeRoom, accepts } from "../goods/stacks.ts";
import { extractorOf } from "../sites/levels.ts";
import { createRng } from "../../core/rng.ts";
import { mine, setCut } from "../land/cutPlants.ts";
import type { Ctx } from "../ctx.ts";
import { builtTiles } from "../sites/built.ts";
import { centerOf, tileKey } from "../roads/graph.ts";
import { count } from "../goods/inventory.ts";
import { buildOf, givesItem, goneCode, harvestRuleFor, postRule, unlockOf } from "../rules/lookup.ts";
import { addTo, amountOf } from "../goods/piles.ts";
import type { GameState, HarvestRule, Point, Rules, WorldView } from "../types.ts";

/** How much faster planted trees come back at this age. */
export function regrowPace(s: GameState, rules: Rules): number {
  const list = rules.settings.quarters?.regrow;
  return list?.[Math.min(s.age, list.length) - 1] || 1;
}

/** A planted plant grows, and comes back once cut, so many times faster than the rules say. */
const PLANTED = 2;
export const plantedPace = (s: GameState, rules: Rules): number => PLANTED * regrowPace(s, rules);

/** Seconds before the plant at `key` is back, or null (never). Wild plants may follow `rule.wild`. */
export function regrowOf(s: GameState, rule: HarvestRule, key: string, rules?: Rules): number | null {
  const planted = s.planted !== undefined && key in s.planted;
  if (!planted && rule.wild !== undefined) return rule.wild;
  return planted && rules && rule.regrow !== null ? rule.regrow / plantedPace(s, rules) : rule.regrow;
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
export const GAME_SHEET = "Faune";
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
    beasts.push({ x, y, sheet: GAME_SHEET, label: i % 3 === 2 ? GAME_HIDE : GAME_MEAT });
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
/** One number for a tile, quicker to make than its text. */
const numberOf = (x: number, y: number) => (x + 1048576) * 2097152 + y + 1048576;
/** `planted` is replaced at each change, never written in. */
const SQUARES = new WeakMap<object, { squares: Map<number, Grown[]>; tiles: Map<number, Grown> }>();

function squaresOf(planted: NonNullable<GameState["planted"]>) {
  let of = SQUARES.get(planted);
  if (of) return of;
  SQUARES.set(planted, of = { squares: new Map(), tiles: new Map() });
  for (const [k, e] of Object.entries(planted)) {
    const [x, y] = k.split(",").map(Number), at = numberOf(Math.floor(x / SQUARE), Math.floor(y / SQUARE)), grown = { x, y, sheet: e.sheet, label: e.label, t: e.t };
    (of.squares.get(at) ?? of.squares.set(at, []).get(at)!).push(grown);
    of.tiles.set(numberOf(x, y), grown);
  }
  return of;
}

const NONE: NonNullable<GameState["planted"]> = {};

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
    map: view,
    near(x, y, radius) {
      const { squares, tiles } = squaresOf(s.planted ?? NONE), mine: Grown[] = [];
      for (let i = Math.floor((x - radius) / SQUARE); i <= Math.floor((x + radius) / SQUARE); i++) {
        for (let j = Math.floor((y - radius) / SQUARE); j <= Math.floor((y + radius) / SQUARE); j++) mine.push(...squares.get(numberOf(i, j)) ?? []);
      }
      if (!mine.length) return [...near(x, y, radius), ...animalsNear(s.seed, x, y, radius)];
      const here = new Set<Grown>();
      const out = near(x, y, radius).filter((p) => {
        const e = tiles.get(numberOf(p.x, p.y));
        if (e) here.add(e);
        return !e || e.t <= s.time; // a seed not grown yet is not a plant
      });
      for (const p of mine) if (p.t <= s.time && !here.has(p) && Math.hypot(p.x - x, p.y - y) <= radius) out.push({ x: p.x, y: p.y, sheet: p.sheet, label: p.label });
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
    const def = buildOf(c.rules, p.build);
    if (!p.built || def?.role !== "depot" || storeRoom(c.rules, p, more.id) < more.n || !accepts(p, more.id)) continue;
    addTo(p.store, more.id, more.n);
    return;
  }
}

// ---------- the nurseries ----------

/** Is a plant giving `item` put in the ground within `radius` tiles of `mid` (grown or not)? Its post is not dry. */
export function seedComing(c: Ctx, mid: Point, radius: number, item: string): boolean {
  const { squares } = squaresOf(c.s.planted ?? NONE);
  for (let i = Math.floor((mid.x - radius) / SQUARE); i <= Math.floor((mid.x + radius) / SQUARE); i++) {
    for (let j = Math.floor((mid.y - radius) / SQUARE); j <= Math.floor((mid.y + radius) / SQUARE); j++) {
      if (squares.get(numberOf(i, j))?.some((e) => Math.hypot(e.x - mid.x, e.y - mid.y) <= radius && givesItem(harvestRuleFor(c.rules, e.sheet, e.label), item))) return true;
    }
  }
  return false;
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
    const ex = extractorOf(buildOf(rules, p.build), p);
    const pace = ex?.regrowPerMin ?? ex?.restPerMin;
    if (!ex || !pace || p.empty !== goneCode(ex)) continue;
    const mid = centerOf(p);
    // what a building cleared does not come back under it; a seam does
    let taken: ReturnType<typeof builtTiles> | undefined; // read once a post: each reading compares every building
    // the nearest stump of the post (one pass, no sorted list: each step, for each post run out)
    let stump: { x: number; y: number; k: string; n: number; whole: number } | null = null, far = Infinity;
    for (const pl of c.view.near(mid.x, mid.y, ex.radius)) {
      const d = Math.hypot(pl.x - mid.x, pl.y - mid.y);
      if (stump && (d - far || pl.x - stump.x || pl.y - stump.y) >= 0) continue; // asked first: no key to make for the farther ones
      const k = tileKey(pl.x, pl.y);
      if (s.harvested[k] !== null) continue;
      const rule = postRule(rules, ex, pl.sheet, pl.label);
      if (!rule?.gives) continue;
      if (!ex.restPerMin && (taken ??= builtTiles(s.placed)).has(k)) continue;
      stump = { x: pl.x, y: pl.y, k, n: ex.restPerMin ? POCKET : rule.gives.n, whole: pl.n ?? rule.gives.n };
      far = d;
    }
    if (!stump) continue;
    p.cycle = (p.cycle ?? 0) + dt;
    if (p.cycle < (stump.n * 60) / pace) continue;
    setCut(s, stump.k, undefined);
    if (stump.whole > stump.n) mine(s, "hits")[stump.k] = stump.whole - stump.n;
    delete p.cycle;
    delete p.empty;
    c.events.push({ type: "regrown", tiles: [{ x: stump.x, y: stump.y }] });
  }
}

/** The rule of a plant (a helper for the tests and the page). */
export const ruleOf = (rules: Rules, sheet: string, label: string) => harvestRuleFor(rules, sheet, label);
export const researchDone = (s: GameState, rules: Rules, id: string) => !!unlockOf(rules, id) && s.unlocks.includes(id);
