/**
 * The growing buildings (libs/engine/game/growing.ts) as the page shows them: their tiles, walls and lamps, the
 * closed part set aside while one grows, and the new tiles that come one by one once it has grown.
 */
import { tileKey } from "../../../../../libs/engine/game/graph.ts";
import type { GrowAnswer, GrowAsk, GrowCell } from "../../../../../libs/engine/game/growTypes.ts";
import type { Solids } from "../../../../../libs/engine/game/solids.ts";
import type { GameState, Placed, Point } from "../../../../../libs/engine/game/types.ts";
import { normalizeConfig } from "../../../../../libs/engine/generator/building/config/normalize.ts";
import { layoutOf } from "../../../../../libs/engine/generator/building/grow/layout.ts";
import type { BuildingConfig } from "../../../../../libs/engine/generator/building/types.ts";
import type { LayoutTile } from "../../../../../libs/engine/generator/building/villageLayout.ts";
import type { LandChange, SceneLight, SceneMark } from "../../../../../iso-game/protocol/scene.ts";

/** Px at zoom 1 of one level of an item (render/utils/drawAsset.ts). */
const ITEM_PX = 39;
/** Seconds between two new tiles, and the most a whole growth is shown over. */
const PER_TILE = 0.12, LONGEST = 4;

interface Shown {
  /** Grown cells drawn, and how many there are; less while the new ones come. */
  n: number;
  total: number;
  /** New cells a second. */
  rate: number;
  key: string;
  tiles: LayoutTile[];
}

/** The tiles of a config, asked once of the server. */
export function fetchConfigs(): Promise<Map<string, BuildingConfig>> {
  return fetch("/building-config/api/buildings", { cache: "no-store" })
    .then((r) => r.ok ? r.json() : Promise.reject(new Error(`status ${r.status}`)))
    .then((list: BuildingConfig[]) => new Map(list.map((c) => [c.id, normalizeConfig(c)])));
}

/** Grows off the page; `done` is called once, or never if it failed. */
export type GrowOff = (ask: GrowAsk, done: (answer: GrowAnswer) => void) => void;

export function growOffPage(): GrowOff {
  let worker: Worker | null = null, n = 0;
  const waiting = new Map<number, (answer: GrowAnswer) => void>();
  return (ask, done) => {
    if (!worker) {
      worker = new Worker(new URL("./growWorker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<{ n: number; answer: GrowAnswer }>) => (waiting.get(data.n)?.(data.answer), waiting.delete(data.n));
    }
    waiting.set(++n, done);
    worker.postMessage({ n, ask });
  };
}

export class Growings {
  private configs = new Map<string, BuildingConfig>();
  private asked = false;
  private shown = new Map<number, Shown>();
  private dirty = new Set<number>();
  private gone: number[] = [];

  /** `configOf`: the building config of a build (`BuildDef.grows.config`). */
  constructor(private configOf: (build: string) => string | undefined, private load: () => Promise<Map<string, BuildingConfig>> = fetchConfigs) {}

  /** Forgets the game: the change to send takes the pictures away. */
  clear(): LandChange["things"] {
    const out = [...this.shown.keys()].map((id) => ({ owner: `grow-${id}`, things: [] }));
    this.shown.clear();
    this.dirty.clear();
    this.gone = [];
    return out;
  }

  /** Reads the state again; `dt`: real seconds, so a paused or hurried game shows the growth at the same pace. */
  update(s: GameState, dt: number): void {
    const alive = new Set<number>();
    for (const p of s.placed) {
      const g = p.grow, config = g?.grown.length ? this.configOf(p.build) : undefined;
      if (!g || !config) continue;
      const cfg = this.configs.get(config);
      if (!cfg) {
        this.fetch();
        continue;
      }
      alive.add(p.id);
      const total = g.grown.length, was = this.shown.get(p.id);
      // seen for the first time: as it is, with no show
      const now: Shown = was ?? { n: total, total, rate: 0, key: "", tiles: [] };
      if (was && total > was.total) now.rate = Math.max(1 / PER_TILE, (total - was.n) / LONGEST);
      now.total = total;
      now.n = now.rate ? Math.min(total, now.n + now.rate * dt) : total;
      if (now.n >= total) now.rate = 0;
      // what closes it is thrown away while it grows, and comes back when the last new tile is there
      const open = now.n < total || !!g.order?.units.length && (g.order.since !== undefined || !!g.order.asked);
      const count = Math.floor(now.n), key = `${count},${open ? 0 : g.closed.length},${total}`;
      if (key !== now.key) {
        now.key = key;
        const cells: GrowCell[] = g.grown.slice(0, count);
        now.tiles = layoutOf(cfg, g.names, cells, open ? [] : g.closed).map((t) => ({ ...t, x: t.x + p.x, y: t.y + p.y }));
        this.dirty.add(p.id);
      }
      this.shown.set(p.id, now);
    }
    for (const id of this.shown.keys()) {
      if (alive.has(id)) continue;
      this.shown.delete(id);
      this.gone.push(id);
    }
  }

  private fetch(): void {
    if (this.asked) return;
    this.asked = true;
    this.load().then((c) => (this.configs = c), (e) => console.warn("Building configs not read:", e));
  }

  /** The pictures that changed since the last call. */
  things(): LandChange["things"] {
    const out: NonNullable<LandChange["things"]> = this.gone.map((id) => ({ owner: `grow-${id}`, things: [] }));
    for (const id of this.dirty) {
      const things = this.shown.get(id)?.tiles.flatMap((t) => t.items.map((i) => ({ key: i.key, x: t.x + i.ox, y: t.y + i.oy, up: i.up * ITEM_PX })));
      if (things) out.push({ owner: `grow-${id}`, things });
    }
    this.dirty.clear();
    this.gone = [];
    return out.length ? out : undefined;
  }

  /** Is this building drawn by its tiles? */
  has(id: number): boolean {
    return this.shown.has(id);
  }

  /** The walls near a point. */
  solids(x: number, y: number): Solids["boxes"] {
    const out: Solids["boxes"] = [], m = 0.12;
    for (const { tiles } of this.shown.values()) {
      for (const t of tiles) {
        if (t.solid && Math.abs(t.x + 0.5 - x) < 2 && Math.abs(t.y + 0.5 - y) < 2) out.push({ x0: t.x + m, z0: t.y + m, x1: t.x + 1 - m, z1: t.y + 1 - m });
      }
    }
    return out;
  }

  /** The tiles of the yards, that lie on packed earth. */
  yards(): Set<string> {
    return new Set([...this.shown.values()].flatMap(({ tiles }) => tiles.filter((t) => t.items.every((i) => i.key.includes("yard_"))).map((t) => tileKey(t.x, t.y))));
  }

  /** A lamp in each, lit with the night. */
  lights(): SceneLight[] {
    return [...this.shown.values()].flatMap(({ tiles }) => {
      const house = tiles.filter((t) => t.solid === "house"), n = house.length;
      return n ? [{ x: house.reduce((a, t) => a + t.x, 0) / n + 0.5, y: house.reduce((a, t) => a + t.y, 0) / n + 0.5, r: 3 }] : [];
    });
  }

  /** The bar over those that are growing. `seconds`: how long the order of `p` takes. */
  marks(s: GameState, seconds: (p: Placed) => number): SceneMark[] {
    return s.placed.flatMap((p): SceneMark[] => {
      const o = p.grow?.order, total = o?.units.length && o.since !== undefined ? seconds(p) : 0;
      return total ? [{ kind: "mark", id: `grow-bar-${p.id}`, shape: "bar", x: p.x, y: p.y, w: 1, h: 1, up: 70, value: Math.min(1, o!.since! / total), color: "#ffc94a" }] : [];
    });
  }

  /** A tile of a building grown, for the pictures that stand above their ground. */
  tileOf(p: Point): number | null {
    const k = tileKey(p.x, p.y);
    for (const [id, { tiles }] of this.shown) if (tiles.some((t) => tileKey(t.x, t.y) === k)) return id;
    return null;
  }
}
