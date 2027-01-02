/**
 * The world as the play controller sees it: what it asks of the drawing. Plain numbers and tiles.
 * TILE (x, y) covers [x, x+1] x [y, y+1]; POINT: tiles with a fraction; SCREEN: px of `camera.box()`.
 * A PLACE of the rules (player, citizen) is `shift` before the ground: point = place + shift.
 */
import type { Wall } from "@iso-engine/game/land/plot.ts";
import type { Outing } from "@iso-engine/game/towns/outings.ts";
import type { QuarterId } from "@iso-engine/game/quarters/quarters.ts";
import type { Trade } from "@iso-engine/game/people/trades.ts";
import type { BuildDef, GameEvent, GameState, PathKind, Point, Rules, Placed } from "@iso-engine/game/types.ts";
import type { StageMode } from "../../menus/stage.ts";

export interface PlantSeen {
  /** Its tile: the one the rules harvest. */
  x: number;
  y: number;
  /** Its picture sheet and its label: the harvest rules are written with them ("VoxTree", "vox_ore_iron"). */
  sheet: string;
  label: string;
  height: number;
  /** Drawn like the trees, on the corner of its tile (a bush too); the others stand in the middle. */
  tree: boolean;
}

export interface Aim {
  plant: PlantSeen | null;
  tile: Point | null;
  point: Point | null;
  far: boolean;
}

/** A place on the screen. */
export interface ScreenPoint {
  x: number;
  y: number;
  /** Behind the camera (on foot, in 3D): x and y are then the wrong way round. Never in 2D. */
  behind: boolean;
}

/** The path about to be laid or erased, as tiles. */
export interface RouteShown {
  good: Point[];
  bad: Point[];
  wet: Point[];
  kind?: PathKind;
  erase: boolean;
  links: Point[][];
  on: (x: number, y: number) => boolean;
  /** A page that grades its land: the tiles to dig, to fill, and those a bridge spans (water or a deep hollow). */
  earth?: { dig: Point[]; fill: Point[]; bridges: Point[] };
  /** The high decks it raises (grade.ts). */
  decks?: { x: number; y: number; level: number }[];
  /** A page that grades its land, over a bridge: the levels the moved tiles will have (they set the height of its deck). */
  levels?: { x: number; y: number; level: number }[];
}

/** A page that grades its land: what the plot of the building in hand would dig and fill (as `RouteShown.earth`), and its walls. */
export interface GhostEarth {
  dig: Point[];
  fill: Point[];
  bridges: Point[];
  walls: Wall[];
}

export interface ZoneShown {
  area: Point[];
  marks: Point[];
  links: Point[][];
}

/** The land: what the map says. Asked many times a frame, answered at once (never a promise). */
export interface SceneLand {
  /** The plant of a tile. Null: none, not loaded, or taken by the game (unless `withTaken`). */
  plantAt(x: number, y: number, withTaken?: boolean): PlantSeen | null;
  /** The plants within `radius` of a point, taken by the game or not, row by row; absent: asked tile by tile. */
  plantsNear?(x: number, y: number, radius: number): { x: number; y: number; sheet: string; label: string; n?: number }[];
  /** The point where a plant stands (a beast walks: where it is now). */
  placeOf(plant: PlantSeen): Point;
  oreAt(x: number, y: number): number | undefined;
  dryAt(x: number, y: number): boolean | null;
  /** Is this tile water, even far beyond what is drawn (the boats cross the map)? */
  wetTile(x: number, y: number): boolean;
  /** Are these tiles all dry? Null: one is not loaded. */
  dryTiles(cells: Point[]): boolean | null;
  /** Why the ground refuses a building on these tiles: a text code of the rules ("water_here", "too_steep", "plant_in_way"), or null. */
  blocked(cells: Point[]): string | null;
  colorAt(x: number, y: number): readonly [number, number, number] | null;
  levelAt?(x: number, y: number): number;
}

/** The drawing: shows the state and the marks of the hand. It never changes the state. */
export interface SceneDrawing {
  /** Every frame, even with no game: what moves by itself (a plant that sways). */
  frame(dt: number): void;
  /** The state may have changed: buildings and paths. Called often, so only what changed is drawn again. */
  sync(s: GameState, rules: Rules): void;
  /** Every frame of a game played: people, belts, trains, boats, towns, weather and lights, all read in the state. `me`: the player's place. */
  update(dt: number, s: GameState, rules: Rules, me: Point): void;
  /** What just happened in the rules, for what the state does not show (the rocket leaves). */
  /** `who`: the mayor did it, not the player. */
  events(events: GameEvent[], s: GameState, rules: Rules, who?: "mayor"): void;
  clear(): void;
  forgetPlants(): void;

  shake(x: number, y: number): void;
  /** A plant goes; `now`: at once, without falling. */
  hide(x: number, y: number, now?: boolean): void;
  grow(x: number, y: number): void;
  /** The tiles ("x,y") that hide their plants besides the buildings and the paths of the state (the houses of the other towns). */
  covered(s: GameState): Iterable<string>;
  /** The tiles ("x,y") drawn as a paved street: the slabs of ore beside them are hidden too. */
  streets(s: GameState): Iterable<string>;

  /** The marks of what is aimed at; `tool`: a tool is in hand, no mark on the bare ground. */
  aim(aim: Aim, tool: boolean): void;
  /** The building in hand on its tiles, turned `r` quarters; `ok`: the rules accept it (green), else red. `model` null: nothing. */
  ghost(model: string | null, cells?: Point[], r?: number, ok?: boolean, earth?: GhostEarth): void;
  /** The quarter of the town a home in hand would be in; null: no sign. */
  quarter(q: QuarterId | null, at?: Point): void;
  /** The scene draws the zones of the parts of growing buildings itself (growZones.ts). */
  readonly kindZones?: boolean;
  /** Pointing a building outlines it alone; the linked ones are only counted (white on all of them is heavy to draw). */
  readonly lightLinks?: boolean;
  /** What a building reaches; null: nothing. */
  zone(zone: ZoneShown | null): void;
  /** Tiles tinted with a colour (0xrrggbb). The next call replaces them. */
  squares(cells: Point[], color: number): void;
  route(route: RouteShown | null): void;

  /** The thing of the outing of the moment (null: none), every frame. `held`: seconds worked on the spot; `done`: the work of the step is over. */
  outing(o: Outing | null, me: Point, dt: number): { done: boolean; held: number };
  /** The village gathers round a place with its lanterns (a new rank). */
  feast(at: Point, villagers: { trade: Trade; id: number }[]): void;
  /** The film of the rocket, in seconds: before it leaves, then until it is gone (the sound follows). */
  readonly launch: { countdown: number; climb: number };
}

/** The hours and the sky. The weather and the lamps are read in the state by `draw.update`. */
export interface SceneMood {
  clock(hour: number, season: number): void;
  /** How dark it is at that hour: 0 full day, 1 deep night. */
  night(hour: number, season: number): number;
  storm(on: boolean): void;
  /** What the player has seen of the map. Called every frame: nothing to do while `key` is the same. */
  fog(key: string, seen: (x: number, y: number) => boolean): void;
}

/** The player's body in the world. The scene makes it walk (keys, slopes, solids); the controller reads where it is. */
export interface ScenePlayer {
  readonly pos: Point;
  /** Its feet touch the ground (always true in 2D). */
  readonly grounded: boolean;
  /** Seen from above, with the mouse free: always true in 2D; false on foot in 3D, where the look aims. */
  readonly top: boolean;
  /** Its speed from the age and the ground it walks on, 1 on grass at age 1. */
  pace: number;
  spawn(x: number, y: number): void;
  goTop(): void;
  /** The body and the colours chosen in "Nouvelle partie". */
  dress(species: string, suit: string, accent: string): void;
}

/** The view: from the screen to the ground and back. */
export interface LandPlace {
  x: number;
  y: number;
  zoom: number;
}
/** Where the land is for the camera, and in the picture on the screen, which comes a little later. */
export interface Pinned {
  camera(): LandPlace;
  picture(): LandPlace;
  onPicture: () => void;
}
export interface SceneCamera {
  box(): { left: number; top: number; width: number; height: number };
  /** What the pointer aims at. `mouse`: in the window; `me`: the player's place; `reach`: how far it can harvest; `walls`: a building takes the mouse over its whole picture, not only its tiles (a trail is dragged to it). */
  pick(mouse: { x: number; y: number; inside: boolean }, me: Point, reach: number, walls: boolean): Aim;
  /** A point of the ground on the screen, `up` tiles above it. */
  screenOf(at: Point, up?: number): ScreenPoint;
  /** The middle of a building's picture, and a side for an icon in it; a page without it puts the icon over the building. */
  bodyOf?(p: Placed): (ScreenPoint & { size: number }) | null;
  /** Looks at a point, and stays there `seconds` or until the player walks. */
  lookAt(at: Point, seconds?: number): void;
  /** For a flat view: what the page lays over the world goes with its picture. */
  readonly pinned?: Pinned;
  /** Opens the leaves that hide the player, the building in hand and the wreck (null: none). */
  open(hand: Point | null, wreck: Point | null): void;
}

export interface SceneModels {
  /** The drawing of a building of the rules (number `n` when known, so that neighbours differ), or null: it cannot be placed. */
  modelOf(def: BuildDef, n?: number, age?: number): string | null;
  size(model: string): { w: number; h: number };
}

export interface GameScene {
  /** "player": the game is played; "satellite": seen from high up; "free": the title screen. The page tells the changes with `PlayController.onMode`. */
  readonly mode: StageMode;
  /** Added to a place of the rules, it gives the point of the ground where it is drawn (0.25 in 3D). */
  readonly shift: number;
  onFrame: (dt: number) => void;
  /** Does a work of `onFrame` once the picture of this frame is sent, so it is never late; absent: the controller does it at once. */
  later?(work: () => void): void;
  /** Given by the controller at the start: the state now, or null (what the player bumps into). */
  watch(state: () => GameState | null): void;
  readonly land: SceneLand;
  readonly draw: SceneDrawing;
  readonly mood: SceneMood;
  readonly player: ScenePlayer;
  /** The mayor, while the camera stays with him: the game is heard from there, and what he does like the player's own doing. */
  readonly followed?: Point | null;
  readonly camera: SceneCamera;
  readonly models: SceneModels;
}
