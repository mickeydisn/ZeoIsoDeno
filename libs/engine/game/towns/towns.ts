/**
 * Second towns and the transport links. A town produces what its biome gives; a link carries one
 * item (and one back) between two towns (0: the camp). A town grows when the links have brought
 * what its next level wants. All at each tick, in O(links + towns).
 */
import { CARRY_BONUS, CARRY_RANK } from "./cityRules.ts";
import { SETTLERS, STAY } from "./townLife.ts";
import { CART, stepTownLife } from "./townLife.ts";
import { tileKey } from "../roads/graph.ts";
import { release } from "../people/leaving.ts";
import { findWaterway, lowBridges, type Navigable, quayReach } from "../water/waterway.ts";
import type { Ctx } from "../ctx.ts";
import { areaSize, homeOf, revealed } from "../land/fog.ts";
import { nameOf } from "../rules/lookup.ts";
import { fromReserves, lacking, spend, toReserves } from "../goods/stock.ts";
import { addTo, amountOf } from "../goods/piles.ts";
import type { Action, GameState, Point, Rules, Why } from "../types.ts";
import type { Link, Town } from "../types/world.ts";
import { townTransport } from "./townTransport.ts";

export const levelOf = (rules: Rules, level: number) => rules.townLevels?.find((l) => l.id === level);

/** The researches allow towns (the effect `towns`). */
export const townsOpen = (s: GameState, rules: Rules): boolean => townTransport(rules) && rules.unlocks.some((u) => u.effects.towns && s.unlocks.includes(u.id));

const townAt = (s: GameState, id: number): Point | undefined => id === 0 ? homeOf(s) : s.towns?.find((t) => t.id === id);

export function foundTown(c: Ctx, a: Extract<Action, { type: "foundTown" }>): Why | null {
  const { s, rules } = c;
  if (!townsOpen(s, rules)) return { code: "no_towns" };
  const biome = rules.biomes?.find((b) => b.id === a.biome);
  const first = levelOf(rules, 1);
  if (!biome || biome.home || (biome.world ?? s.world.id) !== s.world.id || !first) return { code: "unknown" };
  if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || typeof a.name !== "string" || !a.name.trim()) return { code: "unknown" };
  if (!revealed(s, rules, a.x, a.y)) return { code: "in_fog" };
  const max = rules.settings.maxTowns ?? 3;
  if ((s.towns?.length ?? 0) >= max) return { code: "too_many_towns", vars: { n: max } };
  const gap = (rules.settings.townDistance ?? 2) * areaSize(rules);
  const near = [homeOf(s), ...(s.towns ?? [])].some((t) => Math.hypot(t.x - a.x, t.y - a.y) < gap);
  if (near) return { code: "town_near", vars: { n: gap } };
  if (c.view?.water?.([{ x: Math.round(a.x), y: Math.round(a.y) }]).length) return { code: "town_wet" };
  const rough = c.view?.town?.({ x: Math.round(a.x), y: Math.round(a.y) }, s);
  if (rough) return { code: rough };
  const miss = lacking(c, first.wants);
  if (miss) return { code: "not_enough", vars: { item: nameOf(rules, miss.id), need: miss.need, have: miss.have } };
  if (s.citizens.length < SETTLERS + STAY) return { code: "few_settlers", vars: { n: SETTLERS + STAY } };
  spend(c, first.wants);
  // the settlers leave the camp: those without work first
  const leaving = new Set([...s.citizens].sort((a, b) => Number(a.job !== null) - Number(b.job !== null)).slice(0, SETTLERS).map((z) => z.id));
  for (const z of s.citizens) if (leaving.has(z.id)) release(c, z); // their workshops wait for someone else
  s.citizens = s.citizens.filter((z) => !leaving.has(z.id));
  const id = Math.max(0, ...(s.towns ?? []).map((t) => t.id)) + 1;
  const town: Town = { id, name: a.name.trim().slice(0, 24), biome: biome.id, x: Math.round(a.x), y: Math.round(a.y), level: 1, stock: [], grows: [], acc: 0, larder: CART.map((x) => ({ ...x })) };
  s.towns = [...(s.towns ?? []), town];
  c.events.push({ type: "townFounded", id });
  return null;
}

/** The water a boat sails, with the canals of the state: the page shows a canal dug or filled only after the action. */
function sailable(c: Ctx, filled?: Set<string>): Navigable | undefined {
  const { canals } = c.s, asked = c.view?.navigable;
  if (!asked || (!canals && !filled)) return asked;
  return (tiles) => {
    const wet = new Set(asked(tiles).map((t) => tileKey(t.x, t.y)));
    return tiles.filter((t) => {
      const k = tileKey(t.x, t.y);
      return canals?.[k] !== undefined || (wet.has(k) && !filled?.has(k));
    });
  };
}

/** After a path was laid or erased on water: the water links that lost or found their way. `filled`: the tiles of a canal just filled. */
export function recheckLinks(c: Ctx, filled?: Set<string>): void {
  const { s, rules } = c, navigable = sailable(c, filled);
  if (!navigable) return;
  for (const l of s.links ?? []) {
    const a = townAt(s, l.a), b = townAt(s, l.b);
    if (!a || !b || !rules.links?.find((d) => d.id === l.kind)?.water) continue;
    const open = !!findWaterway(a, b, navigable, lowBridges(c.s), quayReach(s.placed));
    if (open === !l.cut) continue;
    if (open) delete l.cut;
    else l.cut = true;
    c.events.push({ type: open ? "linkOpen" : "linkCut", id: l.id });
  }
}

/**
 * A way on water from one place to the other. A page that only knows water tile by tile is asked for
 * some water on the way (every 4 tiles); true when it cannot tell at all.
 */
function canSail(c: Ctx, a: Point, b: Point): boolean {
  if (c.view?.navigable) return !!findWaterway(a, b, c.view.navigable, lowBridges(c.s), quayReach(c.s.placed));
  if (!c.view?.water) return true;
  const n = Math.max(1, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 4));
  const tiles = Array.from({ length: n + 1 }, (_, i) => ({ x: Math.round(a.x + ((b.x - a.x) * i) / n), y: Math.round(a.y + ((b.y - a.y) * i) / n) }));
  return c.view.water(tiles).length > 0;
}

export function makeLink(c: Ctx, a: Extract<Action, { type: "link" }>): Why | null {
  const { s, rules } = c;
  if (!townTransport(rules)) return { code: "no_towns" };
  const def = rules.links?.find((l) => l.id === a.kind);
  const from = townAt(s, a.a), to = townAt(s, a.b);
  const item = (id: string) => rules.items.some((i) => i.id === id && !i.tool);
  if (!def || !from || !to || a.a === a.b || !item(a.item) || (a.back !== undefined && !item(a.back))) return { code: "unknown" };
  if (def.needs && !s.unlocks.includes(def.needs)) {
    return { code: "needs_first", vars: { name: def.name, need: rules.unlocks.find((u) => u.id === def.needs)?.name ?? def.needs } };
  }
  if (s.links?.some((l) => l.kind === a.kind && l.a === a.a && l.b === a.b && l.item === a.item)) return { code: "link_exists" };
  if (def.water && !canSail(c, from, to)) {
    // where high bridges exist, a low one in the way is named
    const barred = !!rules.settings.highBridge && !!c.view?.navigable && !!findWaterway(from, to, c.view.navigable, new Set(), quayReach(s.placed));
    return barred ? { code: "bridge_low" } : { code: "need_water", vars: { build: def.name } };
  }
  const tens = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 10));
  const cost = def.cost.map((st) => ({ id: st.id, n: st.n * tens }));
  const miss = lacking(c, cost);
  if (miss) return { code: "not_enough", vars: { item: nameOf(rules, miss.id), need: miss.need, have: miss.have } };
  spend(c, cost);
  const id = Math.max(0, ...(s.links ?? []).map((l) => l.id)) + 1;
  s.links = [...(s.links ?? []), { id, a: a.a, b: a.b, kind: a.kind, item: a.item, ...(a.back !== undefined ? { back: a.back } : {}), acc: 0 }];
  c.events.push({ type: "linked", id });
  return null;
}

export function unlink(c: Ctx, id: number): Why | null {
  if (!c.s.links?.some((l) => l.id === id)) return { code: "unknown" };
  c.s.links = c.s.links.filter((l) => l.id !== id);
  c.events.push({ type: "unlinked", id });
  return null;
}

/** Pieces per minute a link carries (the page shows it). */
export function linkRate(s: GameState, rules: Rules, link: Link): number {
  const def = rules.links?.find((l) => l.id === link.kind), a = townAt(s, link.a), b = townAt(s, link.b);
  if (!def || !a || !b || link.cut) return 0;
  const tens = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y) / 10);
  const load = def.load * ((s.city?.rank ?? 0) >= CARRY_RANK ? 1 + CARRY_BONUS : 1);
  return (load * 60) / (def.tripSeconds * tens);
}

/** Room in the town `t` for `item`, up to the cap, or what its next level still wants. */
function townRoom(rules: Rules, t: Town, item: string): number {
  const want = amountOf(levelOf(rules, t.level + 1)?.wants ?? [], item) - amountOf(t.grows, item);
  return Math.max(0, want) + Math.max(0, (levelOf(rules, t.level)?.cap ?? 0) - amountOf(t.stock, item));
}

/** Carries up to `n` of `item` from a town to another; returns how many went. */
function carry(c: Ctx, from: number, to: number, item: string, n: number): number {
  const { s, rules } = c;
  const src = s.towns?.find((t) => t.id === from), dst = s.towns?.find((t) => t.id === to);
  if (from !== 0) n = Math.min(n, src ? amountOf(src.stock, item) : 0);
  if (to !== 0) n = Math.min(n, dst ? townRoom(rules, dst, item) : 0);
  if (n <= 0) return 0;
  if (from === 0) {
    n = fromReserves(c, item, n);
    // what does not fit in the camp stays where it was
  } else {
    if (to === 0) n = toReserves(c, item, n);
    addTo(src!.stock, item, -n);
    src!.stock = src!.stock.filter((x) => x.n > 0);
  }
  if (dst && n > 0) {
    const want = Math.max(0, amountOf(levelOf(rules, dst.level + 1)?.wants ?? [], item) - amountOf(dst.grows, item));
    const grow = Math.min(n, want);
    if (grow > 0) addTo(dst.grows, item, grow);
    if (n > grow) addTo(dst.stock, item, n - grow);
  }
  return n;
}

export function stepTowns(c: Ctx, dt: number): void {
  const { s, rules } = c;
  if (!townTransport(rules)) return;
  for (const t of s.towns ?? []) {
    const level = levelOf(rules, t.level), biome = rules.biomes?.find((b) => b.id === t.biome);
    if (!level || !biome) continue;
    if (Math.floor(s.time) !== Math.floor(s.time - dt)) stepTownLife(c, t, level.cap);
    t.acc += (level.mult * dt) / 60;
    const whole = Math.floor(t.acc + 1e-9);
    if (whole < 1) continue;
    t.acc -= whole;
    for (const g of biome.gives) {
      const n = Math.min(whole * g.n, level.cap - amountOf(t.stock, g.id));
      if (n > 0) addTo(t.stock, g.id, n);
    }
  }
  for (const l of s.links ?? []) {
    if (l.cut) continue;
    l.acc += (linkRate(s, rules, l) * dt) / 60;
    const n = Math.floor(l.acc + 1e-9);
    if (n < 1) continue;
    l.acc -= n; // an empty trip is not banked
    const sent = carry(c, l.a, l.b, l.item, n);
    const came = l.back !== undefined ? carry(c, l.b, l.a, l.back, n) : 0;
    if (!l.fed && sent + came > 0) {
      l.fed = true;
      c.events.push(sent > 0 ? { type: "linkArrived", id: l.id, item: l.item, n: sent, to: l.b } : { type: "linkArrived", id: l.id, item: l.back!, n: came, to: l.a });
    }
  }
  for (const t of s.towns ?? []) {
    const next = levelOf(rules, t.level + 1);
    if (!next || !next.wants.every((w) => amountOf(t.grows, w.id) >= w.n)) continue;
    t.level++;
    t.grows = [];
    c.events.push({ type: "townGrew", id: t.id, level: t.level });
  }
}
