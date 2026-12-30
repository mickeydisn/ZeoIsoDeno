/// <reference lib="dom" />
/** Where the thing the tutorial speaks of is: the place in the world, then on the screen. */
import { siteRefused } from "@iso-engine/game/land/clearing.ts";
import { centerOf, tileKey } from "@iso-engine/game/roads/graph.ts";
import { givesItem, harvestRuleFor, postRule } from "@iso-engine/game/rules/lookup.ts";
import { supplyAround } from "@iso-engine/game/goods/supply.ts";
import { reduce } from "@iso-engine/game/state.ts";
import type { GameState, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import type { Guide } from "../../messages/tutorial.ts";
import type { GameScene } from "./scene.ts";
import type { Spot } from "../screen/screen.ts";
import { tilesOf } from "../tools/tiles.ts";

/** The tiles on the straight way from `a` to `b`. */
export function lineTo(a: Point, b: Point): Point[] {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
  return Array.from({ length: n }, (_, i) => ({ x: Math.floor(a.x + (b.x + 0.5 - a.x) * (i + 1) / (n + 1)), y: Math.floor(a.y + (b.y + 0.5 - a.y) * (i + 1) / (n + 1)) }));
}

/** Whether a building stands within 2 tiles of (x, y). */
export const hidden = (s: GameState, x: number, y: number): boolean => s.placed.some((p) => p.cells.some((c) => Math.abs(c.x - x) <= 2 && Math.abs(c.y - y) <= 2));

/** Tiles round the player: where a source is looked for first, then on the map itself. */
const NEAR = 40, FAR = 250;
/** Ms of one step of the page given to a search, and the tiles looked at between two looks at the clock. */
const SLICE = 1.5, BATCH = 64;
/** Tiles the player walks before the map is searched far again. */
const MOVED = 20;

/** A search done a bit at a time. */
type Search = Generator<void, Point | null>;

/** All of it at once. */
function now<T>(search: Generator<void, T>): T {
  for (;;) {
    const step = search.next();
    if (step.done) return step.value;
  }
}

/** The tiles round (cx, cy), square ring after square ring, `r` rings out. */
function* ring(cx: number, cy: number, r: number): Generator<[number, number]> {
  if (!r) return yield [cx, cy];
  for (let i = -r; i < r; i++) yield* [[cx + i, cy - r], [cx + r, cy + i], [cx - i, cy + r], [cx - r, cy - i]] as [number, number][];
}

/** What is known of where one thing is: kept from one step of the page to the next. */
interface Hunt {
  key: string;
  /** The nearest within NEAR tiles (null: none), and when it was looked for. */
  near: Point | null | undefined;
  at: number;
  /** The nearest on the map (null: none), and where the player stood. */
  far: Point | null | undefined;
  from: Point;
  search: { run: Search; far: boolean; from: Point } | null;
}

export class GuideSpot {
  /** A place for a post, looked for once a second. */
  private post: { item: string; at: number; tile: Point | null } | null = null;
  private hunt: Hunt | null = null;

  constructor(private scene: GameScene, private clock = () => performance.now()) {}

  /** Where the thing the tutorial speaks of is on the screen (above it), or null. */
  of(g: Guide, s: GameState, rules: Rules, view?: WorldView): ReturnType<Spot> {
    let at: Point | null = null, up = 1.4;
    if (g.place !== undefined) {
      const p = s.placed.find((q) => q.id === g.place), c = p && centerOf(p);
      // the middle of the site, where its drawing stands (tile (x, y) covers [x, x + 1])
      at = c ? { x: c.x + 0.5, y: c.y + 0.5 } : null;
    } else if (g.item && g.post) {
      const now = this.clock(), wanted = `${g.item}|${g.post}`;
      if (!this.post || this.post.item !== wanted || now - this.post.at > 1000) this.post = { item: wanted, at: now, tile: this.postSpot(g.post, s, rules, view) };
      // the place of a post is a place, not the bush that grows there
      at = this.post.tile;
    } else if (g.item) {
      const source = this.source(g.item, s, rules, view);
      if (source) at = source.at, up = source.up;
    }
    return at ? { ...this.screen(at, up), land: at } : null;
  }

  /**
   * The source of `item` the arrow points at, from what is known; the searches go on for SLICE ms. Null: none, or not
   * found yet. The near one is looked for once a second; the far one again only when another thing is asked, when it was
   * taken or when the player has walked MOVED tiles: "nothing anywhere" is kept the same way.
   */
  private source(item: string, s: GameState, rules: Rules, view?: WorldView): { at: Point; up: number } | null {
    const me = s.player;
    if (!me) return null;
    const key = `${item}|${s.seed}|${s.planet ?? ""}`;
    if (this.hunt?.key !== key) this.hunt = { key, near: undefined, at: 0, far: undefined, from: me, search: null };
    const h = this.hunt, start = this.clock(), land = this.scene.land;
    const gone = (t: Point) => tileKey(t.x, t.y) in s.harvested;
    if (h.near && (gone(h.near) || !land.plantAt(h.near.x, h.near.y))) h.near = undefined, h.search = null;
    if (h.far && gone(h.far)) h.far = undefined, h.search = null;
    if (!h.search) {
      if (h.near === undefined || start - h.at > 1000) h.search = { run: this.nearSearch(item, s, rules, view), far: false, from: me };
      else if (!h.near && (h.far === undefined || Math.hypot(me.x - h.from.x, me.y - h.from.y) > MOVED)) h.search = { run: this.farSearch(item, s, rules), far: true, from: me };
    }
    while (h.search) {
      const step = h.search.run.next();
      if (step.done) {
        if (h.search.far) h.far = step.value, h.from = h.search.from, h.search = null;
        else {
          h.near = step.value, h.at = start;
          // nothing close by: the map itself, unless what it said still holds
          const again = !h.near && (h.far === undefined || Math.hypot(me.x - h.from.x, me.y - h.from.y) > MOVED);
          h.search = again ? { run: this.farSearch(item, s, rules), far: true, from: me } : null;
        }
      }
      if (this.clock() - start >= SLICE) break;
    }
    if (h.near) {
      const plant = land.plantAt(h.near.x, h.near.y);
      return plant ? { at: land.placeOf(plant), up: Math.min(2.4, plant.height + 0.4) } : null;
    }
    // with no source close by, the arrow still shows the way, from the map itself
    const at = h.near === null && h.far ? this.placeAt(h.far) : null;
    return at ? { at, up: 1.4 } : null;
  }

  /** Where the arrow stands for a tile: on its plant, else in its middle. */
  private placeAt(t: Point): Point {
    const plant = this.scene.land.plantAt(t.x, t.y);
    return plant ? this.scene.land.placeOf(plant) : { x: t.x + 0.5 + this.scene.shift, y: t.y + 0.5 + this.scene.shift };
  }

  /** A point of the ground on the screen. */
  screen(at: Point, up = 1.4): { x: number; y: number; width: number; height: number } {
    const { width, height } = this.scene.camera.box(), v = this.scene.camera.screenOf(at, up);
    // behind the camera (on foot): the other way
    return { x: v.behind ? width - v.x : v.x, y: v.behind ? height - v.y : v.y, width, height };
  }

  /** Where the nearest source of `item` stands, for the camera: searched at once. */
  spotOf(item: string, s: GameState, rules: Rules, view?: WorldView): Point | null {
    const near = now(this.nearSearch(item, s, rules, view));
    if (near) {
      const plant = this.scene.land.plantAt(near.x, near.y);
      return plant ? this.scene.land.placeOf(plant) : null;
    }
    const far = now(this.farSearch(item, s, rules));
    return far && this.placeAt(far);
  }

  /**
   * The nearest place where the rules accept the post `id`, or null: the middle of its tiles, so that a click there
   * sets it down. The rules themselves are asked, the player supposed beside it.
   */
  postSpot(id: string, s: GameState, rules: Rules, view?: WorldView): Point | null {
    const me = s.player, def = rules.builds.find((b) => b.id === id), ex = def?.extractor, { models } = this.scene, model = def && models.modelOf(def, 0, def.age);
    if (!me || !def || !ex || !model || !view?.near) return null;
    const far = (p: Point) => Math.hypot(p.x - me.x, p.y - me.y), size = models.size(model), seen = new Set<string>();
    const sources = view.near(me.x, me.y, 80).filter((p) => postRule(rules, ex, p.sheet, p.label) !== undefined && !(tileKey(p.x, p.y) in s.harvested));
    let asked = 0;
    for (const t of sources.sort((a, b) => far(a) - far(b))) {
      for (const [dx, dy] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [3, 0], [-3, 0]]) {
        const cells = tilesOf(models, model, { x: t.x + dx, y: t.y + dy });
        const key = tileKey(cells[0].x, cells[0].y), mid = { x: cells[0].x + size.w / 2, y: cells[0].y + size.h / 2 };
        if (seen.has(key)) continue;
        seen.add(key);
        // the cheap checks first: the rules copy the whole game to answer
        if (hidden(s, cells[0].x, cells[0].y) || siteRefused(view, cells) || supplyAround(s, rules, view, ex, mid, cells)! < ex.need) continue;
        const no = reduce({ ...s, player: mid }, { type: "place", build: id, x: cells[0].x, y: cells[0].y, r: 0, cells }, rules, view).events.find((e) => e.type === "refused");
        // what is missing in the bag does not change the place
        if (!no || (no.type === "refused" && no.reason === "not_enough")) return mid;
        if (++asked > 40) return null;
      }
    }
    return null;
  }

  /** The tile of the nearest plant or rock that gives `item`, within NEAR tiles of the player. */
  private *nearSearch(item: string, s: GameState, rules: Rules, view?: WorldView): Search {
    const me = s.player;
    if (!me) return null;
    const cx = Math.floor(me.x), cy = Math.floor(me.y);
    let best: Point | null = null, bestD = Infinity, seen = 0;
    for (let r = 0; r <= NEAR && r <= bestD + 1; r++) {
      for (const [x, y] of ring(cx, cy, r)) {
        if (++seen % BATCH === 0) yield;
        const d = Math.hypot(x + 0.5 - me.x, y + 0.5 - me.y);
        if (d >= bestD || tileKey(x, y) in s.harvested) continue;
        const p = this.scene.land.plantAt(x, y);
        if (!p || !givesItem(harvestRuleFor(rules, p.sheet, p.label), item)) continue;
        // a building right beside would hide it: the click would open the building
        if (hidden(s, x, y)) continue;
        // never send the player into the river: what is across water is passed over
        if (view?.water?.(lineTo(me, { x, y })).length) continue;
        best = { x, y };
        bestD = d;
      }
    }
    return best;
  }

  /** Farther than that: the plants of the map itself, up to FAR tiles. Of two as near, the upper, then the left one. */
  private *farSearch(item: string, s: GameState, rules: Rules): Search {
    const me = s.player;
    if (!me) return null;
    const cx = Math.floor(me.x), cy = Math.floor(me.y);
    let best: Point | null = null, bestD = Infinity, seen = 0;
    // a tile of ring r is at least r - 1 away
    for (let r = 0; r <= FAR + 1 && r - 1 <= bestD; r++) {
      for (const [x, y] of ring(cx, cy, r)) {
        if (++seen % BATCH === 0) yield;
        const d = Math.hypot(x - me.x, y - me.y);
        if (d > FAR || d > bestD || d === bestD && best && (y > best.y || y === best.y && x > best.x) || tileKey(x, y) in s.harvested) continue;
        const p = this.scene.land.plantAt(x, y, true);
        if (p && givesItem(harvestRuleFor(rules, p.sheet, p.label), item)) best = { x, y }, bestD = d;
      }
    }
    return best;
  }
}
