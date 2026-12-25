/**
 * The neighbour villages that stand in buildings: grown and sited when the player comes near (a far one costs
 * nothing), then what of them is drawn, lit and walked into. Sited once for a game: nothing is saved.
 */
import { tileKey } from "../../../../../libs/engine/game/graph.ts";
import { placeOf } from "../../../../../libs/engine/game/parts.ts";
import type { GameState, Point, Rules } from "../../../../../libs/engine/game/types.ts";
import type { NeighbourDef } from "../../../../../libs/engine/game/worldTypes.ts";
import type { LayoutTile } from "../../../../../libs/engine/generator/building/villageLayout.ts";
import type { GameLand } from "../../../../../libs/engine/generator/map/land.ts";
import type { VillageSite } from "../../../../../libs/engine/generator/map/villageSite.ts";
import type { LandChange, SceneLight, SceneMark } from "../../../../../iso-game/protocol/scene.ts";
import type { Solids } from "../../../../../libs/engine/game/solids.ts";

/** A village is made when the player is this near its place: farther than anything he can build. */
const NEAR = 110;
/** Tiles from the trading house where the click and the key answer. */
const DOOR = 3;
/** Px at zoom 1 of one level of an item (render/utils/drawAsset.ts). */
const ITEM_PX = 39;

/** Grows the layouts of a village; answers once, later. */
export type Grow = (def: NeighbourDef, done: (layouts: LayoutTile[][]) => void) => void;

/** The worker that grows them, started with the first one asked for. */
export function growInWorker(): Grow {
  let worker: Worker | null = null;
  const waiting = new Map<string, (layouts: LayoutTile[][]) => void>();
  return (def, done) => {
    if (!worker) {
      worker = new Worker(new URL("./villageWorker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<{ id: string; layouts: LayoutTile[][] }>) => waiting.get(data.id)?.(data.layouts);
    }
    waiting.set(def.id, done);
    worker.postMessage({ id: def.id, specs: def.buildings });
  };
}

export class Villages {
  private layouts = new Map<string, LayoutTile[][] | "asked">();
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
      if (!def.buildings?.length || def.age > s.age || this.done.has(def.id)) continue;
      const at = placeOf(s, rules, def);
      if (Math.hypot(at.x - me.x, at.y - me.y) > NEAR) continue;
      const made = this.layouts.get(def.id);
      if (!made) {
        this.layouts.set(def.id, "asked");
        this.grow(def, (layouts) => this.layouts.set(def.id, layouts));
      } else if (made !== "asked") {
        const parts = def.buildings.map((spec, i) => ({ spec, layout: made[i] ?? [] }));
        const site = this.land().siteVillage({ id: def.id, name: def.name, at, parts }, s);
        this.done.set(def.id, site);
        if (site) this.land().setVillages(this.sites), more = true;
      }
    }
    return more;
  }

  /** The pictures that changed since the last call: a tile a path runs on is left bare. */
  things(s: GameState): LandChange["things"] {
    const out: NonNullable<LandChange["things"]> = [];
    for (const v of this.sites) {
      const paths = v.tiles.filter((t) => s.paths[tileKey(t.x, t.y)]).map((t) => tileKey(t.x, t.y)).join(";");
      if (this.shown.get(v.id) === paths) continue;
      this.shown.set(v.id, paths);
      const things = v.tiles.filter((t) => !s.paths[tileKey(t.x, t.y)]).flatMap((t) => t.items.map((i) => ({ key: i.key, x: t.x + i.ox, y: t.y + i.oy, up: i.up * ITEM_PX })));
      out.push({ owner: v.id, things });
    }
    return out.length ? out : undefined;
  }

  /** The walls near a point. */
  solids(x: number, y: number, paths: GameState["paths"]): Solids["boxes"] {
    const out: Solids["boxes"] = [], m = 0.12;
    for (const v of this.sites) {
      if (Math.abs(v.at.x - x) > 40 || Math.abs(v.at.y - y) > 40) continue;
      for (const t of v.tiles) {
        if (t.solid && Math.abs(t.x + 0.5 - x) < 2 && Math.abs(t.y + 0.5 - y) < 2 && !paths[tileKey(t.x, t.y)]) out.push({ x0: t.x + m, z0: t.y + m, x1: t.x + 1 - m, z1: t.y + 1 - m });
      }
    }
    return out;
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
