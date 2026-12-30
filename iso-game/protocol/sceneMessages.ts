/** Messages between the game-iso2 page and `runtime/sceneWorker.ts`. The creation mode shares none of them. */
import type { IsoView } from "@iso-engine/iso/view.ts";
import type { CellOutline } from "@iso-engine/iso/pick.ts";
import type { CityConf } from "@iso-engine/generator/city/conf.ts";
import type { PlantFiles } from "@iso-engine/generator/map/plants/plants.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import type { LandChange, SceneChange, SceneDir } from "./scene.ts";

/** The land of a game (`GameLand`), made by the worker from the same words as the page: nothing saved is read. */
export interface GameLandWanted {
  conf: MapConf;
  files: PlantFiles;
  town: CityConf | null;
}

/** The beautiful effects (render/scene/effects/). Never sent by a page that has none. */
export interface SceneEffects {
  on: boolean;
  strength: EffectsStrength;
  sunShadows?: boolean;
  cloudShadows?: boolean;
  liveGrass?: boolean;
  treeWind?: boolean;
  morningMist?: boolean;
  flowers?: boolean;
  stepsStir?: boolean;
  fireflies?: boolean;
  hotAir?: boolean;
  wetGround?: boolean;
}
export type EffectsStrength = "light" | "normal" | "strong";

export interface SceneToWorker {
  start: {
    canvas: OffscreenCanvas;
    map?: string;
    cartoon?: boolean;
    /** Sheet groups (Asset Manager) the game may draw; absent: all. A sheet is loaded when it is first drawn. */
    groups?: string[];
    /** Lighter pictures. Absent: the sheets' own size, drawn smooth, their own colours. */
    pictures?: {
      /** Size the cells are kept at (1, 0.5, 1/4 or 1/6; 1/4 and under are pixel art); under 1 they are drawn pixel by pixel. */
      scale: number;
      /** Each picture is brought to the pixel-art palette. */
      palette?: boolean;
    };
    /** The land of a game, instead of a saved world or a map config. */
    game?: GameLandWanted;
  };
  /** Another land in place of the one drawn (only after a `start` with `game`): the changes of the old one go. */
  newLand: { game: GameLandWanted };
  /** The window: size in css px; `ratio`: px of the canvas for one of the page; `finer`: of them, for one drawn (absent: 1). */
  size: { w: number; h: number; ratio: number; finer?: number };
  view: IsoView & {
    player?: string;
    /** When (ms since 1970) the camera and the player were there. */
    at?: number;
    /** Where the player's sprite was then. */
    who?: { x: number; y: number };
    /** The player asked for less motion: a turn of the view is shown at once. */
    calm?: boolean;
  };
  scene: SceneChange;
  land: LandChange;
  /** Load these labels' sheets before they are needed (the next age). */
  preload: { labels: string[] } | { names: string[]; n: number };
  /** Lets go of what `preload` brought by names and is not on the screen. */
  release: Record<never, never>;
  effects: SceneEffects;
  run: { on: boolean };
  /** Pictures a second at most (0: as many as the screen shows). `rest`: a pause, what moves by itself stands still. */
  pace: { fps: number; rest: boolean };
  stats: { on: boolean };
}

/** Time spent on the last second's pictures, milliseconds per picture. */
export interface SceneStats {
  fps: number;
  worst: number;
  ground: number;
  sprites: number;
  items: number;
  marks: number;
  night: number;
  spent: number;
  drawn: number;
  baked: number;
  /** Sheets open, and the megabytes of the sheets, of what was cut from them and of the ground pictures. */
  sheets: number;
  sheetMB: number;
  groundMB: number;
  screenMB: number;
  effects: number;
  /** Pictures that followed each other in the second, their mean and longest wait (ms): a resting scene has none. */
  followed?: number;
  wait?: number;
  late?: number;
  /** The slowest picture of the second and what it was made of (`end`: its last pass), and the longest message heard, ms. */
  slow?: { all: number; ground: number; sprites: number; items: number; marks: number; night: number; end: number };
  heard?: number;
}

/** Where a picture of the land stands in the window: its origin (px), its zoom, its turn. */
export interface PictureAt {
  x: number;
  y: number;
  zoom: number;
  turn: number;
}

export interface SceneToPage {
  /** The land can be drawn. `world`: the saved world played. */
  ready: { world: string };
  /** The land of a game (`start.game`, `newLand`) is whole on the screen, but for its plants still loading. */
  landed: Record<never, never>;
  /** How many pictures are still on their way, told when it changes: a village is empty until they are there. */
  sheets: { left: number };
  /** How far the `preload` of names numbered `n` is. */
  preloaded: { n: number; done: number; total: number };
  failed: { message: string };
  /** A growth that is played whole (`MarkGrowth.whole`) is over. */
  grown: { id: string };
  turned: { turn: number };
  /** Where the picture just drawn has the land's origin (0, 0, level 0), in window px: said when the view moved. */
  drawn: PictureAt;
  stats: SceneStats;
  /** The outline of a picture, sent once when its sheet is loaded: the page picks buildings with it (sceneClient.ts). */
  outline: { label: string; dir: SceneDir; outline: CellOutline };
  /** `refused`: the card cannot do them. `detail` 2: all of them, less when lightened to stay fluid. */
  effects: { on: boolean; detail: 0 | 1 | 2; refused?: boolean };
  missing: { label: string };
}

export type MsgOf<M, K extends keyof M = keyof M> = { [N in K]: { action: N } & M[N] }[K];

export const sceneSender = (worker: Worker) =>
<K extends keyof SceneToWorker>(action: K, payload: SceneToWorker[K], transfer: Transferable[] = []): void =>
  worker.postMessage({ ...payload, action }, transfer);

export type SceneListeners = { [K in keyof SceneToPage]: (payload: SceneToPage[K]) => void };

export function listenToScene(worker: Worker, on: SceneListeners): void {
  worker.addEventListener("message", (e: MessageEvent<MsgOf<SceneToPage>>) => {
    (on[e.data.action] as ((p: unknown) => void) | undefined)?.(e.data);
  });
}
