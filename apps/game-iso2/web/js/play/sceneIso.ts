/**
 * The iso world as the play controller sees it (`GameScene`): the page keeps what must answer at once (land, player,
 * camera) and sends the drawing to the worker as changes (`SceneClient`). No rule of the game here.
 *
 * Its parts: landIso.ts (the land), walk.ts (the player's feet), stateThings.ts and people.ts (the state drawn),
 * effects.ts and outing.ts (what lives a moment), marks.ts (the marks of the hand), drawList.ts (the changes).
 *
 * A place of the rules is drawn in the middle of its tile: point = place + 0.5 (`shift`), for the people as for the plants.
 */
import { vehicleLabel } from "../../../../../libs/engine/registry/drawnLabels.ts";
import type { LandChange, SceneItems, SceneLight, SceneMood as MoodShown, SceneSprite, SceneThing } from "../../../../../iso-game/protocol/scene.ts";
import type { SceneClient } from "../../../../../iso-game/protocol/sceneClient.ts";
import { toLand } from "../../../../../libs/engine/iso/view.ts";
import { tileKey } from "../../../../../libs/engine/game/graph.ts";
import { harvestRuleFor } from "../../../../../libs/engine/game/rulesLookup.ts";
import { craftOf } from "../../../../../libs/engine/game/sailing.ts";
import type { Solids } from "../../../../../libs/engine/game/solids.ts";
import { gesture } from "../../../../../libs/engine/game/tools.ts";
import type { LayoutTile } from "../../../../../libs/engine/generator/building/villageLayout.ts";
import type { BuildDef, Citizen, GameEvent, GameState, Point, Rules } from "../../../../../libs/engine/game/types.ts";
import { weatherAt } from "../../../../../libs/engine/game/weather.ts";
import { plantPicture } from "../../../../../libs/engine/asset/isoLife/trees.ts";
import type { GameLand } from "../../../../../libs/engine/generator/map/land.ts";
import { hasTrunk } from "../../../../../libs/engine/generator/map/plants.ts";
import type { Aim, GameScene, LandPlace, Pinned, PlantSeen, RouteShown, SceneCamera, SceneDrawing, SceneLand, SceneModels, SceneMood, ScenePlayer } from "../../../../../libs/web/gameUi/play/scene.ts";
import { solidOf } from "../../../../../libs/engine/game/daySeats.ts";
import { turns } from "../../../../../libs/web/gameUi/play/turns.ts";
import { beastsOf } from "../../../../../libs/web/gameUi/play/beasts.ts";
import { flowsNow } from "../../../../../libs/web/gameUi/flowsNow.ts";
import type { StageMode } from "../../../../../libs/web/gameUi/stage.ts";
import { Banks } from "./banks.ts";
import { DrawList } from "../../../../../iso-game/page/drawList.ts";
import { startGhost } from "../../../../../iso-game/page/startGhost.ts";
import { Banks2D, townSizes } from "./earthThings.ts";
import { Effects } from "./effects.ts";
import { CLIMB } from "./launch/timeline.ts";
import type { LandIso } from "./landIso.ts";
import { landShown } from "./landIso.ts";
import { aimThings, ringOf, TILE_UP } from "./aim.ts";
import { BeastsIso } from "./beasts.ts";
import { boxOf, type Earth, ghostThings, quarterCover, routeThings, squareThings, zoneThings } from "./marks.ts";
import { nightAt } from "./night.ts";
import { type Sky, skyHour } from "./skyChoice.ts";
import { OutingIso } from "./outing.ts";
import { NetworkScene } from "./network/network.ts";
import { canalThings } from "./network/canals.ts";
import { footLift, lifted } from "./network/climb.ts";
import { withRoute } from "./paths.ts";
import { aimAt, pieceUnder } from "./pointing.ts";
import { QuarterIndex } from "./quarterUnder.ts";
import { MayorIso } from "./mayorThings.ts";
import { MayorPlans, planOffPage } from "../../../../../iso-game/page/mayorPlans.ts";
import type { Section } from "../../../../../libs/engine/game/cityMayor/types.ts";
import { People } from "./people.ts";
import { Traders } from "./traders.ts";
import { onTrip } from "../../../../../libs/engine/game/tradeRoutes.ts";
import { smokeThings } from "./folk.ts";
import { clockOf } from "../../../../../libs/engine/game/clock.ts";
import { isTownTotem, totemLook, totemSolidTiles } from "../../../../../libs/engine/game/totem.ts";
import { buildingThings, leftThings } from "./stateThings.ts";
import { Towns, WALK_STEP } from "./townThings.ts";
import { growInWorker, Villages } from "./villages.ts";
import { GrowBlocks } from "./growBlocks.ts";
import { CHOICE_COLORS, GrowChoice } from "./growChoice.ts";
import { GrowFlag } from "../../../../../iso-game/page/growFlag.ts";
import { Growings, growOffPage } from "../../../../../iso-game/page/growings.ts";
import { freeSpot } from "../../../../../libs/engine/game/inside.ts";
import { growConfigs } from "../../../../../libs/web/growConfigs.ts";
import { growZones, zoneTiles } from "../../../../../libs/web/gameUi/growZones.ts";
import { levelsOf } from "../../../../../libs/engine/game/growing.ts";
import { pathLevels } from "../../../../../libs/engine/game/courts.ts";
import type { GrowAnswer } from "../../../../../libs/engine/game/growTypes.ts";
import { keyName } from "../../../../../libs/web/gameUi/settings.ts";
import { dirOf, Walk } from "./walk.ts";
import { deckView } from "./network/decks.ts";
import { type MonoState, monoSolids } from "./network/mono.ts";
import { MONO_PICTURES } from "../../../../../libs/engine/registry/monoLabels.ts";
import { StationPlace } from "./stationPlace.ts";
import { mapTurn } from "../../../../../libs/web/gameUi/map/followMath.ts";
import type { BrushShown } from "./groundHand.ts";
import { brushThings } from "./marks.ts";
import { TrainLines, type TrainsShown } from "./network/trainLines.ts";
import { castLabel, PLAYER_WALK_FPS, playerRim } from "./cast.ts";
import { nextAsk, startAsk } from "../../../../../libs/engine/game/growLand.ts";

/** What the scene asks of the drawing: `SceneClient` in the page, a list in a test. */
export type SceneView = Pick<SceneClient, "camera" | "window" | "change" | "changeLand" | "update" | "pick" | "tileUnder" | "screenOf"> & Partial<Pick<SceneClient, "centreOf" | "place" | "drawn" | "onDrawn" | "preload">> & { player: string | undefined };

export interface SceneIsoParts {
  land: LandIso;
  models: SceneModels;
  view: SceneView;
  /** The canvas in the window. */
  box(): { left: number; top: number; width: number; height: number };
  /** Milliseconds. */
  now?: () => number;
}

/** Tiles round the player where the stumps are drawn. */
const LEFT_REACH = 40;
/** Seconds between two looks at the lamps, the weather and the stumps. */
const SLOW = 0.5;
/** The lit pool of a lamp, part of the reach of its light in the rules. */
const POOL = 0.3;
/** Tiles from the player or the middle of the view where the grounds of the units to come are marked. */
const SITES = 45;
/** Tiles of a side of the areas asked to the fog, and how many on each side of the player's own. */
const AREA = 16, AREAS = 14;
/** The gesture of the player, by the family of the tool in hand. */
const GESTURE: Record<string, string> = { axe: "chop", pickaxe: "mine", hammer: "build" };
const FPS: Record<string, number> = { stand: 2, walk: PLAYER_WALK_FPS, gather: 7, chop: 8, mine: 8, build: 8 };

/** A tile and its level, in levels of the land. */
export type TileLevel = { x: number; y: number; level: number };

export class SceneIso implements GameScene {
  mode: StageMode = "free";
  readonly shift = 0.5;
  /** The beautiful effects follow the hour; without them it is not sent. */
  tellHour = false;
  /** The light chosen in the settings: the game's clock, or a forced day, dusk or night on the picture only. */
  sky: Sky = "normal";
  onFrame: (dt: number) => void = () => {};
  private works: (() => void)[] = [];
  later = (work: () => void): void => void this.works.push(work);
  /** What the window of the trains shows, set by the page; null: closed. */
  trainsShown: () => TrainsShown | null = () => null;
  private trainLines = new TrainLines();

  readonly walk: Walk;
  private list = new DrawList();
  private effects = new Effects();
  private people = new People();
  private traders = new Traders();
  /** The mayor who lays the streets, and the answers to his questions; `planned` is set by the page. */
  private mayor = new MayorIso();
  private plans = new MayorPlans(planOffPage(() => new Worker(new URL("./mayorWorker.ts", import.meta.url), { type: "module" })));
  planned: (n: number, sections: Section[]) => void = () => {};
  /** How fast the game goes (0: paused), and its own clock (ms): the trains and boats go by it. */
  speed: () => number = () => 1;
  private gameNow = 0;
  private beasts = new BeastsIso((x, y) => this.open(x, y));
  private outing = new OutingIso();
  readonly towns = new Towns({
    wet: (x, y) => this.parts.land.land.wetTile(x, y),
    level: (x, y) => this.parts.land.levelAt(x, y),
    dropped: (t) => this.gradedLand.townGrade(t, { paths: {}, placed: [] }).dropped,
  });
  private townWait = 0;
  /** The neighbour villages that stand in buildings. */
  readonly villages = new Villages(() => this.gradedLand, growInWorker());
  private villageLights: SceneLight[] = [];
  /** The growing buildings. */
  readonly growings = new Growings((build) => this.rules?.builds.find((b) => b.id === build)?.grows?.config, growConfigs);
  private growOff = growOffPage(() => new Worker(new URL("./growWorker.ts", import.meta.url), { type: "module" }));
  /** What the player wants to take down of the building whose window is open. */
  readonly choice = new GrowChoice({
    state: () => this.state(),
    rules: () => this.rules,
    ground: (s) => this.gradedLand.view.growLand?.(s),
    config: (build) => this.growings.config(build),
    tiles: (id) => this.growings.tiles(id),
    layout: (config, a) => this.growings.layout(config, a),
    grow: (ask, done) => this.growOff(ask, done),
  });
  /** The pieces of that building the ground leaves no room for. */
  readonly blocks = new GrowBlocks({
    state: () => this.state(),
    rules: () => this.rules,
    ground: (s) => this.gradedLand.view.growLand?.(s),
    grow: (ask, done) => this.growOff(ask, done),
  });
  /** The starts asked for the ghost, and how to draw the one in hand again. */
  private starts = new Map<string, LayoutTile[] | null>();
  private startWanted: (() => void) | null = null;
  /** The growing building whose zones are shown, and one kind of it; set by the page. */
  zoneOf: () => { id: number; kind: string | null } | null = () => null;
  /** The tiles of the quarters, for the pointer. */
  private readonly quarters = new QuarterIndex();
  /** The quarter pointed at with empty hands: it is covered in white. */
  quarterOf: (quarters: QuarterIndex) => number | null = () => null;
  private coverKey = "";
  private zonesKey = "";
  /** The routes of trade to show on the map (the tab of a trading post open); set by the page. */
  tradeOf: () => { post: number; village: string | null } | null = () => null;
  private siteWait = 0;
  /** The build in hand, if any; set by the page. */
  inHand: () => BuildDef | undefined = () => undefined;
  /** The answer of the generator, for the rules; set by the page. */
  grown: (id: number, answer: GrowAnswer) => void = () => {};
  growFailed: (id: number, units?: { kind: string; n: number }[]) => void = () => {};
  /** Units could not be taken down: why, as a text of the rules. */
  cutFailed: (id: number, code: string, vars?: Record<string, string | number>) => void = () => {};
  /** Units of an order that found no room. */
  growRefunded: (id: number, units: { kind: string; n: number }[]) => void = () => {};
  /** Reeds and foam, and what they were last sent for. */
  private banks = new Banks((x, y) => this.parts.land.wetTile(x, y));
  private banksFor = "";
  private middle: Point = { x: 0, y: 0 };
  private state: () => GameState | null = () => null;
  private rules: Rules | null = null;
  private shown: MoodShown = { kind: "mood", night: 0, lights: [] };
  private sentMood = "";
  private hidden = new Set<string>();
  /** Changes of the land since the last picture. */
  private changed: Required<Omit<LandChange, "paint" | "things" | "coat" | "town">> = { hide: [], show: [], level: [], wet: [] };
  /** The paint of the ground as last sent. */
  private coats: Record<string, number> = {};
  private paintSeen: GameState["paint"];
  private sitesSeen = -1;
  private coatChanges: [number, number, number][] = [];
  /** The canals as last sent. */
  private canals: Record<string, number> = {};
  /** The tiles whose level the game changed, by who asked (`bld-<id>`, `earth`: the paths and the rails). */
  /** The line in hand. */
  private route: RouteShown | null = null;
  private flats = new Map<string, TileLevel[]>();
  /** The closed tiles of the grown buildings when their levels were given: another list, another shape. */
  private levelled = new Map<string, unknown>();
  /** The flags toward which the quarters grow. */
  readonly flag = new GrowFlag();
  readonly station = new StationPlace();
  private net = this.newNetwork();
  /** The buildings at work now. */
  private busy = new Set<number>();
  /** The goods of the belts, to send with the next picture. */
  private goods: SceneItems | null = null;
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
    parts.view.onDrawn = () => this.camera.pinned?.onPicture();
    this.now = parts.now ?? (() => performance.now());
    const { land } = parts;
    this.land = landShown(() => this.parts.land);
    this.walk = new Walk({ level: land.groundAt, wet: this.wet, solids: (x, y) => this.solids(x, y) });
  }

  /** Always the land shown now: the controller keeps this very object when the map changes. */
  readonly land: SceneLand;
  /** The land with the levels its paths and rails gave it. */
  get gradedLand(): GameLand {
    return this.parts.land.land;
  }
  cold(at: Point): boolean {
    return this.parts.land.cold(at);
  }
  get models(): SceneModels {
    return this.parts.models;
  }

  watch(state: () => GameState | null): void {
    this.state = state;
  }

  /** The view turns by quarter turns round its middle, the player: the world itself does not move. */
  turnView(step: number): void {
    const turn = (this.walk.turn + step + 4) % 4;
    this.walk.turn = deckView.turn = mapTurn.turn = turn;
    this.parts.view.camera.turnTo(turn);
  }

  /** Another land is drawn: what was asked of the old one is forgotten (the worker forgets it too). */
  newLand(land: LandIso): void {
    this.villages.clear();
    this.villageLights = [];
    this.growings.clear(true);
    this.parts.land = land;
    this.hidden.clear();
    this.flats.clear();
    this.levelled.clear();
    this.flag.drop();
    this.canals = {};
    this.coats = {};
    this.sitesSeen = -1;
    this.coatChanges = [];
    this.banks = new Banks((x, y) => this.parts.land.wetTile(x, y));
    this.banksFor = "";
    this.changed = { hide: [], show: [], level: [], wet: [] };
    this.walk.ground = { level: land.groundAt, wet: this.wet, solids: (x, y) => this.solids(x, y) };
  }

  /** One picture: the player walks, the controller works, then what changed is sent and the camera moves. */
  step(dt: number, paused = false, now = performance.now()): void {
    const { view } = this.parts;
    if (!paused) {
      if (this.mode === "player") this.move(dt);
      this.onFrame(dt);
      this.list.set("effects", this.effects.step(dt));
    }
    this.list.set("player", this.mode === "free" ? [] : [this.body()]);
    // in a pause too: the window of the trains is used there
    const shown = this.trainsShown(), lines = this.trainLines.update(shown ? (this.state() as MonoState | null)?.mono : undefined, shown);
    for (const [owner, things] of Object.entries(lines)) this.list.set(owner, things);
    const change = this.list.flush(), mood = JSON.stringify(this.shown);
    if (change || this.goods || mood !== this.sentMood) view.change({ ...change, ...(mood !== this.sentMood ? { mood: this.shown } : {}), ...(this.goods ? { items: this.goods } : {}) });
    this.sentMood = mood, this.goods = null;
    if (this.coatChanges.length) {
      view.changeLand({ coat: this.coatChanges });
      this.coatChanges = [];
    }
    const { hide, show, level, wet } = this.changed;
    if (hide.length || show.length || level.length || wet.length) {
      view.changeLand({ ...(hide.length ? { hide } : {}), ...(show.length ? { show } : {}), ...(level.length ? { level } : {}), ...(wet.length ? { wet } : {}) });
      this.changed = { hide: [], show: [], level: [], wet: [] };
    }
    view.player = this.mode === "free" ? undefined : "player";
    view.update(dt, now);
    for (const work of this.works.splice(0)) work();
  }

  private newNetwork(): NetworkScene {
    return new NetworkScene({ level: (x, y) => this.parts.land.naturalAt(x, y), water: (x, y) => this.parts.land.wetTile(x, y) }, false); // its banks: Banks2D
  }
  /** Water under the feet: not on a bridge. */
  private wet = (x: number, y: number): boolean => this.parts.land.wetTile(x, y) && !this.state()?.bridges?.[tileKey(x, y)];
  /** The levels a bridge raises who stands at (x, y). */
  private deck(x: number, y: number): number {
    const s = this.state();
    return s ? footLift(s, { level: this.parts.land.naturalAt }, x, y) : 0;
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

  /** The page moves something itself, step by step: it must step often. */
  get lively(): boolean {
    return this.effects.playing || this.doing.left > 0;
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
    const lift = boat === null ? this.deck(pos.x - 0.5, pos.y - 0.5) : 0;
    return { kind: "sprite", id: "player", ...(lift ? { lift } : {}), label: castLabel(`man_astronaut_${gesture}`), x: round(pos.x - 0.5), y: round(pos.y - 0.5), w: 1, h: 1, dir, clear: true, ...playerRim(), fps: FPS[gesture] * (moving && running ? 1.3 : 1) };
  }

  /** A beast may stand there: dry, nothing built, no trunk nor rock. */
  private open(x: number, y: number): boolean {
    const { land } = this.parts, p = land.plantAt(x, y);
    return !land.wetTile(x, y) && !this.gradedLand.inVillage(x, y) && !(p && (p.tree || p.sheet === "VoxRock")) && !solidOf(this.state()?.placed ?? []).has(tileKey(x, y));
  }

  /** The town totem last seen and its look. */
  private totemKey = "";

  /** What nobody walks through near a point: trunks, buildings, people. */
  private solids(x: number, y: number): Solids {
    const { land } = this.parts, discs = land.land.trunksNear(x - 0.5, y - 0.5, 1.5).map((d) => ({ x: d.x + 0.5, z: d.y + 0.5, r: d.r }));
    const s = this.state(), boxes: Solids["boxes"] = [], m = 0.18;
    for (const p of s?.placed ?? []) {
      const b = boxOf(p.cells);
      if (this.growings.has(p.id) || p.part || !p.built || x < b.x - 2 || x > b.x + b.w + 2 || y < b.y - 2 || y > b.y + b.h + 2) continue;
      // the town totem: its square is walked, not what stands on it
      const stands = this.rules && isTownTotem(this.rules.builds.find((d) => d.id === p.build)) ? totemSolidTiles(s!, this.rules, p) : [b];
      for (const t of stands) boxes.push({ x0: t.x + m, z0: t.y + m, x1: t.x + t.w - m, z1: t.y + t.h - m });
    }
    boxes.push(...this.towns.solids(x, y));
    boxes.push(...this.villages.solids(x, y, s?.paths ?? {}));
    boxes.push(...this.growings.solids(x, y));
    if (s) {
      const rail = monoSolids(s, { level: (i, j) => s.canals?.[tileKey(i, j)] ?? s.earth?.[tileKey(i, j)] ?? land.naturalAt(i, j) }, x, y);
      discs.push(...rail.discs), boxes.push(...rail.boxes);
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
      scene.list.set("boat", craft ? [{ kind: "sprite", id: "boat", label: vehicleLabel(craft.id), x: pos.x - 0.5, y: pos.y - 0.5, w: 1, h: 1, dir }] : []);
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
      this.mayor.clear();
      this.plans.clear();
      this.towns.clear();
      this.townWait = 0;
      const gone = [...this.villages.clear() ?? [], ...this.growings.clear() ?? []];
      this.villageLights = [];
      if (gone.length) this.parts.view.changeLand({ things: gone });
      this.beasts.clear();
      for (const owner of [...this.flats.keys()]) this.setLevels(owner, []);
      this.net = this.newNetwork();
      this.goods = { labels: [], at: new Float32Array(0) };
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
    // no plant leans over what is built: a tile round it is cleared
    covered: (s) => [...s.placed.flatMap((p) => ringOf(p.cells)), ...(this.rules ? this.towns.covered(s, this.rules) : [])],
    streets: () => [],
    aim: (aim, tool) => {
      this.tool = tool;
      this.list.set("aim", aimThings(aim, tool));
    },
    ghost: (model: string | null, cells: Point[] = [], r = 0, ok = false, earth?: Earth) => {
      const def = model ? this.inHand() : undefined;
      // a growing building: what it will start as there (its court turned to the road), on the tiles it will take
      this.startWanted = def?.grows ? () => {
        const s = this.state(), start = s && this.rules && this.startAt(s, this.rules, def, r, cells);
        const things = start ? startGhost(start, cells, ok) : [];
        this.list.set("ghost", [...ghostThings(`bld_${model}`, cells, r, ok, earth).filter((t) => t.id !== "ghost"), ...things]);
      } : null;
      if (this.startWanted) return this.startWanted();
      this.list.set("ghost", model ? ghostThings(`bld_${model}`, cells, r, ok, earth) : []);
    },
    quarter: (q, at) => this.list.set("quarter", q && at ? [{ kind: "mark", id: "quarter", shape: "text", x: at.x, y: at.y, w: 1, h: 1, up: 90, text: q }] : []),
    kindZones: true,
    lightLinks: true,
    zone: (zone) => this.list.set("zone", zoneThings(zone)),
    squares: (cells, color) => this.list.set("squares", squareThings(cells, color)),
    route: (route) => {
      this.list.set("route", routeThings(route));
      this.route = route;
      // the banks of a bridge in hand are shown raised
      this.setLevels("route", route?.levels ?? []);
    },
    outing: (o, me, dt) => {
      const done = this.outing.update(o, me, dt);
      this.list.set("outing", this.outing.things);
      return { done, held: this.outing.held };
    },
    feast: (at) => this.effects.puff("star", Math.floor(at.x), Math.floor(at.y), 2),
    launch: ((seconds: () => number) => ({ get countdown() {
      return seconds();
    }, climb: CLIMB }))(() => this.rules?.launch?.seconds ?? 0),
  };

  /** The brush of a ground tool under the mouse. */
  brush(b: BrushShown | null): void {
    this.list.set("brush", brushThings(b));
  }

  private sync(s: GameState, rules: Rules): void {
    // the earth moved under the paths, first: a building stands on the land as it is now
    this.gradedLand.townSize = townSizes(rules);
    const moved = this.gradedLand.sync(s);
    let banks = moved.length > 0;
    const first = !this.flats.has("earth");
    if (first) {
      const works = [...this.gradedLand.works()].map(([key, w]) => ({ x: xy(key)[0], y: xy(key)[1], level: w.to }));
      this.earthLevels = new Map(works.map((t) => [tileKey(t.x, t.y), t]));
      if (works.length) this.setLevels("earth", works), banks = true;
    } else if (moved.length) this.moveEarth(moved);
    if (banks) {
      this.list.set("banks", this.sides.things(this.parts.land, { ...s.banks, ...s.canals }, first ? null : this.touched));
      this.touched.clear();
    }
    this.drawVillages(s);
    const sites = this.villages.sites, paint = s.paint;
    if (paint !== this.paintSeen || sites.length !== this.sitesSeen) {
      this.paintSeen = paint, this.sitesSeen = sites.length;
      // the ground of the outposts, under what the player painted: not saved
      const coats: Record<string, number> = Object.assign({}, ...sites.map((v) => v.coats), paint);
      for (const k of new Set([...Object.keys(this.coats), ...Object.keys(coats)])) if (coats[k] !== this.coats[k]) this.coatChanges.push([...xy(k), coats[k] ?? 0]);
      this.coats = coats;
    }
    const canals = s.canals ?? {};
    if (canals !== this.canals) {
      for (const k of Object.keys(this.canals)) if (!(k in canals)) this.changed.wet.push([...xy(k), false]);
      for (const k of Object.keys(canals)) if (!(k in this.canals)) this.changed.wet.push([...xy(k), true]);
      this.canals = canals;
      this.list.set("canals", canalThings(canals, (x, y) => this.parts.land.wetTile(x, y)));
    }
    const gone = new Set([...this.flats.keys()].filter((k) => k.startsWith("bld-")));
    for (const p of s.placed) {
      if (p.part) continue; // on its building's ground
      const owner = `bld-${p.id}`;
      const drawn = gone.delete(owner) && this.flats.get(owner);
      if (!p.cells.length) continue;
      // the water under a viaduct keeps its own level
      const dry = p.cells.filter((c) => canals[tileKey(c.x, c.y)] === undefined);
      // drawn already, unless it is a monument that was moved
      if (drawn && !(rules.builds.find((b) => b.id === p.build)?.movable && (drawn.length !== dry.length || drawn[0].x !== dry[0]?.x || drawn[0].y !== dry[0]?.y))) continue;
      const grown = p.grow?.grown.length ? p.grow : null;
      if (grown) {
        // a quarter follows the land: each tile its level
        if (drawn && this.levelled.get(owner) === grown.closed) continue;
        this.levelled.set(owner, grown.closed);
        const levels = levelsOf(p);
        this.setLevels(owner, dry.map(({ x, y }) => ({ x, y, level: levels.get(tileKey(x, y)) ?? grown.level })));
        continue;
      }
      const level = dry.length < p.cells.length ? this.parts.land.groundAt(dry[0].x, dry[0].y) : this.parts.land.middle(p.cells);
      this.setLevels(owner, dry.map(({ x, y }) => ({ x, y, level })));
    }
    for (const owner of gone) this.setLevels(owner, []), this.levelled.delete(owner);
    this.list.set("buildings", buildingThings(s, rules, this.busy));
  }

  /** The tiles of the growing buildings, frame by frame while new ones come. */
  private drawGrowings(s: GameState, rules: Rules, dt: number): void {
    this.drawZones(s, rules);
    this.drawCover(s, rules);
    this.growings.levels = (now) => pathLevels(now, this.gradedLand.view);
    this.growings.update(s, dt);
    this.choice.update();
    const { id } = this.choice, kind = this.zoneOf()?.kind ?? null;
    if (id !== null) this.growings.lit(id, this.choice.colors(kind));
    else this.growings.lit(-1, null);
    const freed = this.choice.freed();
    this.list.set("freed", freed.length ? [{ kind: "mark", id: "grow-freed", shape: "tiles", tiles: freed, color: CHOICE_COLORS.gone, alpha: 0.3, edge: true, dashed: true }] : []);
    this.list.set("growflags", this.flag.marks(s));
    this.list.set("monostation", this.station.marks(s, rules, this.gradedLand.view));
    const things = this.growings.things();
    if (things) this.parts.view.changeLand({ things }), this.freePlayer(s);
    this.list.set("growth", this.growings.sprites());
    // each frame: in a scene the new ground comes under the smoke
    const town = this.growings.town();
    if (town) this.parts.view.changeLand({ town });
    if ((this.siteWait -= dt) > 0) return;
    // the bars and the marked grounds a few times a second: each change is a picture to draw
    this.siteWait = 0.25;
    this.list.set("growing", this.growings.marks(s, rules));
    const near = (p: Point) => [this.walk.pos, this.middle].some((c) => Math.hypot(c.x - p.x, c.y - p.y) < SITES);
    this.list.set("sites", this.growings.sites(s, rules, near, (p, done) => {
      const ask = nextAsk(s, rules, this.gradedLand.view.growLand?.(s), p);
      if (ask) this.growOff(ask, async (a) => a.ok && done(await this.growings.layout(ask.config, a)));
    }));
  }

  /** The town totem changed its look in play: dust and stars, as for what rises. The first look seen is not a change. */
  private totemRises(s: GameState, rules: Rules): void {
    const totem = s.placed.find((p) => p.built && isTownTotem(rules.builds.find((d) => d.id === p.build)));
    const look = totem && totemLook(s, rules), key = look ? `${totem!.id}:${look.stage}:${look.signs.map((x) => x.id)}` : "";
    if (totem && this.totemKey && this.totemKey !== key && this.totemKey.startsWith(`${totem.id}:`)) {
      const b = boxOf(totem.cells), x = b.x + Math.floor(b.w / 2), y = b.y + Math.floor(b.h / 2);
      this.effects.puff("dust", x, y, 1), this.effects.puff("star", x, y, 4);
    }
    this.totemKey = key;
  }

  /** A growth closed the player in, or built where they stand: to the nearest free tile. */
  private freePlayer(s: GameState): void {
    const at = { x: Math.floor(this.walk.pos.x), y: Math.floor(this.walk.pos.y) };
    for (const p of s.placed) {
      const solid = p.grow?.grown.length ? this.growings.blocked(p.id) : null;
      if (!solid || !p.cells.some((c) => c.x === at.x && c.y === at.y)) continue;
      const free = freeSpot(at, solid, new Set(p.cells.map((c) => tileKey(c.x, c.y))));
      if (free) this.walk.place(free.x + 0.5, free.y + 0.5);
    }
  }

  private drawCover(s: GameState, rules: Rules): void {
    const index = this.quarters.update(s, rules), id = this.quarterOf(index), key = id === null ? "" : `${id}|${index.version}`;
    if (key === this.coverKey) return;
    this.coverKey = key;
    this.list.set("quarter-cover", id === null ? [] : quarterCover(index.cells(id)));
  }

  /** The harvest zones of the growing building shown (pointed at, or in its window). */
  private drawZones(s: GameState, rules: Rules): void {
    const at = this.zoneOf(), zones = at ? growZones(s, rules, at.id, at.kind) : [];
    const key = JSON.stringify(zones);
    if (key === this.zonesKey) return;
    this.zonesKey = key;
    this.list.set("growzone", zones.map((z, i): SceneThing => ({ kind: "mark", id: `growzone-${i}`, shape: "tiles", tiles: zoneTiles(z), color: z.color, alpha: z.dashed ? 0.04 : 0.12, edge: true, dashed: z.dashed })));
  }

  private update(dt: number, s: GameState, rules: Rules, me: Point): void {
    const away = onTrip(s), now = this.now(), huts = s.placed.filter((p) => p.built && !p.grow?.grown.length && rules.builds.find((b) => b.id === p.build)?.houses).map((p) => boxOf(p.cells));
    const inside = (z: Citizen) => away.has(z.id) || huts.some((h) => z.x + 0.5 > h.x + 0.3 && z.x + 0.5 < h.x + h.w - 0.3 && z.y + 0.5 > h.y + 0.3 && z.y + 0.5 < h.y + h.h - 0.3);
    this.rules = rules;
    if (this.villages.update(s, rules, me)) this.sync(s, rules);
    this.drawGrowings(s, rules, dt);
    this.list.set("villages", this.villages.marks({ x: me.x + 0.5, y: me.y + 0.5 }, keyName("recolter")));
    this.list.set("people", this.people.things(s, rules, now, inside, (x, y) => this.deck(x, y), (p) => this.growings.walkable(p)));
    this.list.set("traders", this.traders.things(s, rules, now, [me, this.middle], (x, y) => this.deck(x, y), this.gradedLand.view));
    this.list.set("tradeways", this.traders.paths(s, rules, this.tradeOf(), this.gradedLand.view));
    this.list.set("mayor", this.mayor.things(s, rules, now, (x, y) => this.deck(x, y)));
    this.plans.step(s, rules, this.gradedLand.view, (n, sections) => this.state()?.seed === s.seed && this.planned(n, sections));
    if ((this.townWait -= dt) <= 0) {
      const { camera, window } = this.parts.view, middle = toLand(camera.view, window, window.w / 2, window.h / 2, this.parts.land.levelAt(Math.floor(me.x), Math.floor(me.y)));
      this.townWait = WALK_STEP;
      this.middle = middle;
      this.list.set("towns", this.towns.things(s, rules, [me, middle], now / 1000));
    }
    // the horses of the carriers and the beasts take the ways up and the bridges as people do
    this.list.set("beasts", this.beasts.things(beastsOf(s, rules), me, now, (id) => this.people.wayOf(id, now)).map((b) => lifted(b, (x, y) => this.deck(x, y))));
    const speed = this.speed();
    this.gameNow += dt * 1000 * speed;
    this.network(s, rules, speed);
    if ((this.slow -= dt) > 0 || !turns.may("slow")) return;
    this.slow = SLOW;
    this.waterside(s);
    // at work: nothing stops it, and a workshop has a batch going (as the 3D)
    this.busy = new Set(flowsNow(s, rules).buildings.filter((b) => b.status === "ok" && (!b.workshop || b.workshop.progress > 0)).map((b) => b.id));
    this.totemRises(s, rules);
    this.list.set("buildings", buildingThings(s, rules, this.busy));
    this.list.set("left", leftThings(s, rules, me, LEFT_REACH, (x, y) => this.parts.land.plantAt(x, y, true)));
    const lights: SceneLight[] = s.placed.flatMap((p) => {
      const light = p.built && rules.builds.find((b) => b.id === p.build)?.light, b = boxOf(p.cells);
      if (!light) return [];
      const lit = { r: light.radius * POOL, ...(light.color ? { color: light.color } : {}) };
      return p.part ? p.cells.map((c) => ({ x: c.x + 0.5, y: c.y + 0.5, ...lit })) : [{ x: b.x + b.w / 2, y: b.y + b.h / 2, ...lit }];
    });
    const w = rules.weather && s.age >= (rules.settings.weatherFrom ?? Infinity) ? weatherAt(s.seed, s.time, rules, s.clockStart) : { kind: "clear", power: 0 };
    const of = (kind: string) => w.kind === kind ? w.power : 0;
    lights.push(...this.villageLights, ...this.growings.lights());
    this.shown = { ...this.shown, lights, rain: this.storm ? 1 : of("rain"), snow: of("snow"), fog: of("fog"), season: clockOf(s.time, rules.settings, s.clockStart).season };
    this.list.set("smoke", smokeThings(s, rules));
  }

  /** The start of a growing building at a place, as the generator makes it; null until its answer is there. */
  private startAt(s: GameState, rules: Rules, def: BuildDef, r: number, cells: Point[]): LayoutTile[] | null {
    const ask = startAsk(s, rules, this.gradedLand.view.growLand?.(s), def.id, r, cells);
    if (!ask) return null;
    const key = JSON.stringify(ask);
    if (this.starts.has(key)) return this.starts.get(key)!;
    this.starts.set(key, null);
    if (this.starts.size > 64) this.starts.delete(this.starts.keys().next().value!);
    this.growOff(ask, async (a) => {
      this.starts.set(key, a.ok ? await this.growings.layout(ask.config, a) : []);
      // the ghost in hand, if it has not left
      this.startWanted?.();
    });
    return null;
  }

  /** The villages' buildings, and no plant on their ground. */
  private drawVillages(s: GameState): void {
    const things = this.villages.things(s);
    if (!things) return;
    for (const v of this.villages.sites) for (const k of v.plot) if (!this.hidden.has(k)) this.hide(...xy(k));
    this.parts.view.changeLand({ things });
    this.villageLights = this.villages.lights();
  }

  /** The reeds and foam, again when the view went far or something was built. */
  private waterside(s: GameState): void {
    const canals = s.canals ?? {}, cells = new Set(s.placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y))));
    const sizes = [s.paths, s.bridges ?? {}, canals].map((o) => Object.keys(o).length);
    const at = `${Math.round(this.middle.x / 16)},${Math.round(this.middle.y / 16)}:${sizes}:${cells.size}:${s.towns?.length ?? 0}`;
    if (at === this.banksFor) return;
    this.banksFor = at;
    const built = (x: number, y: number) => {
      const k = tileKey(x, y);
      return k in s.paths || !!s.bridges?.[k] || cells.has(k) || this.towns.at(x, y) !== null;
    };
    this.list.set("waterside", this.banks.things(this.middle, canals, built));
  }

  private events(events: GameEvent[], s: GameState, rules: Rules): void {
    for (const e of events) {
      if (e.type === "growReady") {
        const game = s.seed, seen = this.choice.reply(e.id, e.ask);
        // what the player was shown is what is done
        if (seen) {
          queueMicrotask(() => this.state()?.seed === game && this.grown(e.id, seen));
          continue;
        }
        // every tick makes a new state: the game is told by its seed; the rules refuse an answer nobody waits for
        this.growOff(e.ask, (answer) => this.state()?.seed === game && this.grown(e.id, answer));
      }
      if (e.type === "roadFlat") this.effects.puff("dust", e.x, e.y);
      if (e.type === "growFailed") this.growFailed(e.id, e.units);
      if (e.type === "growCutFailed") this.cutFailed(e.id, e.code, e.vars), this.choice.clear();
      if (e.type === "grown" && e.refunded.length) this.growRefunded(e.id, e.refunded);
      // the rocket left: the pad is drawn without it at once
      if (e.type === "launched") this.slow = 0;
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

  /** The ways, the wires and all that runs on them, with the line in hand as it will be laid. */
  private monoAsked = false;

  private network(s: GameState, rules: Rules, speed: number): void {
    // the sheets of the monorail, only once a game has one
    if (((s as MonoState).mono || this.station.waiting) && !this.monoAsked) this.monoAsked = true, this.parts.view.preload?.(MONO_PICTURES);
    const { groups, items } = this.net.update(withRoute(s, this.route), rules, this.gameNow, speed, this.now());
    for (const [owner, things] of Object.entries(groups)) this.list.set(owner, things);
    if (items) this.goods = items;
  }

  /** The levels `owner` gives to some tiles, in the place of those it gave before; none: the land as it was. Only what changes is drawn again. */
  setLevels(owner: string, tiles: TileLevel[]): void {
    const { land } = this.parts, now = new Set(tiles.map((t) => tileKey(t.x, t.y))), old = new Map(this.flats.get(owner)?.map((t) => [tileKey(t.x, t.y), t]));
    for (const { x, y } of old.values()) {
      if (now.has(tileKey(x, y))) continue;
      // another owner may hold this tile, or the game's earth: the drawing does not go back to the map's ground
      let kept: number | undefined;
      for (const [other, list] of this.flats) if (other !== owner) kept = list.find((t) => t.x === x && t.y === y)?.level ?? kept;
      land.setLevel(x, y, kept ?? null);
      this.touched.add(tileKey(x, y));
      this.changed.level.push({ x, y, level: kept ?? land.land?.movedAt?.(x, y) ?? null });
    }
    for (const t of tiles) {
      if (old.get(tileKey(t.x, t.y))?.level === t.level) continue;
      land.setLevel(t.x, t.y, t.level);
      this.touched.add(tileKey(t.x, t.y));
      this.changed.level.push({ ...t });
    }
    if (tiles.length) this.flats.set(owner, tiles);
    else this.flats.delete(owner);
  }

  private sides = new Banks2D();
  /** The tiles whose level changed since the sides of the earth were last drawn. */
  private touched = new Set<string>();
  /** The levels of the earth, by tile: tens of thousands in a big city, so only those the land moved are written again. */
  private earthLevels = new Map<string, TileLevel>();
  private moveEarth(moved: readonly Point[]): void {
    const { land } = this.parts;
    for (const { x, y } of moved) {
      const k = tileKey(x, y), level = this.gradedLand.movedAt(x, y), was = this.earthLevels.get(k);
      // the land has moved, whether the drawing had this level already or not
      this.touched.add(k);
      if (level === was?.level) continue;
      if (level === undefined) {
        this.earthLevels.delete(k);
        // as setLevels: another owner may hold this tile
        let kept: number | undefined;
        for (const [other, list] of this.flats) if (other !== "earth") kept = list.find((t) => t.x === x && t.y === y)?.level ?? kept;
        land.setLevel(x, y, kept ?? null);
        this.changed.level.push({ x, y, level: kept ?? null });
        continue;
      }
      this.earthLevels.set(k, { x, y, level });
      land.setLevel(x, y, level);
      this.changed.level.push({ x, y, level });
    }
    if (this.earthLevels.size) this.flats.set("earth", [...this.earthLevels.values()]);
    else this.flats.delete("earth");
  }

  // ---------- the hours ----------

  readonly mood: SceneMood = {
    clock: (hour) => {
      const lit = skyHour(this.sky, hour);
      this.shown = { ...this.shown, night: Math.round(nightAt(lit) * 50) / 50, ...(this.tellHour ? { hour: Math.round(lit * 20) / 20 } : { hour: undefined }) };
    },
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

  private pinnedTo(): Pinned {
    const inWindow = (p: LandPlace): LandPlace => {
      const { left, top } = this.parts.box();
      return { x: left + p.x, y: top + p.y, zoom: p.zoom };
    };
    const camera = () => this.parts.view.place ?? { x: 0, y: 0, zoom: 1, turn: 0 };
    return {
      camera: () => inWindow(camera()),
      // while the view turns the two do not compare
      picture: () => {
        const { drawn } = this.parts.view, now = camera();
        return inWindow(drawn?.turn === now.turn ? drawn : now);
      },
      onPicture: () => {},
    };
  }

  readonly camera: SceneCamera = {
    box: () => this.parts.box(),
    pick: (mouse, me, reach, walls) => this.pick(mouse, me, reach, walls),
    screenOf: (at, up = 0) => {
      const p = this.parts.view.screenOf(at.x, at.y, up * TILE_UP);
      return { x: p.sx, y: p.sy, behind: false };
    },
    bodyOf: (p) => {
      const at = this.parts.view.centreOf?.(`bld-${p.id}`);
      if (!at) return null;
      // smaller with the zoom and on a small building: the icon stays inside the picture
      const { w, h } = boxOf(p.cells), size = Math.round(Math.max(16, Math.min(34, (w + h) * 13 * this.parts.view.camera.view.zoom)));
      return { x: at.sx, y: at.sy, size, behind: false };
    },
    pinned: this.pinnedTo(),
    lookAt: (at, seconds = 2) => {
      this.parts.view.camera.lookAt(at.x, at.y, this.parts.land.levelAt(Math.floor(at.x), Math.floor(at.y)));
      this.staying = seconds;
    },
    open: () => {}, // the worker already makes what hides the player half transparent
  };

  /** The tile of a growing building whose picture is under a point of the window. */
  pieceAt(id: number, x: number, y: number): Point | null {
    return pieceUnder(this.parts.view, this.parts.box(), this.growings.tiles(id), x, y);
  }

  /** The tile of the ground under a point of the window. */
  tileAt(x: number, y: number): Point | null {
    const box = this.parts.box();
    return this.parts.view.tileUnder(x - box.left, y - box.top);
  }

  private pick(mouse: { x: number; y: number; inside: boolean }, me: Point, reach: number, walls: boolean): Aim {
    const { view, land } = this.parts;
    return aimAt({
      view,
      land,
      box: this.parts.box(),
      tool: this.tool,
      state: () => this.state(),
      quarters: this.rules && this.state() ? this.quarters.update(this.state()!, this.rules) : null,
      drawn: (id) => this.growings.tiles(id),
      prey: this.beasts.prey,
      screenOf: (at) => this.camera.screenOf(at),
    }, mouse, me, reach, walls);
  }
}

const xy = (key: string) => key.split(",").map(Number) as [number, number];
