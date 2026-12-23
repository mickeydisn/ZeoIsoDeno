/**
 * The iso world as the play controller sees it (`GameScene`): the page keeps what must answer at once (land, player,
 * camera) and sends the drawing to the worker as changes (`SceneClient`). No rule of the game here.
 *
 * Its parts: landIso.ts (the land), walk.ts (the player's feet), stateThings.ts and people.ts (the state drawn),
 * effects.ts and outing.ts (what lives a moment), marks.ts (the marks of the hand), drawList.ts (the changes).
 *
 * A place of the rules is drawn in the middle of its tile: point = place + 0.5 (`shift`), for the people as for the plants.
 */
import type { LandChange, SceneLight, SceneMood as MoodShown, SceneSprite } from "../../../../../iso-game/protocol/scene.ts";
import type { SceneClient } from "../../../../../iso-game/protocol/sceneClient.ts";
import { toLand } from "../../../../../libs/engine/iso/view.ts";
import { tileKey } from "../../../../../libs/engine/game/graph.ts";
import { harvestRuleFor } from "../../../../../libs/engine/game/rules.ts";
import { craftOf } from "../../../../../libs/engine/game/sailing.ts";
import type { Solids } from "../../../../../libs/engine/game/solids.ts";
import { gesture } from "../../../../../libs/engine/game/tools.ts";
import type { Citizen, GameEvent, GameState, Point, Rules } from "../../../../../libs/engine/game/types.ts";
import { weatherAt } from "../../../../../libs/engine/game/weather.ts";
import { plantPicture } from "../../../../../libs/engine/asset/isoLife/trees.ts";
import { hasTrunk } from "../../../../../libs/engine/generator/map/plants.ts";
import type { Aim, GameScene, PlantSeen, SceneCamera, SceneDrawing, SceneLand, SceneModels, SceneMood, ScenePlayer } from "../../../../../libs/web/gameUi/play/scene.ts";
import type { StageMode } from "../../../../../libs/web/gameUi/stage.ts";
import { DrawList } from "./drawList.ts";
import { Effects } from "./effects.ts";
import type { LandIso } from "./landIso.ts";
import { boxOf, ghostThings, routeThings, squareThings, zoneThings } from "./marks.ts";
import { nightAt } from "./night.ts";
import { OutingIso } from "./outing.ts";
import { People } from "./people.ts";
import { buildingThings, leftThings, pathThings } from "./stateThings.ts";
import { dirOf, Walk } from "./walk.ts";

/** What the scene asks of the drawing: `SceneClient` in the page, a list in a test. */
export type SceneView = Pick<SceneClient, "camera" | "window" | "change" | "changeLand" | "update" | "pick" | "screenOf"> & { player: string | undefined };

export interface SceneIsoParts {
  land: LandIso;
  models: SceneModels;
  view: SceneView;
  /** The canvas in the window. */
  box(): { left: number; top: number; width: number; height: number };
  /** Milliseconds. */
  now?: () => number;
}

/** Px of a tile's height on the screen at zoom 1 (`screenOf` counts `up` in tiles). */
const TILE_UP = 64;
/** Tiles round the player where the stumps are drawn. */
const LEFT_REACH = 40;
/** Seconds between two looks at the lamps, the weather and the stumps. */
const SLOW = 0.5;
/** The lit pool of a lamp, part of the reach of its light in the rules. */
const POOL = 0.3;
/** Tiles of a side of the areas asked to the fog, and how many on each side of the player's own. */
const AREA = 16, AREAS = 14;
/** The gesture of the player, by the family of the tool in hand. */
const GESTURE: Record<string, string> = { axe: "chop", pickaxe: "mine", hammer: "build" };
const FPS: Record<string, number> = { stand: 2, walk: 10, gather: 7, chop: 8, mine: 8, build: 8 };

/** A tile and its level, in levels of the land. */
export type TileLevel = { x: number; y: number; level: number };

export class SceneIso implements GameScene {
  mode: StageMode = "free";
  readonly shift = 0.5;
  onFrame: (dt: number) => void = () => {};

  readonly walk: Walk;
  private list = new DrawList();
  private effects = new Effects();
  private people = new People();
  private outing = new OutingIso();
  private state: () => GameState | null = () => null;
  private rules: Rules | null = null;
  private shown: MoodShown = { kind: "mood", night: 0, lights: [] };
  private sentMood = "";
  private hidden = new Set<string>();
  /** Changes of the land since the last picture. */
  private changed: Required<Omit<LandChange, "paint">> = { hide: [], show: [], level: [] };
  /** The tiles whose level the game changed, by who asked (`bld-<id>`, later the paths and the rails). */
  private flats = new Map<string, TileLevel[]>();
  private paths: unknown = null;
  private slow = 0;
  private fogKey = "";
  private storm = false;
  /** A tool is in hand: the mouse aims at tiles, not at pictures. */
  private tool = false;
  /** What the player does with his hands, and the seconds left of it. */
  private doing = { name: "", left: 0 };
  /** The seconds the camera still stays on a place asked for. */
  private staying = 0;
  private now: () => number;

  constructor(private parts: SceneIsoParts) {
    this.now = parts.now ?? (() => performance.now());
    const { land } = parts;
    this.walk = new Walk({ level: land.groundAt, wet: land.wetTile, solids: (x, y) => this.solids(x, y) });
  }

  get land(): SceneLand {
    return this.parts.land;
  }
  get models(): SceneModels {
    return this.parts.models;
  }

  watch(state: () => GameState | null): void {
    this.state = state;
  }

  /** Another land is drawn: what was asked of the old one is forgotten (the worker forgets it too). */
  newLand(land: LandIso): void {
    this.parts.land = land;
    this.hidden.clear();
    this.flats.clear();
    this.changed = { hide: [], show: [], level: [] };
    this.walk.ground = { level: land.groundAt, wet: land.wetTile, solids: (x, y) => this.solids(x, y) };
  }

  /** One picture: the player walks, the controller works, then what changed is sent and the camera moves. */
  step(dt: number, paused = false): void {
    const { view } = this.parts;
    if (!paused) {
      if (this.mode === "player") this.move(dt);
      this.onFrame(dt);
      this.list.set("effects", this.effects.step(dt));
    }
    this.list.set("player", this.mode === "free" ? [] : [this.body()]);
    const change = this.list.flush(), mood = JSON.stringify(this.shown);
    if (change || mood !== this.sentMood) view.change({ ...change, ...(mood !== this.sentMood ? { mood: this.shown } : {}) });
    this.sentMood = mood;
    const { hide, show, level } = this.changed;
    if (hide.length || show.length || level.length) {
      view.changeLand({ ...(hide.length ? { hide } : {}), ...(show.length ? { show } : {}), ...(level.length ? { level } : {}) });
      this.changed = { hide: [], show: [], level: [] };
    }
    view.player = this.mode === "free" ? undefined : "player";
    view.update(dt);
  }

  // ---------- the player ----------

  private move(dt: number): void {
    this.walk.update(dt);
    if (this.walk.moving) this.doing.left = 0;
    this.doing.left = Math.max(0, this.doing.left - dt);
    if (this.staying > 0 && ((this.staying -= dt) <= 0 || this.walk.moving)) {
      this.staying = 0;
      this.parts.view.camera.back();
    }
  }

  /** The player does a gesture for a moment, turned to a place. */
  act(name: string, seconds: number, at?: Point): void {
    this.doing = { name, left: seconds };
    const { pos } = this.walk;
    if (at && Math.hypot(at.x - pos.x, at.y - pos.y) > 0.1) this.walk.dir = dirOf(at.x - pos.x, at.y - pos.y);
  }

  private body(): SceneSprite {
    const { pos, dir, moving, running, boat } = this.walk, gesture = boat !== null ? "stand" : moving ? "walk" : this.doing.left > 0 ? this.doing.name : "stand";
    const round = (v: number) => Math.round(v * 1000) / 1000;
    return { kind: "sprite", id: "player", label: `man_astronaut_${gesture}`, x: round(pos.x - 0.5), y: round(pos.y - 0.5), w: 1, h: 1, dir, fps: FPS[gesture] * (moving && running ? 1.5 : 1) };
  }

  /** What nobody walks through near a point: trunks, buildings, people. */
  private solids(x: number, y: number): Solids {
    const { land } = this.parts, discs = land.land.trunksNear(x - 0.5, y - 0.5, 1.5).map((d) => ({ x: d.x + 0.5, z: d.y + 0.5, r: d.r }));
    const s = this.state(), boxes: Solids["boxes"] = [], m = 0.18;
    for (const p of s?.placed ?? []) {
      const b = boxOf(p.cells);
      if (!p.built || x < b.x - 2 || x > b.x + b.w + 2 || y < b.y - 2 || y > b.y + b.h + 2) continue;
      boxes.push({ x0: b.x + m, z0: b.y + m, x1: b.x + b.w - m, z1: b.y + b.h - m });
    }
    for (const p of this.people.places(this.now())) if (Math.hypot(p.x - x, p.y - y) < 2) discs.push({ x: p.x, z: p.y, r: 0.17 });
    return { discs, boxes };
  }

  readonly player: ScenePlayer = ((scene: SceneIso) => ({
    get pos() {
      return scene.walk.pos;
    },
    grounded: true,
    top: true,
    get pace() {
      return scene.walk.pace;
    },
    set pace(v: number) {
      scene.walk.pace = v;
    },
    spawn: (x: number, y: number) => {
      scene.walk.place(x, y);
      scene.parts.view.camera.back();
    },
    goTop: () => scene.parts.view.camera.back(),
    // the astronaut has one drawing: the colours of the suit are not shown in iso
    dress: () => {},
    sail: (s: GameState | null) => {
      const craft = craftOf(s?.sail?.aboard);
      scene.walk.boat = craft ? craft.pace : null;
      const { pos, dir } = scene.walk;
      scene.list.set("boat", craft ? [{ kind: "sprite", id: "boat", label: `veh_${craft.id}`, x: pos.x - 0.5, y: pos.y - 0.5, w: 1, h: 1, dir }] : []);
    },
    ashore: () => void (scene.walk.boat = null),
  }))(this);

  // ---------- the drawing ----------

  readonly draw: SceneDrawing = {
    frame: () => {},
    sync: (s, rules) => this.sync(s, rules),
    update: (dt, s, rules, me) => this.update(dt, s, rules, me),
    events: (events, s, rules) => this.events(events, s, rules),
    clear: () => {
      this.list.clear();
      this.effects.clear();
      this.people.clear();
      for (const owner of [...this.flats.keys()]) this.setLevels(owner, []);
      this.paths = null;
      this.slow = 0;
    },
    forgetPlants: () => {
      for (const key of this.hidden) this.show(...xy(key));
    },
    shake: (x, y) => this.sway(x, y),
    hide: (x, y, now) => {
      const p = now ? null : this.parts.land.plantAt(x, y);
      if (p) this.effects.fall(x, y, this.pictureOf(p));
      this.hide(x, y);
      this.slow = 0;
    },
    grow: (x, y) => {
      if (this.hidden.has(tileKey(x, y))) this.show(x, y);
      this.slow = 0;
    },
    covered: () => [],
    streets: () => [],
    aim: (aim, tool) => {
      this.tool = tool;
      this.list.set("aim", aimThings(aim, tool));
    },
    ghost: (model, cells = [], r = 0, ok = false) => this.list.set("ghost", model ? ghostThings(`bld_${model}`, cells, r, ok) : []),
    quarter: (q, at) => this.list.set("quarter", q && at ? [{ kind: "mark", id: "quarter", shape: "text", x: at.x, y: at.y, w: 1, h: 1, up: 90, text: q }] : []),
    zone: (zone) => this.list.set("zone", zoneThings(zone)),
    squares: (cells, color) => this.list.set("squares", squareThings(cells, color)),
    route: (route) => this.list.set("route", routeThings(route)),
    outing: (o, me, dt) => {
      const done = this.outing.update(o, me, dt);
      this.list.set("outing", this.outing.things);
      return { done, held: this.outing.held };
    },
    feast: (at) => this.effects.puff("star", Math.floor(at.x), Math.floor(at.y), 2),
    trainHeads: () => new Map<number, Point>(),
    launch: { countdown: 0, climb: 0 },
  };

  private sync(s: GameState, rules: Rules): void {
    const gone = new Set([...this.flats.keys()].filter((k) => k.startsWith("bld-")));
    for (const p of s.placed) {
      const owner = `bld-${p.id}`;
      if (gone.delete(owner) || !p.cells.length) continue;
      const level = this.parts.land.middle(p.cells);
      this.setLevels(owner, p.cells.map(({ x, y }) => ({ x, y, level })));
    }
    for (const owner of gone) this.setLevels(owner, []);
    this.list.set("buildings", buildingThings(s, rules));
    // the pieces of path only change with the paths and the buildings
    const paths = `${Object.keys(s.paths).length}|${s.placed.length}|${s.placed.at(-1)?.id}|${Object.values(s.paths).join()}`;
    if (paths !== this.paths) this.paths = paths, this.list.set("paths", pathThings(s));
  }

  private update(dt: number, s: GameState, rules: Rules, me: Point): void {
    const now = this.now(), huts = s.placed.filter((p) => p.built && rules.builds.find((b) => b.id === p.build)?.houses).map((p) => boxOf(p.cells));
    const inside = (z: Citizen) => huts.some((h) => z.x + 0.5 > h.x + 0.3 && z.x + 0.5 < h.x + h.w - 0.3 && z.y + 0.5 > h.y + 0.3 && z.y + 0.5 < h.y + h.h - 0.3);
    this.rules = rules;
    this.list.set("people", this.people.things(s, rules, now, inside));
    if ((this.slow -= dt) > 0) return;
    this.slow = SLOW;
    this.list.set("left", leftThings(s, rules, me, LEFT_REACH, (x, y) => this.parts.land.plantAt(x, y, true)));
    const lights: SceneLight[] = s.placed.flatMap((p) => {
      const light = p.built && rules.builds.find((b) => b.id === p.build)?.light, b = boxOf(p.cells);
      return light ? [{ x: b.x + b.w / 2, y: b.y + b.h / 2, r: light.radius * POOL }] : [];
    });
    const w = rules.weather && s.age >= (rules.settings.weatherFrom ?? Infinity) ? weatherAt(s.seed, s.time, rules, s.clockStart) : { kind: "clear", power: 0 };
    const of = (kind: string) => w.kind === kind ? w.power : 0;
    this.shown = { ...this.shown, lights, rain: this.storm ? 1 : of("rain"), snow: of("snow"), fog: of("fog") };
  }

  private events(events: GameEvent[], s: GameState, rules: Rules): void {
    for (const e of events) {
      if (e.type !== "gesture") continue;
      const p = this.parts.land.plantAt(e.x, e.y, true), rule = p && harvestRuleFor(rules, p.sheet, p.label);
      const tool = rule && rules.items.find((i) => i.id === gesture(rule, s, rules).item), rock = p?.sheet === "VoxRock";
      const at = { x: e.x + 0.5, y: e.y + 0.5 };
      this.act(GESTURE[tool?.use?.family ?? ""] ?? "gather", rules.settings.gestureSeconds + 0.1, at);
      this.effects.puff(rock ? "dust" : "leaves", e.x, e.y, p && hasTrunk(p) ? 2 : 0);
    }
  }

  // ---------- the land changed ----------

  private hide(x: number, y: number): void {
    this.hidden.add(tileKey(x, y));
    this.parts.land.hide(x, y);
    this.changed.hide.push([x, y]);
  }
  private show(x: number, y: number): void {
    this.hidden.delete(tileKey(x, y));
    this.parts.land.show(x, y);
    this.changed.hide = this.changed.hide.filter((t) => t[0] !== x || t[1] !== y);
    this.changed.show.push([x, y]);
  }

  private pictureOf(p: PlantSeen): string {
    return plantPicture(p.label, p.x, p.y, this.parts.land.colorAt(p.x, p.y));
  }

  /** A plant sways: its own picture is replaced by one that moves, for a moment. */
  private sway(x: number, y: number): void {
    const p = this.parts.land.plantAt(x, y);
    if (!p) return;
    this.changed.hide.push([x, y]);
    this.effects.sway(x, y, this.pictureOf(p), () => !this.hidden.has(tileKey(x, y)) && this.changed.show.push([x, y]));
  }

  /** The levels `owner` gives to some tiles, in the place of those it gave before; none: the land as it was. Only what changes is drawn again. */
  setLevels(owner: string, tiles: TileLevel[]): void {
    const { land } = this.parts, now = new Map(tiles.map((t) => [tileKey(t.x, t.y), t])), old = this.flats.get(owner) ?? [];
    for (const { x, y } of old) {
      if (now.has(tileKey(x, y))) continue;
      land.setLevel(x, y, null);
      this.changed.level.push({ x, y, level: null });
    }
    for (const t of tiles) {
      if (old.some((o) => o.x === t.x && o.y === t.y && o.level === t.level)) continue;
      land.setLevel(t.x, t.y, t.level);
      this.changed.level.push({ ...t });
    }
    if (tiles.length) this.flats.set(owner, tiles);
    else this.flats.delete(owner);
  }

  // ---------- the hours ----------

  readonly mood: SceneMood = {
    clock: (hour) => void (this.shown = { ...this.shown, night: Math.round(nightAt(hour) * 50) / 50 }),
    night: (hour) => nightAt(hour),
    storm: (on) => void (this.storm = on),
    fog: (key, seen) => this.explore(key, seen),
  };

  /** The areas known round the player: asked again when one is found or when he goes into another. */
  private explore(key: string, seen: (x: number, y: number) => boolean): void {
    const { pos } = this.walk, cx = Math.floor(pos.x / AREA) - AREAS, cy = Math.floor(pos.y / AREA) - AREAS, n = 2 * AREAS + 1;
    if (this.fogKey === (this.fogKey = `${key} ${cx},${cy}`)) return;
    let areas = "";
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) areas += seen((cx + i + 0.5) * AREA, (cy + j + 0.5) * AREA) ? "1" : "0";
    this.shown = { ...this.shown, explored: areas.includes("0") ? { size: AREA, cx, cy, n, areas } : undefined };
  }

  // ---------- the view ----------

  readonly camera: SceneCamera = {
    box: () => this.parts.box(),
    pick: (mouse, me, reach, walls) => this.pick(mouse, me, reach, walls),
    screenOf: (at, up = 0) => {
      const p = this.parts.view.screenOf(at.x, at.y, up * TILE_UP);
      return { x: p.sx, y: p.sy, behind: false };
    },
    lookAt: (at, seconds = 2) => {
      this.parts.view.camera.lookAt(at.x, at.y, this.parts.land.levelAt(Math.floor(at.x), Math.floor(at.y)));
      this.staying = seconds;
    },
    open: () => {}, // the worker already makes what hides the player half transparent
  };

  private pick(mouse: { x: number; y: number; inside: boolean }, me: Point, reach: number, walls: boolean): Aim {
    const none: Aim = { plant: null, tile: null, point: null, far: false };
    if (!mouse.inside) return none;
    const { view, land } = this.parts, box = this.parts.box(), sx = mouse.x - box.left, sy = mouse.y - box.top, { tile, id } = view.pick(sx, sy);
    if (!tile) return none;
    // the point on the flat top of the tile that was hit
    const p = toLand(view.camera.view, view.window, sx, sy, land.levelAt(tile.x, tile.y));
    const inTile = (v: number, t: number) => Math.min(t + 0.999, Math.max(t, v)), point = { x: inTile(p.x, tile.x), y: inTile(p.y, tile.y) };
    // a building answers over its whole picture, but to a hand that places another one behind it
    const hit = walls || !this.tool ? this.state()?.placed.find((b) => `bld-${b.id}` === id) : undefined;
    if (hit) {
      const near = (c: Point) => Math.hypot(c.x + 0.5 - point.x, c.y + 0.5 - point.y);
      return { ...none, tile: hit.cells.reduce((a, b) => near(b) < near(a) ? b : a), point };
    }
    const plant = this.plantUnder(sx, sy, tile);
    return { plant, tile, point, far: !!plant && Math.hypot(plant.x - me.x, plant.y - me.y) > reach };
  }

  /** The plant whose picture, from its foot to its top, is the nearest to the mouse. */
  private plantUnder(sx: number, sy: number, tile: Point): PlantSeen | null {
    const { land } = this.parts, { camera } = this, zoom = this.parts.view.camera.view.zoom;
    let best: PlantSeen | null = null, bestD = Infinity;
    // a tall plant shows above its foot: those nearer than the ground under the mouse count too
    for (let down = -1; down <= 8; down++) {
      for (let across = -3; across <= 3; across++) {
        if ((down + across) & 1) continue;
        const p = land.plantAt(tile.x - (down + across) / 2, tile.y - (down - across) / 2);
        if (!p) continue;
        const foot = camera.screenOf(land.placeOf(p)), top = p.height * TILE_UP * zoom;
        const d = Math.hypot(sx - foot.x, Math.max(0, sy - foot.y, foot.y - top - sy));
        if (d <= Math.max(12, (p.tree ? 26 : 22) * zoom) && d < bestD) best = p, bestD = d;
      }
    }
    return best;
  }
}

const xy = (key: string) => key.split(",").map(Number) as [number, number];

/** What is aimed at: a gold ring at the foot of a plant (red: out of reach), else the tile. */
function aimThings({ plant, tile, far }: Aim, tool: boolean): SceneMarkThing[] {
  if (plant) return [{ kind: "mark", id: "aim", shape: "radius", x: plant.x + 0.5, y: plant.y + 0.5, r: 0.45, color: far ? "#ff5a48" : "#ffd36b" }];
  if (!tile || tool) return [];
  return [{ kind: "mark", id: "aim", shape: "tiles", tiles: [[tile.x, tile.y]], color: "#ffffff", alpha: 0.18, edge: true }];
}
type SceneMarkThing = Parameters<DrawList["set"]>[1][number];
