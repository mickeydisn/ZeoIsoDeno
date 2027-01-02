/** What the iso scene is made of: its drawing helpers, the growth wiring and what the page plugs in. Base of SceneIso. */
import type { SceneItems, SceneMood as MoodShown } from "../../../../../../iso-game/protocol/scene.ts";
import type { SceneClient } from "../../../../../../iso-game/protocol/sceneClient.ts";
import type { BuildDef, GameState, Point, Rules } from "../../../../../../libs/engine/game/types.ts";
import type { GameLand } from "../../../../../../libs/engine/generator/map/land.ts";
import type { Aim, RouteShown, SceneCamera, SceneLand, SceneModels, ScenePlayer, SceneMood } from "../../../../../../libs/web/gameUi/play/world/scene.ts";
import type { StageMode } from "../../../../../../libs/web/gameUi/menus/stage.ts";
import { DrawList } from "../../../../../../iso-game/page/drawList.ts";
import { Effects } from "./effects.ts";
import type { LandIso } from "../land/landIso.ts";
import { landShown } from "../land/landIso.ts";
import { BeastsIso } from "../people/beasts.ts";
import { type Sky } from "./skyChoice.ts";
import { OutingIso } from "../things/outing.ts";
import { NetworkScene } from "../network/network.ts";
import { QuarterIndex } from "../growing/quarterUnder.ts";
import { MayorIso } from "../people/mayorThings.ts";
import { MayorDrive } from "../../../../../../iso-game/page/mayorPlans.ts";
import { People } from "../people/people.ts";
import { Traders } from "../people/traders.ts";
import { Towns } from "../things/townThings.ts";
import { growInWorker, Villages } from "../things/villages.ts";
import { GrowBlocks } from "../growing/growBlocks.ts";
import { GrowChoice } from "../growing/growChoice.ts";
import { GrowFlag } from "../../../../../../iso-game/page/growFlag.ts";
import { Growings, growOffPage } from "../../../../../../iso-game/page/growings.ts";
import { growConfigs } from "../../../../../../libs/web/growConfigs.ts";
import type { GrowAnswer } from "../../../../../../libs/engine/game/growing/types.ts";
import { Walk } from "../people/walk.ts";
import { StationPlace } from "../things/stationPlace.ts";
import { TrainLines, type TrainsShown } from "../network/trainLines.ts";
import { GrowDraw } from "../growing/growDraw.ts";
import { LandEdits, type TileLevel } from "../land/landEdits.ts";
import { LandSync } from "../land/landSync.ts";
import { PlayerBody } from "../people/playerBody.ts";
import { sceneCamera } from "./sceneCamera.ts";
import { TotemRise } from "./sceneAir.ts";
import { Underfoot } from "../land/underfoot.ts";

export type SceneView = Pick<SceneClient, "camera" | "window" | "change" | "changeLand" | "update" | "pick" | "tileUnder" | "screenOf" | "groundAt"> & Partial<Pick<SceneClient, "centreOf" | "place" | "drawn" | "onDrawn" | "preload">> & { player: string | undefined };

export interface SceneIsoParts {
  land: LandIso;
  models: SceneModels;
  view: SceneView;
  box(): { left: number; top: number; width: number; height: number };
  now?: () => number;
}

export abstract class SceneBase {
  mode: StageMode = "free";
  readonly shift = 0.5;
  tellHour = false;
  /** The light chosen in the settings: the game's clock, or a forced day, dusk or night on the picture only. */
  protected skyNow: Sky = "normal";
  protected hourNow?: number;
  get sky(): Sky {
    return this.skyNow;
  }
  /** Lit at once: a paused game (the window of the settings) calls no clock. */
  set sky(s: Sky) {
    this.skyNow = s;
    if (this.hourNow !== undefined) this.mood.clock(this.hourNow, 0);
  }
  onFrame: (dt: number) => void = () => {};
  protected works: (() => void)[] = [];
  later = (work: () => void): void => void this.works.push(work);
  /** What the window of the trains shows, set by the page; null: closed. */
  trainsShown: () => TrainsShown | null = () => null;
  protected trainLines = new TrainLines();

  readonly walk: Walk;
  /** The camera stays on the mayor, not on the player. */
  following = false;
  onFollow: (on: boolean) => void = () => {};
  follow(on: boolean): boolean {
    this.following = on && this.mayorSeen;
    this.parts.view.camera.watch(this.following);
    this.parts.view.camera.back();
    this.onFollow(this.following);
    return this.following;
  }
  protected get mayorSeen(): boolean {
    const m = this.state()?.mayor;
    return !!m?.self && m.mode !== "off";
  }
  /** From the sky: moves the free camera at each picture (ui/hud/watch.ts); null: the camera stays with somebody. */
  roam: ((dt: number) => void) | null = null;
  /** The camera goes where the player wants, tied to nobody. */
  get flying(): boolean {
    return !!this.roam && !this.following;
  }
  /** The land under the middle of the screen, while it flies. */
  protected under: Point | null = null;
  protected fly(dt: number): void {
    if (!this.flying) return void (this.under = null);
    const { camera, window, tileUnder } = this.parts.view;
    camera.free = true, this.body.staying = 0;
    this.roam!(dt);
    this.under = tileUnder.call(this.parts.view, window.w / 2, window.h / 2) ?? { x: camera.view.x, y: camera.view.y };
  }
  /** Who the camera stays with, or the land it flies over: the land is made round there. */
  get eye(): Point {
    if (this.under) return this.under;
    if (!this.following) return this.walk.pos;
    const { x, y } = this.mayorDrive.walk.body.at(this.now());
    return { x: x + this.shift, y: y + this.shift };
  }
  get followed(): Point | null {
    return this.following ? this.eye : null;
  }
  protected list = new DrawList();
  protected effects = new Effects();
  protected totem = new TotemRise(this.effects);
  protected people = new People();
  protected traders = new Traders();
  protected mayor = new MayorIso();
  readonly mayorDrive = new MayorDrive(() => new Worker(new URL("/game-iso2/js/play/people/mayorWorker.ts", import.meta.url), { type: "module" }));
  /** How fast the game goes (0: paused), and its own clock (ms): the trains and boats go by it. */
  speed: () => number = () => 1;
  protected gameNow = 0;
  protected beasts = new BeastsIso((x, y) => this.underfoot.open(x, y));
  protected outing = new OutingIso();
  readonly towns = new Towns({
    wet: (x, y) => this.parts.land.land.wetTile(x, y),
    level: (x, y) => this.parts.land.levelAt(x, y),
    dropped: (t) => this.gradedLand.townGrade(t, { paths: {}, placed: [] }).dropped,
  });
  protected townWait = 0;
  readonly villages = new Villages(() => this.gradedLand, growInWorker());
  readonly growings = new Growings((build) => this.rules?.builds.find((b) => b.id === build)?.grows?.config, growConfigs);
  protected growOff = growOffPage(() => new Worker(new URL("/game-iso2/js/play/growing/growWorker.ts", import.meta.url), { type: "module" }));
  readonly choice = new GrowChoice({
    state: () => this.state(),
    rules: () => this.rules,
    ground: (s) => this.gradedLand.view.growLand?.(s),
    config: (build) => this.growings.config(build),
    tiles: (id) => this.growings.tiles(id),
    layout: (config, a) => this.growings.layout(config, a),
    grow: (ask, done) => this.growOff(ask, done),
  });
  readonly blocks = new GrowBlocks({
    state: () => this.state(),
    rules: () => this.rules,
    ground: (s) => this.gradedLand.view.growLand?.(s),
    grow: (ask, done) => this.growOff(ask, done),
  });
  zoneOf: () => { id: number; kind: string | null } | null = () => null;
  protected readonly quarters = new QuarterIndex();
  coverOf: (quarters: QuarterIndex) => number | null = () => null;
  tradeOf: () => { post: number; village: string | null } | null = () => null;
  inHand: () => BuildDef | undefined = () => undefined;
  grown: (id: number, answer: GrowAnswer) => void = () => {};
  growFailed: (id: number, units?: { kind: string; n: number }[]) => void = () => {};
  cutFailed: (id: number, code: string, vars?: Record<string, string | number>) => void = () => {};
  growRefunded: (id: number, units: { kind: string; n: number }[]) => void = () => {};
  protected middle: Point = { x: 0, y: 0 };
  protected state: () => GameState | null = () => null;
  protected rules: Rules | null = null;
  protected shown: MoodShown = { kind: "mood", night: 0, lights: [] };
  protected sentMood = "";
  protected route: RouteShown | null = null;
  /** The flags toward which the quarters grow. */
  readonly flag = new GrowFlag();
  readonly station = new StationPlace();
  protected net = this.newNetwork();
  protected busy = new Set<number>();
  protected goods: SceneItems | null = null;
  protected slow = 0;
  protected fogKey = "";
  protected storm = false;
  protected tool = false;
  protected now: () => number;
  protected edits: LandEdits;
  protected landSync: LandSync;
  protected underfoot: Underfoot;
  body: PlayerBody;
  protected growDraw: GrowDraw;

  constructor(protected parts: SceneIsoParts) {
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
      coverOf: (quarters) => this.coverOf(quarters),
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

  protected newNetwork(): NetworkScene {
    return new NetworkScene({ level: (x, y) => this.parts.land.naturalAt(x, y), water: (x, y) => this.parts.land.wetTile(x, y) }, false); // its banks: Banks2D
  }

  abstract readonly mood: SceneMood;
  abstract setLevels(owner: string, tiles: TileLevel[]): void;
  protected abstract pick(mouse: { x: number; y: number; inside: boolean }, me: Point, reach: number, walls: boolean): Aim;
}
