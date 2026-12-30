/**
 * The patches of resources round a city, as the rules of the game count them: what each age takes from the ground, how
 * many tiles of it a post needs around it, and where the map has that many. A seam of ore is one patch whole; the
 * plants, the loose rocks and the wild game are everywhere, so the best place of each part of the land stands for them.
 * Only what the player may know is read (`known`). The answer may be kept as long as the map is the same. Pure.
 */
import type { Sight } from "../mayor/see/sight.ts";
import { animalsNear, GAME_HIDE, GAME_MEAT } from "../day/nourriture.ts";
import { givesItem, harvestRuleFor } from "../rules/lookup.ts";
import type { Rules } from "../types.ts";
import { type Box, within } from "./plots.ts";
import { far, keyOf, type Tile } from "./tiles.ts";

/** Something an age takes from the ground. */
export interface Need {
  /** The item, or `<item>_vein` when an age wants the seam of what was picked loose before. */
  key: string;
  item: string;
  /** The first age that wants it. */
  age: number;
  /** Tiles of it a post must have within `radius`. */
  n: number;
  radius: number;
  /** Only the tiles whose label starts with this. */
  vein?: string;
  /** Its post stands beside the water. */
  shore?: true;
  /** The post, and the growing quarter it is a part of (absent: it stands alone). */
  build: string;
  quarter?: string;
}

/** What the ages take from the ground, the first age first. What a farm grows on its own fields is not looked for. */
export function needsOf(rules: Rules): Need[] {
  const out: Need[] = [], quarterOf = (id: string) => rules.builds.find((q) => q.grows?.kinds.some((k) => k.gives?.work?.build === id))?.id;
  for (const b of [...rules.builds].sort((p, q) => p.age - q.age)) {
    const ex = b.extractor, quarter = quarterOf(b.id);
    if (b.planet || quarter?.startsWith("grow_farm")) continue;
    if (ex) {
      const same = out.filter((n) => n.item === ex.item);
      if (same.length && (!ex.vein || same.some((n) => n.vein))) continue;
      out.push({ key: same.length ? `${ex.item}_vein` : ex.item, item: ex.item, age: b.age, n: ex.need, radius: ex.radius, ...(ex.vein ? { vein: ex.vein } : {}), build: b.id, ...(quarter ? { quarter } : {}) });
    } else if (b.needWater && b.workshop && !b.workshop.in.length) {
      const item = b.workshop.out[0].id;
      if (!out.some((n) => n.item === item)) out.push({ key: item, item, age: b.age, n: 1, radius: 1, shore: true, build: b.id });
    }
  }
  return out;
}

export interface Patch extends Tile {
  need: Need;
  tiles: Tile[];
  /** From its middle to its farthest tile. */
  r: number;
  /** The pieces of a seam; the tiles of anything else. */
  rich: number;
  ore: boolean;
}

interface Found extends Tile {
  sheet: string;
  label: string;
  /** Pieces of ore; absent: no ore. */
  pieces?: number;
}
/** What is read of the map. */
export interface PatchView {
  /** Every tile that gives `item`, within `reach` of `at`. */
  of(item: string, at: Tile, reach: number): Iterable<Found>;
  water(x: number, y: number): boolean;
}

/** The map as the game holds it, with its wild game. */
export function patchView(world: Omit<Sight, "reader">, rules: Rules, seed: number): PatchView {
  return {
    water: world.water,
    *of(item, at, reach) {
      const beast = [GAME_MEAT, GAME_HIDE].some((label) => givesItem(harvestRuleFor(rules, "Faune", label), item));
      const list = beast ? animalsNear(seed, at.x, at.y, reach * 1.5).filter((b) => givesItem(harvestRuleFor(rules, b.sheet, b.label), item) && !world.water(b.x, b.y)) : world.of(item);
      for (const p of list) if (Math.abs(p.x - at.x) <= reach && Math.abs(p.y - at.y) <= reach) yield { x: p.x, y: p.y, sheet: p.sheet, label: p.label, pieces: world.view.amount?.(p.x, p.y) };
    },
  };
}

export interface PatchAsk {
  needs: readonly Need[];
  view: PatchView;
  centre: Tile;
  /** Tiles from the centre, each way. */
  reach: number;
  /** May the player know what is there? */
  known(x: number, y: number): boolean;
}

/** The side of a part of the land: one patch of each plant at most. */
const PART = 40;
/** The plants are counted by squares of this many tiles; the tiles of a seam are this near to one another. */
const BIN = 4, JOINED = 2;

/** The patches, and how many tiles of each thing are round any place. */
export class Patches {
  readonly list: Patch[] = [];
  /** The tiles of all the seams: nothing is built there. */
  readonly ore: Tile[] = [];
  private readonly grids = new Map<string, Uint8Array>();
  private readonly side: number;
  private readonly x0: number;
  private readonly y0: number;

  constructor(readonly ask: PatchAsk) {
    const { centre, reach, needs, view, known } = ask;
    this.side = 2 * Math.ceil(reach) + 1, this.x0 = Math.round(centre.x) - Math.ceil(reach), this.y0 = Math.round(centre.y) - Math.ceil(reach);
    const seams = new Set<string>();
    for (const need of needs) {
      if (need.shore) this.list.push(...this.shores(need));
      else {
        const tiles = [...view.of(need.item, centre, reach)].filter((t) => (!need.vein || t.label.startsWith(need.vein)) && known(t.x, t.y)), grid = new Uint8Array(this.side ** 2);
        for (const t of tiles) {
          const i = this.index(t.x, t.y), k = keyOf(t.x, t.y);
          if (i >= 0) grid[i] = 1;
          if (t.pieces !== undefined && !seams.has(k)) seams.add(k), this.ore.push({ x: t.x, y: t.y });
        }
        this.grids.set(need.key, grid);
        // what is all ore is read seam by seam
        this.list.push(...tiles.length && tiles.every((t) => t.pieces !== undefined) ? this.seams(need, tiles) : this.stands(need, tiles));
      }
    }
  }

  private index(x: number, y: number): number {
    const a = x - this.x0, b = y - this.y0;
    return a < 0 || b < 0 || a >= this.side || b >= this.side ? -1 : b * this.side + a;
  }

  /** The tiles of `need` a post at `mid` would reach, those under `but` left out. */
  around(need: Need, mid: Tile, but?: Box): Tile[] {
    const grid = this.grids.get(need.key), out: Tile[] = [], r = need.radius;
    if (!grid) return out;
    for (let y = Math.floor(mid.y - r); y <= mid.y + r; y++) for (let x = Math.floor(mid.x - r); x <= mid.x + r; x++) {
      const i = this.index(x, y);
      if (i >= 0 && grid[i] && Math.hypot(x - mid.x, y - mid.y) <= r && !(but && within(but, x, y))) out.push({ x, y });
    }
    return out;
  }

  private seams(need: Need, tiles: readonly Found[]): Patch[] {
    const left = new Map(tiles.map((t) => [keyOf(t.x, t.y), t])), out: Patch[] = [];
    for (const first of tiles) {
      if (!left.delete(keyOf(first.x, first.y))) continue;
      const own = [first];
      for (const t of own) for (let dx = -JOINED; dx <= JOINED; dx++) for (let dy = -JOINED; dy <= JOINED; dy++) {
        const k = keyOf(t.x + dx, t.y + dy), q = left.get(k);
        if (q) left.delete(k), own.push(q);
      }
      if (own.length < need.n) continue;
      const x = Math.round(own.reduce((n, t) => n + t.x, 0) / own.length), y = Math.round(own.reduce((n, t) => n + t.y, 0) / own.length);
      out.push({ need, x, y, tiles: own.map((t) => ({ x: t.x, y: t.y })), r: Math.max(...own.map((t) => far(t, { x, y }))), rich: own.reduce((n, t) => n + (t.pieces ?? 0), 0), ore: true });
    }
    return out;
  }

  /** The best place of each part of the land for what stands here and there. */
  private stands(need: Need, tiles: readonly Tile[]): Patch[] {
    const bins = new Map<string, number>(), half = Math.max(1, Math.round(need.radius / BIN)), best = new Map<string, { a: number; b: number; n: number }>();
    for (const t of tiles) {
      const k = keyOf(Math.floor(t.x / BIN), Math.floor(t.y / BIN));
      bins.set(k, (bins.get(k) ?? 0) + 1);
    }
    for (const k of bins.keys()) {
      const [a, b] = k.split(",").map(Number), part = keyOf(Math.floor(a * BIN / PART), Math.floor(b * BIN / PART));
      let n = 0;
      for (let i = -half; i <= half; i++) for (let j = -half; j <= half; j++) n += bins.get(keyOf(a + i, b + j)) ?? 0;
      if (n > (best.get(part)?.n ?? 0)) best.set(part, { a, b, n });
    }
    return [...best.values()].flatMap(({ a, b }) => {
      const mid = { x: a * BIN + BIN / 2, y: b * BIN + BIN / 2 }, own = this.around(need, mid);
      return own.length < need.n || this.ask.view.water(mid.x, mid.y) ? [] : [{ need, ...mid, tiles: own, r: need.radius, rich: own.length, ore: false }];
    });
  }

  /** The nearest place beside the water in each part of the land. */
  private shores(need: Need): Patch[] {
    const { centre, reach, view, known } = this.ask, best = new Map<string, Tile>(), OFF = 3;
    for (let y = this.y0; y < this.y0 + this.side; y += BIN) for (let x = this.x0; x < this.x0 + this.side; x += BIN) {
      const part = keyOf(Math.floor(x / PART), Math.floor(y / PART)), was = best.get(part);
      if (was && far(was, centre) <= far({ x, y }, centre) || far({ x, y }, centre) > reach || view.water(x, y) || !known(x, y)) continue;
      if ([[OFF, 0], [-OFF, 0], [0, OFF], [0, -OFF]].some(([dx, dy]) => view.water(x + dx, y + dy))) best.set(part, { x, y });
    }
    return [...best.values()].map((t) => ({ need, ...t, tiles: [t], r: OFF, rich: 1, ore: false }));
  }
}
