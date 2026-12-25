/**
 * The growing buildings (libs/engine/game/growing.ts) as the page shows them: their tiles, walls and lamps, the
 * closed part set aside while one grows, and the new tiles that come one by one once it has grown.
 */
import { tileKey } from "../../../../../libs/engine/game/graph.ts";
import type { GrowAnswer, GrowAsk, GrowCell } from "../../../../../libs/engine/game/growTypes.ts";
import type { Solids } from "../../../../../libs/engine/game/solids.ts";
import type { GameState, Placed, Point } from "../../../../../libs/engine/game/types.ts";
import { LEVEL_PX } from "../../../../../libs/engine/iso/view.ts";
import { isYard, type Wave, waveAt, waveSeconds } from "./wave.ts";
import { normalizeConfig } from "../../../../../libs/engine/generator/building/config/normalize.ts";
import { layoutOf } from "../../../../../libs/engine/generator/building/grow/layout.ts";
import type { BuildingConfig } from "../../../../../libs/engine/generator/building/types.ts";
import type { LayoutTile } from "../../../../../libs/engine/generator/building/villageLayout.ts";
import type { LandChange, SceneLight, SceneMark, SceneSprite } from "../../../../../iso-game/protocol/scene.ts";

/** Px at zoom 1 of one level of an item (render/utils/drawAsset.ts). */
const ITEM_PX = 39;

interface Shown {
  total: number;
  key: string;
  /** As the state has it: what is walked into, lit, and drawn when no wave runs. */
  tiles: LayoutTile[];
  /** `wait`: seconds it still holds for its closes; `asked`: how many are not there yet. */
  wave?: Wave & { t: number; wait: number; asked: number; after: (Map<string, LayoutTile> | undefined)[] };
}

/** The closes shown in a wave, at most, and the seconds it waits for them. */
const STAGES = 12, WAIT = 1.5;

/** Closes a copy of the first `grown` cells of a building, off the page; `done` once, or never if it failed. */
export type CloseOff = (p: Placed, grown: GrowCell[], done: (answer: GrowAnswer) => void) => void;

const byTile = (tiles: LayoutTile[]) => new Map(tiles.map((t) => [tileKey(t.x, t.y), t]));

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
  /** Seen with nothing grown yet: their start comes with a wave. */
  private bare = new Set<number>();

  /** `configOf`: the building config of a build (`BuildDef.grows.config`). */
  constructor(private configOf: (build: string) => string | undefined, private load: () => Promise<Map<string, BuildingConfig>> = fetchConfigs, private close?: CloseOff) {}

  /** Forgets the game: the change to send takes the pictures away. */
  clear(): LandChange["things"] {
    const out = [...this.shown.keys()].map((id) => ({ owner: `grow-${id}`, things: [] }));
    this.shown.clear();
    this.dirty.clear();
    this.bare.clear();
    this.gone = [];
    return out;
  }

  /** Reads the state again; `dt`: seconds of the screen (none while paused), so a hurried game shows the same wave. */
  update(s: GameState, dt: number): void {
    const alive = new Set<number>();
    for (const p of s.placed) {
      const g = p.grow, config = g ? this.configOf(p.build) : undefined;
      if (!g || !config) continue;
      if (!g.grown.length) {
        this.bare.add(p.id);
        continue;
      }
      const cfg = this.configs.get(config);
      if (!cfg) {
        this.fetch();
        continue;
      }
      alive.add(p.id);
      const total = g.grown.length, key = `${total},${g.closed.length}`, was = this.shown.get(p.id);
      const now: Shown = was ?? { total: this.bare.has(p.id) ? 0 : total, key: "", tiles: [] };
      if (now.wave && now.wave.asked && now.wave.wait > 0) now.wave.wait -= dt;
      else if (now.wave) {
        now.wave.t += dt;
        if (now.wave.t >= waveSeconds(now.wave)) delete now.wave, this.dirty.add(p.id);
      }
      if (key !== now.key) {
        const tiles = layoutOf(cfg, g.names, g.grown, g.closed).map((t) => ({ ...t, x: t.x + p.x, y: t.y + p.y }));
        // grown since it was last seen: a wave; seen for the first time (a game read again): as it is
        if (total > now.total) now.wave = { from: byTile(now.tiles), to: byTile(tiles), added: g.grown.slice(now.total).map((c) => ({ x: p.x + c[0], y: p.y + c[1] })), after: [], t: 0, wait: WAIT, asked: 0 };
        if (total > now.total) this.stages(cfg, p, now.total, now.wave!);
        now.key = key, now.total = total, now.tiles = tiles;
        this.dirty.add(p.id);
      }
      this.bare.delete(p.id);
      this.shown.set(p.id, now);
    }
    for (const id of this.shown.keys()) {
      if (alive.has(id)) continue;
      this.shown.delete(id);
      this.gone.push(id);
    }
  }

  /** The buildings in a wave, one sprite for each of their pictures. */
  sprites(): SceneSprite[] {
    const out: SceneSprite[] = [];
    for (const [id, { wave }] of this.shown) {
      for (const w of wave ? waveAt(wave, wave.t) ?? [] : []) {
        if (!w.alpha) continue;
        w.tile.items.forEach((i, n) => {
          const m = /^(.*)_(NE|NW|SE|SW)$/.exec(i.key), lift = Math.round((i.up * ITEM_PX / LEVEL_PX + w.lift) * 100) / 100;
          out.push({
            kind: "sprite", id: `wave-${id}:${w.tile.x},${w.tile.y}:${n}`, label: m?.[1] ?? i.key, dir: (m?.[2] ?? "NE") as "NE",
            x: w.tile.x + i.ox, y: w.tile.y + i.oy, w: 1, h: 1, fades: false,
            ...(lift ? { lift } : {}), ...(w.dark ? { tint: "#000000" } : w.dim ? { tint: "#70707c" } : {}), ...(w.alpha < 1 ? { alpha: Math.round(w.alpha * 20) / 20 } : {}),
          });
        });
      }
    }
    return out;
  }

  /** The tiles of an answer, from the start tile; once the configs are read. */
  async layout(config: string, a: GrowAnswer & { ok: true }): Promise<LayoutTile[]> {
    const cfg = this.configs.get(config) ?? (await this.load()).get(config);
    return cfg ? layoutOf(cfg, a.names, a.grown, a.closed) : [];
  }

  /** Asks the close after each new tile, a few at a time for a long order; the last one is the state's own. */
  private stages(cfg: BuildingConfig, p: Placed, old: number, wave: NonNullable<Shown["wave"]>): void {
    const n = p.grow!.grown.length - old, k = Math.min(STAGES, n);
    if (!this.close) return;
    for (let s = 1; s < k; s++) {
      const upTo = Math.ceil(n * s / k), next = Math.ceil(n * (s + 1) / k);
      wave.asked++;
      this.close(p, p.grow!.grown.slice(0, old + upTo), (a) => {
        wave.asked--;
        if (!a.ok) return;
        const tiles = byTile(layoutOf(cfg, a.names, a.grown, a.closed).map((t) => ({ ...t, x: t.x + p.x, y: t.y + p.y })));
        // until the next close: the new tiles of this group stand on this one
        for (let i = upTo - 1; i < next - 1; i++) wave.after[i] = tiles;
      });
    }
    // the first tiles of a group have no close of their own yet: the one before them
    for (let i = 0; i < Math.ceil(n / k) - 1; i++) wave.after[i] = wave.from as Map<string, LayoutTile>;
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
      // during a wave the sprites draw it
      const shown = this.shown.get(id);
      const things = (shown?.wave ? [] : shown?.tiles)?.flatMap((t) => t.items.map((i) => ({ key: i.key, x: t.x + i.ox, y: t.y + i.oy, up: i.up * ITEM_PX, full: true })));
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

  /** What stands on the tiles of a building and is not walked through ("x,y"); null: not drawn by its tiles. */
  blocked(id: number): ReadonlySet<string> | null {
    const tiles = this.shown.get(id)?.tiles;
    return tiles?.length ? new Set(tiles.filter((t) => !t.walk).map((t) => tileKey(t.x, t.y))) : null;
  }

  /** The cells of a growing building a person can walk on. */
  walkable(p: Placed): ReadonlySet<string> | null {
    const blocked = this.blocked(p.id);
    return blocked && new Set(p.cells.map((c) => tileKey(c.x, c.y)).filter((k) => !blocked.has(k)));
  }

  /** The walls near a point. */
  solids(x: number, y: number): Solids["boxes"] {
    const out: Solids["boxes"] = [], m = 0.12;
    for (const { tiles } of this.shown.values()) {
      for (const t of tiles) {
        if (!t.walk && Math.abs(t.x + 0.5 - x) < 2 && Math.abs(t.y + 0.5 - y) < 2) out.push({ x0: t.x + m, z0: t.y + m, x1: t.x + 1 - m, z1: t.y + 1 - m });
      }
    }
    return out;
  }

  /** The tiles of the yards, that lie on packed earth; in a wave, those whose earth has come. */
  yards(): Set<string> {
    return new Set([...this.shown.values()].flatMap(({ tiles, wave }) => (wave ? waveAt(wave, wave.t)?.map((w) => w.tile) ?? tiles : tiles).filter(isYard).map((t) => tileKey(t.x, t.y))));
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
