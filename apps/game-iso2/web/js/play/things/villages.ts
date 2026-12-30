/**
 * The outposts of the neighbour villages: grown and sited when the player comes near (a far one costs
 * nothing), then what of them is drawn, lit and walked into. Sited once for a game: nothing is saved.
 */
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import { placeOf } from "../../../../../../libs/engine/game/goals/parts.ts";
import type { GameState, Point, Rules } from "../../../../../../libs/engine/game/types.ts";
import type { NeighbourDef } from "../../../../../../libs/engine/game/types/world.ts";
import type { GameLand } from "../../../../../../libs/engine/generator/map/land.ts";
import type { VillagePlan, VillageSite } from "../../../../../../libs/engine/generator/map/lands/villageSite.ts";
import type { LandChange, SceneLight, SceneMark } from "../../../../../../iso-game/protocol/scene.ts";
import type { Solids } from "../../../../../../libs/engine/game/people/solids.ts";

/** A village is made when the player is this near its place: farther than anything he can build. */
const NEAR = 110;
/** Tiles from the trading house where the click and the key answer. */
const DOOR = 3;
/** Px at zoom 1 of one level of an item (render/utils/drawAsset.ts). */
const ITEM_PX = 39;
/**
 * An outpost fence in collision, from the tile side: how far it reaches inside (a way one tile wide between two fences
 * stays open) and outside (thick: a long frame must not jump it).
 */
const WALL_IN = 0.25, WALL_OUT = 0.45;

type Parts = VillagePlan["parts"];
/** Grows the parts of a village (its outpost); answers once, later. */
export type Grow = (def: NeighbourDef, done: (parts: Parts) => void) => void;

/** The worker that grows them, started with the first one asked for. */
export function growInWorker(): Grow {
  let worker: Worker | null = null;
  const waiting = new Map<string, (parts: Parts) => void>();
  return (def, done) => {
    if (!worker) {
      worker = new Worker(new URL("/game-iso2/js/play/things/villageWorker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<{ id: string; parts: Parts }>) => waiting.get(data.id)?.(data.parts);
    }
    waiting.set(def.id, done);
    worker.postMessage({ id: def.id, spec: def.outpost });
  };
}

export class Villages {
  private grown = new Map<string, Parts | "asked">();
  /** Sited, or found to have no ground. */
  private done = new Map<string, VillageSite | null>();
  /** What is drawn of each, as last sent. */
  private shown = new Map<string, string>();

  constructor(private land: () => GameLand, private grow: Grow) {}

  get sites(): VillageSite[] {
    return [...this.done.values()].filter((v): v is VillageSite => !!v);
  }

  /** Forgets this land's villages; the change to send takes their pictures away. */
  clear(): LandChange["things"] {
    const gone = [...this.shown.keys()].map((owner) => ({ owner, things: [] }));
    this.done.clear();
    this.shown.clear();
    this.land().setVillages([]);
    return gone;
  }

  /** Sites the villages near `me` whose buildings are grown, and asks for the others. True: one more stands. */
  update(s: GameState, rules: Rules, me: Point): boolean {
    let more = false;
    if (s.planet) return more;
    for (const def of rules.neighbours ?? []) {
      if (!def.outpost || def.age > s.age || this.done.has(def.id)) continue;
      const at = placeOf(s, rules, def);
      if (Math.hypot(at.x - me.x, at.y - me.y) > NEAR) continue;
      const parts = this.grown.get(def.id);
      if (!parts) {
        this.grown.set(def.id, "asked");
        this.grow(def, (made) => this.grown.set(def.id, made));
      } else if (parts !== "asked") {
        const site = this.land().siteVillage({ id: def.id, name: def.name, at, seed: def.outpost.seed, parts }, s);
        this.done.set(def.id, site);
        if (site) this.land().setVillages(this.sites), more = true;
      }
    }
    return more;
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
    const out: Solids["boxes"] = [], fences: Solids["boxes"] = [], m = 0.12, i = WALL_IN, o = WALL_OUT;
    for (const v of this.sites) {
      if (Math.abs(v.at.x - x) > 40 || Math.abs(v.at.y - y) > 40) continue;
      for (const t of v.tiles) {
        if (Math.abs(t.x + 0.5 - x) >= 2 || Math.abs(t.y + 0.5 - y) >= 2) continue;
        const whole = t.solid === "house" || (t.solid && !t.walls);
        if (whole && !paths[tileKey(t.x, t.y)]) out.push({ x0: t.x + m, z0: t.y + m, x1: t.x + 1 - m, z1: t.y + 1 - m });
        const w = t.walls ?? 0;
        // a little past both ends, so that two sides close their corner
        if (w & 1) fences.push({ x0: t.x + 1 - i, z0: t.y - i, x1: t.x + 1 + o, z1: t.y + 1 + i });
        if (w & 2) fences.push({ x0: t.x - i, z0: t.y + 1 - i, x1: t.x + 1 + i, z1: t.y + 1 + o });
        if (w & 4) fences.push({ x0: t.x - o, z0: t.y - i, x1: t.x + i, z1: t.y + 1 + i });
        if (w & 8) fences.push({ x0: t.x - i, z0: t.y - o, x1: t.x + 1 + i, z1: t.y + i });
      }
    }
    // the fences last: they have the last word in `pushOut`
    return [...out, ...fences];
  }

  /** The village whose trading house the player (or a tile) is at, or null. */
  atDoor(p: Point): VillageSite | null {
    return this.sites.find((v) => v.tradeTiles.some((k) => {
      const [x, y] = k.split(",").map(Number);
      return Math.abs(x + 0.5 - p.x) <= DOOR && Math.abs(y + 0.5 - p.y) <= DOOR;
    })) ?? null;
  }

  /** Its name over each trading house, with the key when the player is at it. */
  marks(me: Point, key: string): SceneMark[] {
    const here = this.atDoor(me);
    return this.sites.map((v) => ({ kind: "mark", id: `village-${v.id}`, shape: "text", x: v.trade.x, y: v.trade.y, w: 1, h: 1, up: 100, text: v === here ? `${v.name} · ${key} : commercer` : v.name }));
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
