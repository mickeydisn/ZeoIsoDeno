/**
 * The beasts of the iso world: the wild herds of the rules (the player hunts them), those of the pens, the wolves of an
 * evening and the horses of the relays, as the 3D flocks.ts. They graze and stroll round their place; where one is comes
 * from the clock alone, so a sprite is sent only when it does something else. The rules say who is there. Pure.
 */
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import { herdsNear } from "../../../../../../libs/engine/game/day/nourriture.ts";
import type { Point } from "../../../../../../libs/engine/game/types.ts";
import type { BeastGame } from "../../../../../../libs/web/gameUi/play/world/beasts.ts";
import type { PlantSeen } from "../../../../../../libs/web/gameUi/play/world/scene.ts";
import type { SceneSprite } from "../../../../../../iso-game/protocol/scene.ts";
import { dirOf } from "./walk.ts";

/** A wild beast as the player aims at it: the tile the rules harvest, and where it stands now. */
export type Prey = PlantSeen & { at: Point };

/** Tiles round the player where the wild ones are drawn. */
const REACH = 32;
/** How far a wild one strays from its tile, and one of a pen from the middle of the run (tiles). */
const ROAM = 0.7, RUN = 1.1;
/** Tiles a second, and the shortest and longest time (s) at one place, its walk included. */
const PACE = 0.55, STAY = 7, MORE = 8;
/** Seconds a hunted beast lies in the grass, and between two looks at who is near. */
const DOWN = 3, LOOK = 0.5;
const FPS = { walk: 9, eat: 3, stand: 1, lie: 1 };
/** How tall they stand, in tiles; a kind of the rules with no drawing of its own. */
/** The height aimed at, in tiles: the chest of the beast at its drawn size (scale.ts). */
const TALL: Record<string, number> = { horse: 0.6, deer: 0.7, cow: 0.46, sheep: 0.32, wolf: 0.32, boar: 0.29, hen: 0.22, rabbit: 0.22 }, AS: Record<string, string> = { goat: "sheep" };

/** A steady chance, 0 to 1, for a beast and one of its places. */
function chance(a: number, b: number, k: number): number {
  let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(k, 83492791);
  h = Math.imul(h ^ (h >>> 15), h | 1);
  return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
}

interface Wild {
  kind: string;
  prey: Prey;
}

export class BeastsIso {
  /** The wild ones drawn now. */
  prey: Prey[] = [];
  private wild = new Map<string, Wild>();
  private down = new Map<string, { thing: SceneSprite; until: number }>();
  private carts = new Map<number, { x: number; y: number; dir: SceneSprite["dir"] }>();
  private looked = -Infinity;

  /** `open`: a beast may stand on this tile. */
  constructor(private open: (x: number, y: number) => boolean) {}

  clear(): void {
    this.prey = [];
    this.wild.clear();
    this.down.clear();
    this.carts.clear();
    this.looked = -Infinity;
  }

  /** `now` in ms, `me` the player's place, `way`: how the carrier `id` is drawn, for its horse to go with it. */
  things(g: BeastGame, me: Point, now: number, way?: (id: number) => { x: number; y: number; dir: SceneSprite["dir"]; move?: { x: number; y: number; ms: number } } | undefined): SceneSprite[] {
    const out: SceneSprite[] = [];
    if (now - this.looked > LOOK * 1000) this.looked = now, this.look(g, me);
    for (const [tile, w] of this.wild) {
      const { x, y } = w.prey, thing = this.stroll(`beast-${tile}`, w.kind, { x, y }, ROAM, x, y, now);
      if (tile in g.harvested) {
        const { move: _, fps: __, ...still } = thing;
        this.down.set(tile, { thing: { ...still, x: w.prey.at.x - 0.5, y: w.prey.at.y - 0.5, label: `beast_${w.kind}_lie` }, until: now + DOWN * 1000 });
        this.wild.delete(tile);
        continue;
      }
      out.push(thing);
      w.prey.at = placeOf(thing, now, this.since);
    }
    this.prey = [...this.wild.values()].map((w) => w.prey);
    for (const [tile, d] of this.down) now > d.until ? this.down.delete(tile) : out.push(d.thing);
    // the run in front of each pen
    for (const p of g.pens) {
      for (let i = 0; i < p.heads; i++) out.push(this.stroll(`pen-${p.id}-${i}`, AS[p.kind] ?? p.kind, { x: p.x, y: p.y + 2.5 }, RUN, p.id, i, now));
    }
    const alive = new Set<number>();
    for (const c of g.carts) {
      alive.add(c.id);
      const by = way?.(c.id);
      if (by) {
        const [fx, fy] = AHEAD[by.dir], front = (p: Point): Point => ({ x: p.x + fx * 0.45, y: p.y + fy * 0.45 });
        out.push({ kind: "sprite", id: `cart-${c.id}`, label: "beast_horse_walk", ...front(by), w: 1, h: 1, dir: by.dir, fps: FPS.walk, ...(by.move ? { move: { ...front(by.move), ms: by.move.ms } } : {}) });
        continue;
      }
      const was = this.carts.get(c.id), dx = c.x - (was?.x ?? c.x), dy = c.y - (was?.y ?? c.y), moved = Math.hypot(dx, dy) > 1e-3;
      const dir = moved ? dirOf(dx, dy) : was?.dir ?? "S", [ax, ay] = AHEAD[dir];
      this.carts.set(c.id, { x: c.x, y: c.y, dir });
      out.push({ kind: "sprite", id: `cart-${c.id}`, label: "beast_horse_walk", x: c.x + ax * 0.45, y: c.y + ay * 0.45, w: 1, h: 1, dir, fps: FPS.walk });
    }
    for (const id of this.carts.keys()) if (!alive.has(id)) this.carts.delete(id);
    return out;
  }

  private look(g: BeastGame, me: Point): void {
    const wanted = new Set<string>();
    for (const herd of herdsNear(g.seed, me.x, me.y, REACH)) {
      const kind = AS[herd.kind] ?? herd.kind;
      for (const b of herd.beasts) {
        const tile = tileKey(b.x, b.y);
        if (Math.hypot(b.x - me.x, b.y - me.y) > REACH) continue;
        // one just taken stays known until it is laid down
        if (tile in g.harvested ? !this.wild.has(tile) : !this.open(b.x, b.y)) continue;
        wanted.add(tile);
        if (!this.wild.has(tile)) this.wild.set(tile, { kind, prey: { x: b.x, y: b.y, sheet: b.sheet, label: b.label, height: TALL[kind] ?? 0.45, tree: false, at: { x: b.x + 0.5, y: b.y + 0.5 } } });
      }
    }
    for (const tile of this.wild.keys()) if (!wanted.has(tile)) this.wild.delete(tile);
  }

  /** When the walk of the last `stroll` began (ms). */
  private since = 0;

  /** Where the beast (a, b) is at `now`: it walks to a new place, then grazes or looks round there. */
  private stroll(id: string, kind: string, home: Point, roam: number, a: number, b: number, now: number): SceneSprite {
    const long = (STAY + MORE * chance(a, b, 1)) * 1000, t = now + chance(a, b, 2) * long, n = Math.floor(t / long), u = t - n * long;
    const at = (k: number): Point => {
      const turn = chance(a, b, k * 2 + 11) * Math.PI * 2, r = Math.sqrt(chance(a, b, k * 2 + 12)) * roam;
      const p = { x: Math.round((home.x + Math.cos(turn) * r) * 100) / 100, y: Math.round((home.y + Math.sin(turn) * r) * 100) / 100 };
      return this.open(Math.floor(p.x + 0.5), Math.floor(p.y + 0.5)) ? p : home;
    };
    const from = at(n - 1), to = at(n), ms = Math.round(Math.hypot(to.x - from.x, to.y - from.y) / PACE * 1000);
    this.since = now - u;
    const base = { kind: "sprite" as const, id, w: 1, h: 1, dir: ms ? dirOf(to.x - from.x, to.y - from.y) : "S" as const };
    if (u < ms) return { ...base, ...from, label: `beast_${kind}_walk`, fps: FPS.walk, move: { ...to, ms } };
    const does = chance(a, b, n + 5) < 0.65 ? "eat" : "stand";
    return { ...base, ...to, label: `beast_${kind}_${does}`, fps: FPS[does] };
  }
}

/** The middle of a beast's body now; its walk began at `since`. */
function placeOf(s: SceneSprite, now: number, since: number): Point {
  const k = s.move ? Math.min(1, (now - since) / s.move.ms) : 0;
  return { x: s.x + ((s.move?.x ?? s.x) - s.x) * k + 0.5, y: s.y + ((s.move?.y ?? s.y) - s.y) * k + 0.5 };
}

/** The step on the map of each direction of the screen. */
const D = Math.SQRT1_2;
const AHEAD: Record<string, [number, number]> = { N: [D, D], NE: [1, 0], E: [D, -D], SE: [0, -1], S: [-D, -D], SW: [-1, 0], W: [-D, D], NW: [0, 1] };
