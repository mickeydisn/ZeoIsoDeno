/** Laying and taking off monorail track: the checks of the `track` op, the removal of tiles, prices paid and given back. */
import { builtTiles } from "../sites/built.ts";
import { clearGround } from "../land/clearing.ts";
import type { Ctx } from "../ctx.ts";
import { revealed } from "../land/fog.ts";
import { add } from "../goods/inventory.ts";
import { isBelt } from "../roads/roads.ts";
import { nameOf } from "../rules/lookup.ts";
import { lacking, spend, toReserves } from "../goods/stock.ts";
import type { Stack, Why } from "../types.ts";
import { groundAfter, moveGround, onGround } from "./earth.ts";
import { earthHeld, groundFor } from "./plan.ts";
import { monoGround, monoTaken, roadMayPass } from "./look.ts";
import { DECK_LEVELS, levelAt, nextKey, opposite, sidesOf, xyOf } from "./net.ts";
import { holds } from "./run.ts";
import type { Mono, MonoStep, MonoTile } from "./types.ts";

const MOST = 400;
const KEY = /^-?\d+,-?\d+$/;
const BAD: Why = { code: "mono_bad_track" };

/** The same items added up, `times` of each list. */
export function bill(...parts: [Stack[], number][]): Stack[] {
  const all = new Map<string, number>();
  for (const [list, times] of parts) for (const x of list) all.set(x.id, (all.get(x.id) ?? 0) + x.n * times);
  return [...all].filter(([, n]) => n > 0).map(([id, n]) => ({ id, n }));
}

export function pay(c: Ctx, cost: Stack[]): Why | null {
  const miss = lacking(c, cost);
  if (miss) return { code: "not_enough", vars: { item: nameOf(c.rules, miss.id), need: miss.need, have: miss.have } };
  spend(c, cost);
  return null;
}

/** Gives back what was paid and what was carried: the bag, then the reserves. */
export function refund(c: Ctx, goods: Stack[]): Why | null {
  for (const st of goods) {
    if (st.n <= 0) continue;
    const r = add(c.s.inventory, c.rules.items, st.id, st.n);
    c.s.inventory = r.inv;
    if (r.left > 0 && toReserves(c, st.id, r.left) < r.left) return { code: "bag_full" };
  }
  return null;
}

/** The tiles some train holds. */
export const heldTiles = (mono: Mono): Set<string> => new Set(mono.trains.flatMap((t) => holds(mono.track, t)));

/** Takes tiles off (on a copy of the monorail): the neighbours lose their link, signals go. Returns the signals gone. */
export function removeTiles(mono: Mono, keys: readonly string[]): number {
  let gone = 0;
  const drop = (k: string) => {
    if (mono.signals[k]) delete mono.signals[k], gone++;
  };
  for (const k of keys) {
    const tile = mono.track[k];
    if (!tile) continue;
    delete mono.track[k];
    drop(k);
    for (const s of sidesOf(tile.links)) {
      const to = nextKey(k, s), next = mono.track[to];
      if (!next) continue;
      mono.track[to] = { ...next, links: next.links & ~(1 << opposite(s)) };
      const sig = mono.signals[to];
      if (sig && (sidesOf(mono.track[to].links).length !== 2 || !(mono.track[to].links & (1 << sig.side)))) drop(to);
    }
  }
  return gone;
}

/** Are the sides of this tile joined to neighbours at the same level? */
const joined = (mono: Mono, key: string, tile: MonoTile) =>
  sidesOf(tile.links).every((s) => {
    const next = mono.track[nextKey(key, s)];
    return !!next && !!(next.links & (1 << opposite(s))) && levelAt(tile, s) === levelAt(next, opposite(s));
  });

/** Is the shape of this tile one the line can have? `up`: its height over the ground, checked for new tiles only. */
function shape(tile: MonoTile, up: number | null): boolean {
  const sides = sidesOf(tile.links);
  if (!sides.length) return false;
  if (tile.up !== undefined) return tile.links === ((1 << tile.up) | (1 << opposite(tile.up))) && tile.station === undefined && (up === null || (up >= 0 && up <= DECK_LEVELS + 1));
  if (sides.length > 2 && tile.station !== undefined) return false;
  return up === null || up === 0 || (up >= DECK_LEVELS && up <= DECK_LEVELS + 2);
}

/** A tile the page asks for, against what stands there: its new self, or null. */
function asked(step: MonoStep, old: MonoTile | undefined): MonoTile | null {
  const t = step?.tile;
  if (!t || !KEY.test(step.key) || !Number.isInteger(t.h) || !Number.isInteger(t.links) || t.links < 0 || t.links > 15) return null;
  if (t.up !== undefined && ![0, 1, 2, 3].includes(t.up)) return null;
  if (t.station !== old?.station || (old && (t.h !== old.h || t.up !== old.up || (old.links & t.links) !== old.links))) return null;
  return { h: t.h, links: t.links, ...(t.up === undefined ? {} : { up: t.up }), ...(t.station === undefined ? {} : { station: t.station }) };
}

/** The op `track`: every step checked again, the new tiles paid. `mono` is a copy, changed here. */
export function layTrack(c: Ctx, mono: Mono, steps: MonoStep[]): Why | null {
  const { s, rules, view } = c, set = rules.settings.mono!;
  if (!Array.isArray(steps) || !steps.length || steps.length > MOST || new Set(steps.map((x) => x?.key)).size !== steps.length) return BAD;
  const before = monoGround(s, view), ground = groundAfter(before, steps, mono.track), held = earthHeld(s), moved = new Map<string, number>(), built = builtTiles(s.placed), taken = monoTaken(s), fresh: string[] = [];
  for (const step of steps) {
    const old = mono.track[step?.key], tile = asked(step, old);
    if (!tile) return BAD;
    if (!old) {
      const [x, y] = xyOf(step.key);
      if (taken.has(step.key) || built.has(step.key) || !revealed(s, rules, x, y) || s.banks?.[step.key] !== undefined) return BAD;
      const to = groundFor(tile, before(x, y));
      if (to !== null) {
        if (held(x, y) || view?.water?.([{ x, y }]).length) return BAD;
        moved.set(step.key, to);
      }
      fresh.push(step.key);
    }
    mono.track[step.key] = tile;
  }
  const next = { ...s, mono };
  let low = 0, high = 0;
  for (const { key } of steps) {
    const tile = mono.track[key], [x, y] = xyOf(key), g = ground(x, y), isNew = fresh.includes(key);
    if (!shape(tile, isNew ? tile.h - g : null) || !joined(mono, key, tile)) return BAD;
    if (tile.station !== undefined) {
      const st = mono.stations.find((x) => x.id === tile.station);
      if (!st || tile.links & ~((1 << st.turn) | (1 << opposite(st.turn)))) return BAD;
      // the far end of a depot stays shut
      if (st.kind === "depot" && key === `${st.x},${st.y}` && tile.links !== 1 << st.turn) return BAD;
    }
    if (tile.h - g < 1 && (s.canals?.[key] !== undefined || view?.water?.([{ x, y }]).length)) return BAD;
    const road = s.paths[key];
    if (road && (isBelt(road) ? tile.h - g < DECK_LEVELS : !roadMayPass(next, x, y, g))) return BAD;
    if (isNew) onGround(tile, g) ? low++ : high++;
  }
  const no = pay(c, bill([set.ground, low], [set.raised, high]));
  if (no) return no;
  moveGround(c, mono, moved);
  clearGround(s, view, fresh.map((k) => ({ x: xyOf(k)[0], y: xyOf(k)[1] })));
  return null;
}

/** The op `erase`: not the tiles of a station, nor those a train holds; the price comes back. */
export function eraseTrack(c: Ctx, mono: Mono, tiles: string[]): Why | null {
  const set = c.rules.settings.mono!, ground = monoGround(c.s, c.view);
  if (!Array.isArray(tiles)) return { code: "unknown" };
  const keys = [...new Set(tiles)].filter((k) => mono.track[k]);
  if (!keys.length) return { code: "unknown" };
  if (keys.some((k) => mono.track[k].station !== undefined)) return BAD;
  const held = heldTiles(mono);
  if (keys.some((k) => held.has(k))) return { code: "mono_train_here" };
  const low = keys.filter((k) => onGround(mono.track[k], ground(...xyOf(k)))).length;
  const signals = removeTiles(mono, keys);
  return refund(c, bill([set.ground, low], [set.raised, keys.length - low], [set.signal, signals]));
}
