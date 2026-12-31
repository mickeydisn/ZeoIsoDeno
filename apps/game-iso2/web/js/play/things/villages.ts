/**
 * The outposts of the neighbour villages: grown and sited when the player comes near (a far one costs
 * nothing), then what of them is drawn, lit and walked into. Sited once for a game; a grown one stays where it is.
 */
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import { revealed } from "../../../../../../libs/engine/game/land/fog.ts";
import { placeOf } from "../../../../../../libs/engine/game/goals/parts.ts";
import type { GameState, Point, Rules } from "../../../../../../libs/engine/game/types.ts";
import type { NeighbourDef } from "../../../../../../libs/engine/game/types/world.ts";
import type { GameLand } from "../../../../../../libs/engine/generator/map/land.ts";
import type { VillagePlan, VillageSite } from "../../../../../../libs/engine/generator/map/lands/villageSite.ts";
import type { LandChange, SceneLight, SceneMark } from "../../../../../../iso-game/protocol/scene.ts";
import { type Solids, tileBoxes } from "../../../../../../libs/engine/game/people/solids.ts";

/** A village is made once its place is found (a road may be opened from afar), or when the player is this near. */
const NEAR = 110;
/** Tiles from the trading house where the click and the key answer. */
const DOOR = 3;
/** Ms of one picture given to looking for a village's ground. */
const SITE_MS = 4;
/** Px at zoom 1 of one level of an item (render/utils/drawAsset.ts). */
const ITEM_PX = 39;
/**
 * An outpost fence in collision, from the tile side: how far it reaches inside (a way one tile wide between two fences
 * stays open) and outside (thick: a long frame must not jump it).
 */
const WALL_IN = 0.25, WALL_OUT = 0.45;

type Sizes = NonNullable<VillagePlan["sizes"]>;
/** Grows the parts of a village (its outpost) at each of its sizes; answers once, later. */
export type Grow = (def: NeighbourDef, done: (sizes: Sizes) => void) => void;

/** The worker that grows them, started with the first one asked for. */
export function growInWorker(): Grow {
  let worker: Worker | null = null;
  const waiting = new Map<string, (sizes: Sizes) => void>();
  return (def, done) => {
    if (!worker) {
      worker = new Worker(new URL("/game-iso2/js/play/things/villageWorker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<{ id: string; sizes: Sizes }>) => waiting.get(data.id)?.(data.sizes);
    }
    waiting.set(def.id, done);
    worker.postMessage({ id: def.id, spec: def.outpost });
  };
}

/** Does the ground of this village hold a building or a path that `from` had not? */
function laidOn(site: VillageSite, from: GameState, s: GameState): boolean {
  if (from.paths !== s.paths && [...site.plot].some((k) => s.paths[k] && !from.paths[k])) return true;
  const plot = new Set(site.plot), known = new Set(from.placed.map((p) => p.id));
  return s.placed.some((p) => !known.has(p.id) && p.cells.some((c) => plot.has(tileKey(c.x, c.y))));
}

export class Villages {
  private grown = new Map<string, Sizes | "asked">();
  /** Sited, or found to have no ground. */
  private done = new Map<string, VillageSite | null>();
  /** What is drawn of each, as last sent. */
  private shown = new Map<string, string>();
  /** The village whose ground is being looked for, and the game when the search began. */
  private siting: { id: string; again: boolean; from: GameState; steps: Generator<void, VillageSite | null> } | null = null;

  constructor(private land: () => GameLand, private grow: Grow) {}

  get sites(): VillageSite[] {
    return [...this.done.values()].filter((v): v is VillageSite => !!v);
  }

  /** Forgets this land's villages; the change to send takes their pictures away. */
  clear(): LandChange["things"] {
    const gone = [...this.shown.keys()].map((owner) => ({ owner, things: [] }));
    this.done.clear();
    this.shown.clear();
    this.siting = null;
    this.land().setVillages([]);
    return gone;
  }

  /** All of them stand from the start of the game; the age each opens at. */
  private opens = new Map<string, number>();
  private age = 1;
  /** The age this village waits for, or 0: it is open. */
  private waits = (id: string): number => (this.opens.get(id) ?? 1) > this.age ? this.opens.get(id)! : 0;

  /** Sites the villages near `me` whose buildings are grown, one at a time over several calls, asks for the others, and grows those whose size changed. True: one changed. */
  update(s: GameState, rules: Rules, me: Point): boolean {
    if (s.planet) return false;
    this.age = s.age;
    for (const def of rules.neighbours ?? []) {
      this.opens.set(def.id, def.age);
      if (!def.outpost) continue;
      const size = s.neighbours?.[def.id]?.size ?? 1, old = this.done.get(def.id);
      if (old === null || old && old.size === Math.min(size, old.most)) continue;
      const at = placeOf(s, rules, def);
      if (!old && Math.hypot(at.x - me.x, at.y - me.y) > NEAR && !revealed(s, rules, at.x, at.y)) continue;
      const sizes = this.grown.get(def.id);
      if (!sizes) {
        this.grown.set(def.id, "asked");
        this.grow(def, (made) => this.grown.set(def.id, made));
      } else if (sizes !== "asked" && !this.siting) {
        this.siting = { id: def.id, again: !!old, from: s, steps: this.land().villageSteps({ id: def.id, name: def.name, at, seed: def.outpost.seed, sizes, size, fixed: old?.at }, s) };
      }
    }
    return this.site(s);
  }

  /** Goes on with the village being sited. True: it now stands, or changed. */
  private site(s: GameState): boolean {
    if (!this.siting) return false;
    const { id, again, from, steps } = this.siting, until = performance.now() + SITE_MS;
    let step = steps.next();
    while (!step.done && performance.now() < until) step = steps.next();
    if (!step.done) return false;
    this.siting = null;
    // something was laid there meanwhile: looked for again
    if (step.value && laidOn(step.value, from, s)) return false;
    this.done.set(id, step.value);
    // to be sent again
    if (again) this.shown.set(id, "?");
    if (!step.value && !again) return false;
    this.land().setVillages(this.sites);
    return true;
  }

  /** The pictures that changed since the last call: a tile a path runs on is left bare, but for a fence. */
  things(s: GameState): LandChange["things"] {
    const out: NonNullable<LandChange["things"]> = [];
    for (const v of this.sites) {
      const paths = v.tiles.filter((t) => s.paths[tileKey(t.x, t.y)]).map((t) => tileKey(t.x, t.y)).join(";");
      if (this.shown.get(v.id) === paths) continue;
      this.shown.set(v.id, paths);
      const things = v.tiles.filter((t) => t.walls || !s.paths[tileKey(t.x, t.y)]).flatMap((t) => t.items.map((i) => ({ key: i.key, x: t.x + i.ox, y: t.y + i.oy, up: i.up * ITEM_PX, full: i.full, floor: i.floor })));
      out.push({ owner: v.id, things });
    }
    return out.length ? out : undefined;
  }

  /** The walls near a point. A house tile is taken whole, unless a path runs on it; an outpost fence stands whatever. */
  solids(x: number, y: number, paths: GameState["paths"]): Solids["boxes"] {
    const whole: { x: number; y: number }[] = [], fences: Solids["boxes"] = [], i = WALL_IN, o = WALL_OUT;
    for (const v of this.sites) {
      if (Math.abs(v.at.x - x) > 64 || Math.abs(v.at.y - y) > 64) continue;
      for (const t of v.tiles) {
        if (Math.abs(t.x + 0.5 - x) >= 2 || Math.abs(t.y + 0.5 - y) >= 2) continue;
        if ((t.solid === "house" || (t.solid && !t.walls)) && !paths[tileKey(t.x, t.y)]) whole.push(t);
        const w = t.walls ?? 0;
        // a little past both ends, so that two sides close their corner
        if (w & 1) fences.push({ x0: t.x + 1 - i, z0: t.y - i, x1: t.x + 1 + o, z1: t.y + 1 + i });
        if (w & 2) fences.push({ x0: t.x - i, z0: t.y + 1 - i, x1: t.x + 1 + i, z1: t.y + 1 + o });
        if (w & 4) fences.push({ x0: t.x - o, z0: t.y - i, x1: t.x + i, z1: t.y + 1 + i });
        if (w & 8) fences.push({ x0: t.x - i, z0: t.y - o, x1: t.x + 1 + i, z1: t.y + i });
      }
    }
    // the fences last: they have the last word in `pushOut`
    return [...tileBoxes(whole, 0.12), ...fences];
  }

  /** The open village on whose ground this tile is, or null. */
  at(x: number, y: number): VillageSite | null {
    const tx = Math.floor(x), ty = Math.floor(y);
    return this.sites.find((v) => !this.waits(v.id) && v.tiles.some((t) => t.x === tx && t.y === ty)) ?? null;
  }

  /** The open village whose trading house the player (or a tile) is at, or null. */
  atDoor(p: Point): VillageSite | null {
    return this.sites.find((v) => !this.waits(v.id) && v.tradeTiles.some((k) => {
      const [x, y] = k.split(",").map(Number);
      return Math.abs(x + 0.5 - p.x) <= DOOR && Math.abs(y + 0.5 - p.y) <= DOOR;
    })) ?? null;
  }

  /** Its name over each trading house, with the key when the player is at it, or the age it opens at. */
  marks(me: Point, key: string): SceneMark[] {
    const here = this.atDoor(me);
    return this.sites.map((v) => ({ kind: "mark", id: `village-${v.id}`, shape: "text", x: v.trade.x, y: v.trade.y, w: 1, h: 1, up: 100, text: v === here ? `${v.name} · ${key} : commercer` : this.waits(v.id) ? `${v.name} · âge ${this.waits(v.id)}` : v.name }));
  }

  /** A lamp in each building, lit with the night. */
  lights(): SceneLight[] {
    return this.sites.flatMap((v) => {
      const parts = new Map<number, Point[]>();
      for (const t of v.tiles) if (t.solid === "house") parts.set(t.part, [...parts.get(t.part) ?? [], t]);
      return [...parts.values()].map((ts) => ({ x: ts.reduce((n, t) => n + t.x, 0) / ts.length + 0.5, y: ts.reduce((n, t) => n + t.y, 0) / ts.length + 0.5, r: 3 }));
    });
  }
}
