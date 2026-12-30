/**
 * The iso world as the play controller sees it (`GameScene`): the page keeps what must answer at once (land, player,
 * camera) and sends the drawing to the worker as changes (`SceneClient`). No rule of the game here.
 *
 * Its parts: landIso.ts (the land), landSync.ts and landEdits.ts (what the game changes on it), walk.ts, playerBody.ts and
 * underfoot.ts (the player), stateThings.ts, people.ts and growDraw.ts (the state drawn), effects.ts and outing.ts (what
 * lives a moment), marks.ts (the marks of the hand), sceneCamera.ts, sceneAir.ts, drawList.ts (the changes).
 *
 * A place of the rules is drawn in the middle of its tile: point = place + 0.5 (`shift`), for the people as for the plants.
 */
import type { SceneItems, SceneMood as MoodShown } from "../../../../../../iso-game/protocol/scene.ts";
import type { SceneClient } from "../../../../../../iso-game/protocol/sceneClient.ts";
import { toLand } from "../../../../../../libs/engine/iso/view.ts";
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import type { BuildDef, Citizen, GameEvent, GameState, Point, Rules } from "../../../../../../libs/engine/game/types.ts";
import { weatherAt } from "../../../../../../libs/engine/game/day/weather.ts";
import type { GameLand } from "../../../../../../libs/engine/generator/map/land.ts";
import type { Aim, GameScene, RouteShown, SceneCamera, SceneDrawing, SceneLand, SceneModels, SceneMood, ScenePlayer } from "../../../../../../libs/web/gameUi/play/world/scene.ts";
import { turns } from "../../../../../../libs/web/gameUi/play/screen/turns.ts";
import { beastsOf } from "../../../../../../libs/web/gameUi/play/world/beasts.ts";
import { flowsNow } from "../../../../../../libs/web/gameUi/messages/flowsNow.ts";
import type { StageMode } from "../../../../../../libs/web/gameUi/menus/stage.ts";
import { DrawList } from "../../../../../../iso-game/page/drawList.ts";
import { Effects } from "./effects.ts";
import { CLIMB } from "../launch/timeline.ts";
import type { LandIso } from "../land/landIso.ts";
import { landShown } from "../land/landIso.ts";
import { aimThings, ringOf } from "../hand/aim.ts";
import { BeastsIso } from "../people/beasts.ts";
import { boxOf, brushThings, type Earth, routeThings, squareThings, zoneThings } from "../hand/marks.ts";
import { nightAt } from "./night.ts";
import { type Sky, skyHour } from "./skyChoice.ts";
import { OutingIso } from "../things/outing.ts";
import { NetworkScene } from "../network/network.ts";
import { lifted } from "../network/climb.ts";
import { withRoute } from "../hand/paths.ts";
import { aimAt, pieceUnder } from "../hand/pointing.ts";
import { QuarterIndex } from "../growing/quarterUnder.ts";
import { MayorIso } from "../people/mayorThings.ts";
import { MayorPlans, planOffPage } from "../../../../../../iso-game/page/mayorPlans.ts";
import type { Section } from "../../../../../../libs/engine/game/cityMayor/types.ts";
import { People } from "../people/people.ts";
import { Traders } from "../people/traders.ts";
import { onTrip } from "../../../../../../libs/engine/game/trade/routes.ts";
import { smokeThings } from "../people/folk.ts";
import { clockOf } from "../../../../../../libs/engine/game/day/clock.ts";
import { buildingThings, leftThings } from "../things/stateThings.ts";
import { Towns, WALK_STEP } from "../things/townThings.ts";
import { growInWorker, Villages } from "../things/villages.ts";
import { GrowBlocks } from "../growing/growBlocks.ts";
import { GrowChoice } from "../growing/growChoice.ts";
import { GrowFlag } from "../../../../../../iso-game/page/growFlag.ts";
import { Growings, growOffPage } from "../../../../../../iso-game/page/growings.ts";
import { growConfigs } from "../../../../../../libs/web/growConfigs.ts";
import type { GrowAnswer } from "../../../../../../libs/engine/game/growing/types.ts";
import { keyName } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { Walk } from "../people/walk.ts";
import { deckView } from "../network/decks.ts";
import type { MonoState } from "../network/mono.ts";
import { MONO_PICTURES } from "../../../../../../libs/engine/registry/monoLabels.ts";
import { StationPlace } from "../things/stationPlace.ts";
import { mapTurn } from "../../../../../../libs/web/gameUi/map/followMath.ts";
import type { BrushShown } from "../hand/groundHand.ts";
import { TrainLines, type TrainsShown } from "../network/trainLines.ts";
import { GrowDraw } from "../growing/growDraw.ts";
import { LandEdits, type TileLevel } from "../land/landEdits.ts";
import { LandSync } from "../land/landSync.ts";
import { xy } from "../network/geo.ts";
import { PlayerBody } from "../people/playerBody.ts";
import { sceneCamera } from "./sceneCamera.ts";
import { AREA, AREAS, explored, lampLights, TotemRise } from "./sceneAir.ts";
import { Underfoot } from "../land/underfoot.ts";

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
  private totem = new TotemRise(this.effects);
  private people = new People();
  private traders = new Traders();
  /** The mayor who lays the streets, and the answers to his questions; `planned` is set by the page. */
  private mayor = new MayorIso();
  private plans = new MayorPlans(planOffPage(() => new Worker(new URL("../people/mayorWorker.ts", import.meta.url), { type: "module" })));
  planned: (n: number, sections: Section[]) => void = () => {};
  /** How fast the game goes (0: paused), and its own clock (ms): the trains and boats go by it. */
  speed: () => number = () => 1;
  private gameNow = 0;
  private beasts = new BeastsIso((x, y) => this.underfoot.open(x, y));
  private outing = new OutingIso();
  readonly towns = new Towns({
    wet: (x, y) => this.parts.land.land.wetTile(x, y),
    level: (x, y) => this.parts.land.levelAt(x, y),
    dropped: (t) => this.gradedLand.townGrade(t, { paths: {}, placed: [] }).dropped,
  });
  private townWait = 0;
  /** The neighbour villages that stand in buildings. */
  readonly villages = new Villages(() => this.gradedLand, growInWorker());
  /** The growing buildings. */
  readonly growings = new Growings((build) => this.rules?.builds.find((b) => b.id === build)?.grows?.config, growConfigs);
  private growOff = growOffPage(() => new Worker(new URL("../growing/growWorker.ts", import.meta.url), { type: "module" }));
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
  /** The growing building whose zones are shown, and one kind of it; set by the page. */
  zoneOf: () => { id: number; kind: string | null } | null = () => null;
  /** The tiles of the quarters, for the pointer. */
  private readonly quarters = new QuarterIndex();
  /** The quarter pointed at with empty hands: it is covered in white. */
  quarterOf: (quarters: QuarterIndex) => number | null = () => null;
  /** The routes of trade to show on the map (the tab of a trading post open); set by the page. */
  tradeOf: () => { post: number; village: string | null } | null = () => null;
  /** The build in hand, if any; set by the page. */
  inHand: () => BuildDef | undefined = () => undefined;
  /** The answer of the generator, for the rules; set by the page. */
  grown: (id: number, answer: GrowAnswer) => void = () => {};
  growFailed: (id: number, units?: { kind: string; n: number }[]) => void = () => {};
  /** Units could not be taken down: why, as a text of the rules. */
  cutFailed: (id: number, code: string, vars?: Record<string, string | number>) => void = () => {};
  /** Units of an order that found no room. */
  growRefunded: (id: number, units: { kind: string; n: number }[]) => void = () => {};
  private middle: Point = { x: 0, y: 0 };
  private state: () => GameState | null = () => null;
  private rules: Rules | null = null;
  private shown: MoodShown = { kind: "mood", night: 0, lights: [] };
  private sentMood = "";
  /** The line in hand. */
  private route: RouteShown | null = null;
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
  private now: () => number;
  private edits: LandEdits;
  private landSync: LandSync;
  private underfoot: Underfoot;
  private body: PlayerBody;
  private growDraw: GrowDraw;

  constructor(private parts: SceneIsoParts) {
    parts.view.onDrawn = () => this.camera.pinned?.onPicture();
    this.now = parts.now ?? (() => performance.now());
    const { land } = parts;
    this.land = landShown(() => this.parts.land);
    this.edits = new LandEdits(parts, this.effects);
    this.landSync = new LandSync(parts, this.edits, this.list, this.villages, this.towns);
    this.underfoot = new Underfoot(parts, { state: () => this.state(), rules: () => this.rules, now: () => this.now(), towns: this.towns, villages: this.villages, growings: this.growings, people: this.people });
    this.walk = new Walk({ level: land.groundAt, wet: this.underfoot.wet, solids: (x, y) => this.underfoot.solids(x, y) });
    this.body = new PlayerBody(parts, this.walk, this.list, this.effects, (x, y) => this.underfoot.deck(x, y));
    this.player = this.body.player;
    this.growDraw = new GrowDraw({
      parts,
      list: this.list,
      growings: this.growings,
      growOff: this.growOff,
      choice: this.choice,
      flag: this.flag,
      station: this.station,
      walk: this.walk,
      quarters: this.quarters,
      state: () => this.state(),
      rules: () => this.rules,
      zoneOf: () => this.zoneOf(),
      quarterOf: (quarters) => this.quarterOf(quarters),
      inHand: () => this.inHand(),
    });
    this.camera = sceneCamera(parts, (mouse, me, reach, walls) => this.pick(mouse, me, reach, walls), (seconds) => void (this.body.staying = seconds));
  }

  readonly player: ScenePlayer;
  readonly camera: SceneCamera;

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
    this.growings.clear(true);
    this.parts.land = land;
    this.edits.reset();
    this.landSync.reset();
    this.flag.drop();
    this.walk.ground = { level: land.groundAt, wet: this.underfoot.wet, solids: (x, y) => this.underfoot.solids(x, y) };
  }

  /** One picture: the player walks, the controller works, then what changed is sent and the camera moves. */
  step(dt: number, paused = false, now = performance.now()): void {
    const { view } = this.parts;
    if (!paused) {
      if (this.mode === "player") this.body.move(dt);
      this.onFrame(dt);
      this.list.set("effects", this.effects.step(dt));
    }
    this.list.set("player", this.mode === "free" ? [] : [this.body.sprite()]);
    // in a pause too: the window of the trains is used there
    const shown = this.trainsShown(), lines = this.trainLines.update(shown ? (this.state() as MonoState | null)?.mono : undefined, shown);
    for (const [owner, things] of Object.entries(lines)) this.list.set(owner, things);
    const change = this.list.flush(), mood = JSON.stringify(this.shown);
    if (change || this.goods || mood !== this.sentMood) view.change({ ...change, ...(mood !== this.sentMood ? { mood: this.shown } : {}), ...(this.goods ? { items: this.goods } : {}) });
    this.sentMood = mood, this.goods = null;
    if (this.landSync.coatChanges.length) {
      view.changeLand({ coat: this.landSync.coatChanges });
      this.landSync.coatChanges = [];
    }
    const { hide, show, level, wet } = this.edits.changed;
    if (hide.length || show.length || level.length || wet.length) {
      view.changeLand({ ...(hide.length ? { hide } : {}), ...(show.length ? { show } : {}), ...(level.length ? { level } : {}), ...(wet.length ? { wet } : {}) });
      this.edits.changed = { hide: [], show: [], level: [], wet: [] };
    }
    view.player = this.mode === "free" ? undefined : "player";
    view.update(dt, now);
    for (const work of this.works.splice(0)) work();
  }

  private newNetwork(): NetworkScene {
    return new NetworkScene({ level: (x, y) => this.parts.land.naturalAt(x, y), water: (x, y) => this.parts.land.wetTile(x, y) }, false); // its banks: Banks2D
  }

  /** The page moves something itself, step by step: it must step often. */
  get lively(): boolean {
    return this.effects.playing || this.body.working;
  }

  /** The player does a gesture for a moment, turned to a place. */
  act(name: string, seconds: number, at?: Point): void {
    this.body.act(name, seconds, at);
  }

  // ---------- the drawing ----------

  readonly draw: SceneDrawing = {
    frame: () => {},
    sync: (s, rules) => this.landSync.sync(s, rules, this.busy),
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
      this.landSync.villageLights = [];
      if (gone.length) this.parts.view.changeLand({ things: gone });
      this.beasts.clear();
      for (const owner of [...this.edits.flats.keys()]) this.setLevels(owner, []);
      this.net = this.newNetwork();
      this.goods = { labels: [], at: new Float32Array(0) };
      this.slow = 0;
    },
    forgetPlants: () => {
      for (const key of this.edits.hidden) this.edits.show(...xy(key));
    },
    shake: (x, y) => this.edits.sway(x, y),
    hide: (x, y, now) => {
      const p = now ? null : this.parts.land.plantAt(x, y);
      if (p) this.effects.fall(x, y, this.edits.pictureOf(p));
      this.edits.hide(x, y);
      this.slow = 0;
    },
    grow: (x, y) => {
      if (this.edits.hidden.has(tileKey(x, y))) this.edits.show(x, y);
      this.slow = 0;
    },
    // no plant leans over what is built: a tile round it is cleared
    covered: (s) => [...s.placed.flatMap((p) => ringOf(p.cells)), ...(this.rules ? this.towns.covered(s, this.rules) : [])],
    streets: () => [],
    aim: (aim, tool) => {
      this.tool = tool;
      this.list.set("aim", aimThings(aim, tool));
    },
    ghost: (model: string | null, cells: Point[] = [], r = 0, ok = false, earth?: Earth) => this.growDraw.ghost(model, cells, r, ok, earth),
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

  private update(dt: number, s: GameState, rules: Rules, me: Point): void {
    const away = onTrip(s), now = this.now(), huts = s.placed.filter((p) => p.built && !p.grow?.grown.length && rules.builds.find((b) => b.id === p.build)?.houses).map((p) => boxOf(p.cells));
    const inside = (z: Citizen) => away.has(z.id) || huts.some((h) => z.x + 0.5 > h.x + 0.3 && z.x + 0.5 < h.x + h.w - 0.3 && z.y + 0.5 > h.y + 0.3 && z.y + 0.5 < h.y + h.h - 0.3);
    this.rules = rules;
    if (this.villages.update(s, rules, me)) this.landSync.sync(s, rules, this.busy);
    this.growDraw.draw(s, rules, dt, this.middle);
    this.list.set("villages", this.villages.marks({ x: me.x + 0.5, y: me.y + 0.5 }, keyName("recolter")));
    this.list.set("people", this.people.things(s, rules, now, inside, (x, y) => this.underfoot.deck(x, y), (p) => this.growings.walkable(p)));
    this.list.set("traders", this.traders.things(s, rules, now, [me, this.middle], (x, y) => this.underfoot.deck(x, y), this.gradedLand.view));
    this.list.set("tradeways", this.traders.paths(s, rules, this.tradeOf(), this.gradedLand.view));
    this.list.set("mayor", this.mayor.things(s, rules, now, (x, y) => this.underfoot.deck(x, y)));
    this.plans.step(s, rules, this.gradedLand.view, (n, sections) => this.state()?.seed === s.seed && this.planned(n, sections));
    if ((this.townWait -= dt) <= 0) {
      const { camera, window } = this.parts.view, middle = toLand(camera.view, window, window.w / 2, window.h / 2, this.parts.land.levelAt(Math.floor(me.x), Math.floor(me.y)));
      this.townWait = WALK_STEP;
      this.middle = middle;
      this.list.set("towns", this.towns.things(s, rules, [me, middle], now / 1000));
    }
    // the horses of the carriers and the beasts take the ways up and the bridges as people do
    this.list.set("beasts", this.beasts.things(beastsOf(s, rules), me, now, (id) => this.people.wayOf(id, now)).map((b) => lifted(b, (x, y) => this.underfoot.deck(x, y))));
    const speed = this.speed();
    this.gameNow += dt * 1000 * speed;
    this.network(s, rules, speed);
    if ((this.slow -= dt) > 0 || !turns.may("slow")) return;
    this.slow = SLOW;
    this.landSync.waterside(s, this.middle);
    // at work: nothing stops it, and a workshop has a batch going (as the 3D)
    this.busy = new Set(flowsNow(s, rules).buildings.filter((b) => b.status === "ok" && (!b.workshop || b.workshop.progress > 0)).map((b) => b.id));
    this.totem.look(s, rules);
    this.list.set("buildings", buildingThings(s, rules, this.busy));
    this.list.set("left", leftThings(s, rules, me, LEFT_REACH, (x, y) => this.parts.land.plantAt(x, y, true)));
    const lights = lampLights(s, rules);
    const w = rules.weather && s.age >= (rules.settings.weatherFrom ?? Infinity) ? weatherAt(s.seed, s.time, rules, s.clockStart) : { kind: "clear", power: 0 };
    const of = (kind: string) => w.kind === kind ? w.power : 0;
    lights.push(...this.landSync.villageLights, ...this.growings.lights());
    this.shown = { ...this.shown, lights, rain: this.storm ? 1 : of("rain"), snow: of("snow"), fog: of("fog"), season: clockOf(s.time, rules.settings, s.clockStart).season };
    this.list.set("smoke", smokeThings(s, rules));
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
      if (e.type === "gesture") this.body.gathers(e, s, rules);
    }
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

  setLevels(owner: string, tiles: TileLevel[]): void {
    this.edits.setLevels(owner, tiles);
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
    const { pos } = this.walk, cx = Math.floor(pos.x / AREA) - AREAS, cy = Math.floor(pos.y / AREA) - AREAS;
    if (this.fogKey === (this.fogKey = `${key} ${cx},${cy}`)) return;
    this.shown = { ...this.shown, explored: explored(cx, cy, seen) };
  }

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
