/**
 * The iso world as the play controller sees it (`GameScene`): the page keeps what must answer at
 * once (land, player, camera) and sends the drawing to the worker as messages.
 *
 * SKELETON, not wired to main.ts yet. Done: the marks of the hand, the camera, the night, the trees
 * taken away. To write (marked TODO): the state drawn (buildings, people, belts...), the walk, the
 * land itself (`IsoLand`, given from outside).
 */
import type { LandChange, SceneMood as MoodShown } from "../../../../../iso-game/protocol/scene.ts";
import { type IsoView, toLand, toScreen } from "../../../../../libs/engine/iso/view.ts";
import type { GameState, Point } from "../../../../../libs/engine/game/types.ts";
import type {
  GameScene,
  SceneCamera,
  SceneDrawing,
  SceneLand,
  SceneModels,
  SceneMood,
  ScenePlayer,
} from "../../../../../libs/web/gameUi/play/scene.ts";
import type { StageMode } from "../../../../../libs/web/gameUi/stage.ts";
import { DrawList } from "./drawList.ts";
import { ghostThings, routeThings, squareThings, zoneThings } from "./marks.ts";
import { nightAt } from "./night.ts";

/** The land read by the page. `levelAt`: the level of the ground at a point, for the screen. */
export interface IsoLand extends SceneLand {
  levelAt(x: number, y: number): number;
}

/** What the scene is given: the land, the drawings, the worker and the window. */
export interface SceneIsoParts {
  land: IsoLand;
  models: SceneModels;
  /** `sceneSender(worker)` of iso-game/protocol/sceneMessages.ts fits. */
  send(action: "scene" | "land" | "view", payload: object): void;
  /** The canvas in the window. */
  box(): { left: number; top: number; width: number; height: number };
}

export class SceneIso implements GameScene {
  mode: StageMode = "free";
  /** As in the 3D game: the same save puts the people on the same spot. */
  readonly shift = 0.25;
  onFrame: (dt: number) => void = () => {};

  private list = new DrawList();
  private state: () => GameState | null = () => null;
  private view: IsoView = { x: 0, y: 0, z: 0, zoom: 1 };
  private sentView = "";
  private shown: MoodShown = { kind: "mood", night: 0, lights: [] };
  private sentMood = "";
  private hidden = new Set<string>();
  /** Plants hidden or back since the last picture. */
  private changed: Required<Pick<LandChange, "hide" | "show">> = { hide: [], show: [] };

  constructor(private parts: SceneIsoParts) {}

  get land(): SceneLand {
    return this.parts.land;
  }
  get models(): SceneModels {
    return this.parts.models;
  }

  watch(state: () => GameState | null): void {
    this.state = state;
  }

  /** One picture: the controller works, then what changed is sent. */
  step(dt: number): void {
    this.onFrame(dt);
    const change = this.list.flush();
    const mood = JSON.stringify(this.shown);
    if (change || mood !== this.sentMood) this.parts.send("scene", { ...change, mood: this.shown });
    this.sentMood = mood;
    if (this.changed.hide.length || this.changed.show.length) this.parts.send("land", this.changed);
    this.changed = { hide: [], show: [] };
    const view = JSON.stringify(this.view);
    if (view !== this.sentView) this.parts.send("view", { ...this.view, player: "player" });
    this.sentView = view;
  }

  readonly draw: SceneDrawing = {
    frame: () => {},
    sync: () => {}, // TODO: buildings and paths of the state, as ground and sprites
    update: () => {}, // TODO: people, belts, trains, boats, towns
    events: () => {},
    clear: () => {
      this.list.clear();
      this.forget();
    },
    forgetPlants: () => this.forget(),
    shake: () => {},
    hide: (x, y) => {
      this.hidden.add(`${x},${y}`);
      this.changed.hide.push([x, y]);
    },
    grow: (x, y) => {
      if (this.hidden.delete(`${x},${y}`)) this.changed.show.push([x, y]);
    },
    covered: () => [],
    aim: (aim, tool) =>
      this.list.set("aim", !tool && aim.tile ? squareThings([aim.tile], 0xffffff).map((t) => ({ ...t, id: "aim" })) : []),
    ghost: (model, cells = [], r = 0, ok = false) => this.list.set("ghost", model ? ghostThings(model, cells, r, ok) : []),
    quarter: () => {},
    zone: (zone) => this.list.set("zone", zoneThings(zone)),
    squares: (cells, color) => this.list.set("squares", squareThings(cells, color)),
    route: (route) => this.list.set("route", routeThings(route)),
    outing: () => ({ done: false, held: 0 }),
    feast: () => {},
    trainHeads: () => new Map<number, Point>(),
    launch: { countdown: 0, climb: 0 },
  };

  private forget(): void {
    for (const key of this.hidden) this.changed.show.push(key.split(",").map(Number) as [number, number]);
    this.hidden.clear();
  }

  readonly mood: SceneMood = {
    clock: (hour) => {
      this.shown = { ...this.shown, night: Math.round(nightAt(hour) * 50) / 50 };
    },
    night: (hour) => nightAt(hour),
    storm: (on) => {
      this.shown = { ...this.shown, rain: on ? 1 : 0 };
    },
    fog: () => {}, // TODO: the unexplored map
  };

  readonly player: ScenePlayer = {
    pos: { x: 0, y: 0 },
    grounded: true,
    top: true,
    pace: 1,
    spawn: (x, y) => {
      Object.assign(this.player.pos, { x, y });
      this.center({ x, y });
    },
    goTop: () => {},
    dress: () => {},
    sail: () => {}, // TODO: the walk (keys, water, slopes, buildings) and the boat
    ashore: () => {},
  };

  private center(at: Point): void {
    this.view = { ...this.view, x: at.x, y: at.y, z: this.parts.land.levelAt(at.x, at.y) };
  }

  readonly camera: SceneCamera = {
    box: () => this.parts.box(),
    pick: (mouse) => {
      const box = this.parts.box();
      if (!mouse.inside) return { plant: null, tile: null, point: null, far: false };
      // on the flat plane of the player's level. TODO: the slopes, the plants and their reach
      const point = toLand(this.view, { w: box.width, h: box.height }, mouse.x - box.left, mouse.y - box.top);
      return { plant: null, tile: { x: Math.floor(point.x), y: Math.floor(point.y) }, point, far: false };
    },
    screenOf: (at, up = 0) => {
      const box = this.parts.box(), size = { w: box.width, h: box.height };
      const p = toScreen(this.view, size, at.x, at.y, this.parts.land.levelAt(at.x, at.y));
      // `up` is in tiles: a tile high is a tile wide (64 px at zoom 1)
      return { x: box.left + p.sx, y: box.top + p.sy - up * 64 * this.view.zoom, behind: false };
    },
    lookAt: (at) => this.center(at), // TODO: stay `seconds` or until the player walks
    open: () => {},
  };
}
