/** Growing buildings as the page shows them: tiles, lamps, the scene of each step or removal, marked ground. */
import { tileKey } from "@iso-engine/game/roads/graph.ts";
import { spot } from "@iso-engine/game/roads/tileKeys.ts";
import { jointTiles } from "@iso-engine/game/people/courts.ts";
import type { PathLevel } from "@iso-engine/game/roads/joints.ts";
import { withJoints } from "./jointPaving.ts";
import type { GrowAnswer, GrowAsk } from "@iso-engine/game/growing/types.ts";
import { type Solids, tileBoxes } from "@iso-engine/game/people/solids.ts";
import type { GameState, Placed, Point, Rules } from "@iso-engine/game/types.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { levelsOf } from "@iso-engine/game/growing/growing.ts";
import { formatSufix } from "@iso-engine/asset/sufix.ts";
import { earthTiles, growBeats, type GrowMaterial, type GrowPlan, materialOf, newTiles, planGrowth } from "@iso-engine/generator/building/growEffect/mod.ts";
import { isSail, SAILS, sailsOver } from "@iso-engine/generator/building/grow/sails.ts";
import { layoutKeys, layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { townGround, type TownTile } from "./townGround.ts";
import type { LandChange, SceneLight, SceneMark, SceneSprite, SceneThing } from "@iso-game/protocol/scene.ts";
import { growQueue } from "@iso-engine/game/growing/pay.ts";

const ITEM_PX = 39;
/** The crystal lamps: the game draws them as the lamps set alone, so that they shine. */
const CRYSTAL = /lamp\d_crystal/;

/** The pictures of the ground of the courts and paths (not the galleries and gates, that stand over who goes through). */
const FLOOR = /_(yard|ground|path|way)_/;

/** Does this tile stop the player? */
const stops = (t: LayoutTile): boolean => !t.walk && !t.pass;

interface Shown {
  key: string;
  joint?: ReadonlySet<string>;
  tiles: LayoutTile[];
  /** The step or the removal that plays. Another one that comes meanwhile waits for its end. */
  scene?: { plan: GrowPlan; to: LayoutTile[]; t: number; mark: SceneMark; earth: boolean; over?: boolean };
  drawn: LayoutTile[];
  climbs?: ReadonlySet<string>;
  next?: { key: string; coming: LayoutTile[] };
  site?: { key: string; mark: SceneMark };
  turning?: SceneSprite[];
}

const CLIMBS = formatSufix({ hue: 10, saturation: 150, contrast: 76, brightness: 100 });
function climbsOf(p: Placed, tiles: readonly LayoutTile[]): ReadonlySet<string> {
  if (!p.grow?.relief) return new Set();
  const levels = levelsOf(p), ways = new Set(tiles.filter((t) => t.walk).map((t) => tileKey(t.x, t.y)));
  return new Set(tiles.filter((t) => ways.has(tileKey(t.x, t.y)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => {
    const n = tileKey(t.x + a, t.y + b);
    return ways.has(n) && levels.get(n)! > levels.get(tileKey(t.x, t.y))!;
  })).map((t) => tileKey(t.x, t.y)));
}

const EARTH = 0.2;
/** Seconds a scene played whole may last more than its time: its drawing may be off the screen, and say nothing. */
const LATE = 2;

const pileOf = (item: string): GrowMaterial => /brick|tile|clay/.test(item) ? "brick" : /stone|rock|flint|cement|glass|iron|ore/.test(item) ? "stone" : /plank|beam/.test(item) ? "timber" : "wood";

const still = (tiles: LayoutTile[]): GrowPlan => ({ seconds: 0, removal: false, material: "wood", seed: 0, calm: true, still: tiles, turns: [] });

const spritesOf = (t: LayoutTile, id: string, tint: string): SceneSprite[] =>
  t.items.map((i, n) => {
    const m = /^(.*)_(NE|NW|SE|SW)$/.exec(i.key.replace(/#.*$/, "")), lift = Math.round(i.up * ITEM_PX / LEVEL_PX * 100) / 100;
    return { kind: "sprite", id: `${id}:${t.x},${t.y}:${n}`, label: m?.[1] ?? i.key, dir: (m?.[2] ?? "NE") as "NE", x: t.x + i.ox, y: t.y + i.oy, w: 1, h: 1, tint, ...(lift ? { lift } : {}) };
  });

const turningOf = (tiles: readonly LayoutTile[], id: number): SceneSprite[] =>
  tiles.flatMap((t) => {
    const over = t.items.flatMap((i) => sailsOver(i.key) ?? [])[0];
    return over?.levels.map(({ up, labels }): SceneSprite => ({ kind: "sprite", id: `sails-${id}:${t.x},${t.y}:${up}`, label: labels.find(Boolean)!, cycle: labels, fps: SAILS.fps, dir: over.dir, x: t.x, y: t.y, w: 1, h: 1, lift: Math.round(up * ITEM_PX / LEVEL_PX * 100) / 100 })) ?? [];
  });

/** Grows off the page; `done` is called once, or never if it failed. */
export type GrowOff = (ask: GrowAsk, done: (answer: GrowAnswer) => void) => void;

export function growOffPage(make: () => Worker): GrowOff {
  let worker: Worker | null = null, n = 0;
  const waiting = new Map<number, (answer: GrowAnswer) => void>();
  return (ask, done) => {
    if (!worker) {
      worker = make();
      worker.onmessage = ({ data }: MessageEvent<{ n: number; answer: GrowAnswer }>) => (waiting.get(data.n)?.(data.answer), waiting.delete(data.n));
    }
    waiting.set(++n, done);
    worker.postMessage({ n, ask });
  };
}

export class Growings {
  private configs: ReadonlyMap<string, BuildingConfig> = new Map();
  private asked = new Set<string>();
  private shown = new Map<number, Shown>();
  private walks = new WeakMap<object, { cells: Placed["cells"]; walk: ReadonlySet<string> }>();
  private dirty = new Set<number>();
  private gone: number[] = [];
  /** The quarters that have their crystal lamps: no other light is given to them. */
  private lamped: ReadonlySet<number> = new Set();
  private bare = new Set<number>();

  private light: { id: number; colors: ReadonlyMap<string, string> } | null = null;
  /** Less movement: asked anew for each scene. */
  calm: () => boolean = () => false;
  onScene: (p: Point, beats: { at: number; big: boolean }[]) => void = () => {};
  /** Each scene is played whole however slow the pictures come: it ends when the drawing says so (`played`), or LATE seconds after its time. */
  whole = false;
  /** How many times faster than planned a scene of this building plays, asked as it begins. */
  pace: (p: Placed) => number = () => 1;
  private scenes = 0;
  /** The levels of the path tiles, for the joints of the quarters. */
  levels: (s: GameState) => PathLevel | undefined = () => undefined;
  private earth: Set<string> | null = null;
  private paved = new Map<string, string>();
  private pavedAt: Set<string> | null = null;
  /** The tiles of what else the player built ("x,y"): no town ground fills a hole there. */
  private taken: ReadonlySet<string> = new Set();
  private takenKey = -1;

  /** `configOf`: the building config of a build (`BuildDef.grows.config`); `load`: the normalized configs, those asked among them. */
  constructor(private configOf: (build: string) => string | undefined, private load: (...ids: string[]) => Promise<ReadonlyMap<string, BuildingConfig>>) {}

  clear(newLand = false): LandChange["things"] {
    // another land comes with nothing painted on it; on the same one `town` takes the old ground away
    if (newLand) this.paved.clear(), this.pavedAt = null;
    const out = [...this.shown.keys()].map((id) => ({ owner: `grow-${id}`, things: [] }));
    this.shown.clear();
    this.dirty.clear();
    this.bare.clear();
    this.gone = [];
    this.light = this.earth = null;
    return out;
  }

  /** Reads the state again; `dt`: seconds of the screen (none while paused), so a hurried game shows the same wave. */
  update(s: GameState, dt: number): void {
    const alive = new Set<number>();
    let key = 7;
    for (const p of s.placed) if (!p.grow) for (const c of p.cells) key = Math.imul(key, 31) + c.x * 4099 + c.y | 0;
    if (key !== this.takenKey) {
      this.takenKey = key, this.earth = null;
      this.taken = new Set(s.placed.flatMap((p) => p.grow ? [] : p.cells.map((c) => tileKey(c.x, c.y))));
    }
    const sites = new Map<number, string[]>();
    this.lamped = new Set(s.placed.flatMap((q) => q.part?.kind === "crystal" && (q.built || q.stage === undefined) ? [q.part.of] : []));
    for (const q of s.placed) if (q.part && !q.built && q.stage !== undefined) sites.set(q.part.of, [...sites.get(q.part.of) ?? [], ...q.cells.map((c) => tileKey(c.x, c.y))]);
    for (const p of s.placed) {
      const g = p.grow, config = g ? this.configOf(p.build) : undefined;
      if (!g || !config) continue;
      if (!g.grown.length) {
        this.bare.add(p.id);
        continue;
      }
      const cfg = this.configs.get(config);
      if (!cfg) {
        this.fetch(config);
        continue;
      }
      alive.add(p.id);
      const hidden = new Set(sites.get(p.id)), key = `${g.cuts ?? 0},${g.grown.length},${g.closed.length},${hidden.size}`, was = this.shown.get(p.id);
      const now: Shown = was ?? { key: "", tiles: [], drawn: [] };
      const joint = jointTiles(s, p, () => this.levels(s));
      if (key !== now.key || joint !== now.joint) {
        // a joint that opens or closes is no growth: no scene for it
        const paved = key === now.key && !now.scene && now.drawn === now.tiles, laid = withJoints(p, joint, s.paths);
        now.tiles = layoutOf(cfg, laid.names, g.grown, laid.closed).map((t) => ({ ...t, x: t.x + p.x, y: t.y + p.y }))
          .map((t) => hidden.has(tileKey(t.x, t.y)) ? { ...t, items: [] } : t);
        now.joint = joint;
        now.key = key;
        now.climbs = climbsOf(p, now.tiles);
        // seen for the first time (a game read again): as it is
        if (paved || (!was && !this.bare.has(p.id))) now.drawn = now.tiles;
        this.dirty.add(p.id);
      }
      if (now.scene) {
        now.scene.t += dt;
        if (now.scene.t >= EARTH && !now.scene.earth) now.scene.earth = true, this.earth = null;
        if (now.scene.over || now.scene.t >= now.scene.plan.seconds + (this.whole ? LATE : 0)) now.drawn = now.scene.to, delete now.scene, this.dirty.add(p.id);
      }
      if (!now.scene && now.drawn !== now.tiles) this.play(p, now, g.seed);
      this.bare.delete(p.id);
      this.shown.set(p.id, now);
    }
    for (const id of this.shown.keys()) {
      if (alive.has(id)) continue;
      this.shown.delete(id);
      this.earth = null;
      this.gone.push(id);
    }
  }

  played(mark: string): void {
    for (const { scene } of this.shown.values()) if (scene?.mark.id === mark) scene.over = true;
  }

  private play(p: Placed, now: Shown, seed: number): void {
    const from = now.drawn, to = now.tiles, calm = this.calm(), plan = planGrowth({ from, to, seed: seed + this.scenes, calm }), pace = this.pace(p);
    this.dirty.add(p.id);
    if (!plan.seconds) return void (now.drawn = to);
    now.scene = { plan, to, t: 0, earth: false, mark: { kind: "mark", id: `growth-${p.id}-${++this.scenes}`, shape: "growth", x: p.x, y: p.y, from, to, seed: seed + this.scenes - 1, ...(calm ? { calm } : {}), ...(this.whole ? { whole: true as const } : {}), ...(pace === 1 ? {} : { pace }) } };
    this.onScene({ x: p.x, y: p.y }, growBeats(plan));
  }

  /** The tiles the scenes draw themselves ("x,y"). */
  rising(): Set<string> {
    return new Set([...this.shown.values()].flatMap(({ scene }) => {
      const still = new Set(scene?.plan.still.map((t) => `${t.x},${t.y}`));
      return scene?.to.map((t) => `${t.x},${t.y}`).filter((k) => !still.has(k)) ?? [];
    }));
  }

  sprites(): SceneThing[] {
    const out: SceneThing[] = [];
    for (const [id, { scene, drawn, turning }] of this.shown) {
      if (turning) out.push(...turning);
      if (scene) out.push(scene.mark);
      else if (this.light?.id === id) for (const t of drawn) {
        const tint = this.light.colors.get(tileKey(t.x, t.y));
        if (tint) out.push(...spritesOf(t, `lit-${id}`, tint));
      }
    }
    return out;
  }

  lit(id: number, colors: ReadonlyMap<string, string> | null): void {
    const was = this.light;
    if (!colors?.size && !was) return;
    if (was && was.id === id && colors && was.colors.size === colors.size && [...colors].every(([k, c]) => was.colors.get(k) === c)) return;
    if (was) this.dirty.add(was.id);
    this.light = colors?.size ? { id, colors } : null;
    if (this.light) this.dirty.add(id);
  }

  config(build: string): BuildingConfig | undefined {
    return this.configs.get(this.configOf(build) ?? "");
  }
  tiles(id: number): readonly LayoutTile[] {
    return this.shown.get(id)?.tiles ?? [];
  }

  /** `ask` asks the generator what the unit will take; the marks wait for it. */
  sites(s: GameState, rules: Rules, near: (p: Point) => boolean, ask: (p: Placed, done: (tiles: LayoutTile[]) => void) => void): SceneMark[] {
    return s.placed.flatMap((p): SceneMark[] => {
      const now = this.shown.get(p.id), g = p.grow, unit = g?.order?.units[0]?.kind;
      if (!now || !unit || now.scene || g!.cut?.asked || !near(p)) return [];
      const key = `${now.key}:${unit}`;
      if (now.next?.key !== key) {
        const next = now.next = { key, coming: [] as LayoutTile[] };
        ask(p, (tiles) => (next.coming = newTiles(now.tiles, tiles.map((t) => ({ ...t, x: t.x + p.x, y: t.y + p.y }))), delete now.site));
      }
      if (!now.next.coming.length) return [];
      const step = growQueue(rules, p)[0], piles = step.cost.map((c) => ({ material: pileOf(c.id), share: Math.round(c.has / c.n * 6) / 6 }));
      const progress = step.seconds ? Math.round(step.since / step.seconds * 16) / 16 : 0, look = JSON.stringify([key, piles, progress]);
      if (now.site?.key !== look) {
        const { coming } = now.next, place = ({ x, y }: LayoutTile) => ({ x, y });
        now.site = { key: look, mark: { kind: "mark", id: `site-${p.id}`, shape: "site", x: p.x, y: p.y, coming: coming.map((t) => ({ ...place(t), solid: t.solid })), standing: now.tiles.map(place), seed: g!.seed, material: materialOf(coming), piles, progress, ...(this.calm() ? { calm: true } : {}) } };
      }
      return [now.site.mark];
    });
  }

  async layout(config: string, a: GrowAnswer & { ok: true }): Promise<LayoutTile[]> {
    const cfg = this.configs.get(config) ?? (await this.load(config)).get(config);
    return cfg ? layoutOf(cfg, a.names, a.grown, a.closed) : [];
  }

  private fetch(config: string): void {
    if (this.asked.has(config)) return;
    this.asked.add(config);
    this.load(config).then((c) => (this.configs = c), (e) => console.warn("Building configs not read:", e));
  }

  things(): LandChange["things"] {
    const out: NonNullable<LandChange["things"]> = this.gone.map((id) => ({ owner: `grow-${id}`, things: [] }));
    if (this.dirty.size) this.earth = null;
    for (const id of this.dirty) {
      // what changes in a scene is drawn by it, and the tinted tiles by their sprites
      const shown = this.shown.get(id), light = this.light?.id === id && !shown?.scene ? this.light.colors : null;
      const tiles = (shown?.scene ? shown.scene.plan.still : shown?.drawn)?.filter((t) => !light?.has(tileKey(t.x, t.y))), calm = this.calm();
      if (shown) shown.turning = calm ? [] : turningOf(tiles ?? [], id);
      const things = tiles?.flatMap((t) => t.items.filter((i) => (calm || !isSail(i.key)) && !CRYSTAL.test(i.key)).map((i) => {
        const floor = !stops(t) && !i.up && FLOOR.test(i.key);
        return { key: floor && !i.key.includes("#") && shown?.climbs?.has(tileKey(t.x, t.y)) ? i.key + CLIMBS : i.key, x: t.x + i.ox, y: t.y + i.oy, up: i.up * ITEM_PX, full: true, ...(floor ? { floor: true } : {}) };
      }));
      if (things) out.push({ owner: `grow-${id}`, things });
    }
    this.dirty.clear();
    this.gone = [];
    return out.length ? out : undefined;
  }

  has(id: number): boolean {
    return this.shown.has(id);
  }

  /** The tiles that stop the player. */
  blocked(id: number): ReadonlySet<string> | null {
    const tiles = this.shown.get(id)?.tiles;
    return tiles?.length ? new Set(tiles.filter(stops).map((t) => tileKey(t.x, t.y))) : null;
  }

  /** Where its people walk: not over what only the player does. */
  walkable(p: Placed): ReadonlySet<string> | null {
    // the same set while nothing changes: asked for each person at each step
    const tiles = this.shown.get(p.id)?.tiles, kept = tiles && this.walks.get(tiles);
    if (kept?.cells === p.cells) return kept.walk;
    if (!tiles?.length) return null;
    const blocked = new Set(tiles.filter((t) => !t.walk).map((t) => tileKey(t.x, t.y)));
    const walk = new Set(p.cells.map((c) => tileKey(c.x, c.y)).filter((k) => !blocked.has(k)));
    this.walks.set(tiles, { cells: p.cells, walk });
    return walk;
  }

  solids(x: number, y: number): Solids["boxes"] {
    const near: { x: number; y: number }[] = [];
    for (const { tiles } of this.shown.values()) {
      for (const t of tiles) {
        if (stops(t) && Math.abs(t.x + 0.5 - x) < 2 && Math.abs(t.y + 0.5 - y) < 2) near.push(t);
      }
    }
    return tileBoxes(near, 0.12);
  }

  yards(): Set<string> {
    return this.earth ??= new Set([...this.shown.values()].flatMap(({ scene, drawn }) => earthTiles(scene?.plan ?? still(drawn), scene?.earth ? Infinity : 0)).map((t) => tileKey(t.x, t.y)));
  }

  /** After `things`; in a scene the new ground comes under its smoke. */
  town(): LandChange["town"] {
    const at = this.yards();
    if (at === this.pavedAt) return;
    this.pavedAt = at;
    const now = new Map<string, TownTile>();
    const all = [...this.shown.values()].map(({ scene, drawn }) => scene?.earth ? scene.to : drawn);
    const built = new Set([...this.taken, ...all.flat().map((t) => tileKey(t.x, t.y))]);
    for (const tiles of all) for (const t of townGround(tiles, (x, y) => built.has(tileKey(x, y)))) now.set(tileKey(t.x, t.y), t);
    const out: NonNullable<LandChange["town"]> = [];
    for (const [k, t] of now) {
      const look = `${t.ground} ${t.color} ${t.soft}`;
      if (this.paved.get(k) !== look) this.paved.set(k, look), out.push(t);
    }
    for (const k of this.paved.keys()) {
      if (now.has(k)) continue;
      const [x, y] = spot(k);
      this.paved.delete(k), out.push({ x, y, color: null });
    }
    return out.length ? out : undefined;
  }

  /** `color`: of the light of a quarter, by its id. */
  lights(color: (id: number) => string | undefined): SceneLight[] {
    return [...this.shown].flatMap(([id, { tiles }]) => {
      if (this.lamped.has(id)) return [];
      const house = tiles.filter((t) => t.solid === "house"), n = house.length;
      return n ? [{ x: house.reduce((a, t) => a + t.x, 0) / n + 0.5, y: house.reduce((a, t) => a + t.y, 0) / n + 0.5, r: 3, color: color(id) }] : [];
    });
  }

  /** The bar over those that are growing: the unit of now. */
  marks(s: GameState, rules: Rules): SceneMark[] {
    return s.placed.flatMap((p): SceneMark[] => {
      const step = p.grow?.order?.since === undefined ? undefined : growQueue(rules, p)[0];
      return step?.seconds ? [{ kind: "mark", id: `grow-bar-${p.id}`, shape: "bar", x: p.x, y: p.y, w: 1, h: 1, up: 70, value: Math.min(1, Math.round(step.since / step.seconds * 100) / 100), color: "#ffc94a" }] : [];
    });
  }

  tileOf(p: Point): number | null {
    const k = tileKey(p.x, p.y);
    for (const [id, { tiles }] of this.shown) if (tiles.some((t) => tileKey(t.x, t.y) === k)) return id;
    return null;
  }
}
