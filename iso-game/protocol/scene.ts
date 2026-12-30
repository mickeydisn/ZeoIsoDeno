/**
 * The draw list of game-iso2: what the page asks the worker to draw over the land. Plain data, no game rule.
 *
 * Places are in tiles, fractions allowed: +x goes up-right on the screen, +y up-left. (x, y) is the corner of a
 * footprint nearest to the player (its smallest x and y): a person alone on tile (5, 3) is x 5, y 3, w 1, h 1; halfway
 * to the next tile, x 5.5. `w` and `h` are the footprint AS IT LIES on the map (already turned), never the drawing's.
 *
 * Everything has an `id`, unique over all kinds. The list is sent as changes only (`SceneChange`): `put` adds a thing or
 * replaces the whole thing of the same id, `drop` removes. Nothing is sent for what did not change.
 */

import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";

/** Where the front of a drawing looks. The buildings have the 4 two-letter ones, the living things all 8. */
export type SceneDir = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";

/** The four sides of a tile as bits (`SceneGround.joins`): NE is x + 1, NW is y + 1, SW is x - 1, SE is y - 1. */
export const JOIN = { NE: 1, NW: 2, SW: 4, SE: 8 } as const;

/** A piece lying on one tile, under every sprite. Kept in the picture of the ground, so cheap when it does not change. */
export interface SceneGround {
  kind: "ground";
  id: string;
  x: number;
  y: number;
  /** `cover` paints the whole tile (field, plaza); the others are bands that follow `joins`. */
  look: "road" | "belt" | "rail" | "cover";
  /** The sides where the piece goes on into its neighbour (`JOIN` bits). 0: a piece alone. */
  joins?: number;
  /** Belts: where the pieces go. */
  dir?: SceneDir;
  /** `#rrggbb`; absent: the colour of the look. */
  color?: string;
  /** A sheet label drawn instead of the vector piece (`fill_*`, `part_*`). */
  label?: string;
}

/** A part drawn on top of a sprite, moved by (dx, dy) screen px at zoom 1 (+dy goes down). */
export interface ScenePart {
  label: string;
  dx: number;
  dy: number;
  frame?: number;
  /** Absent: the sprite's. */
  dir?: SceneDir;
  /** Seen at night only (`lit_*`): it comes with the dark. */
  glow?: boolean;
}

/** A straight move the worker plays alone: from where the sprite is now to (x, y), in `ms`. */
export interface SceneMove {
  x: number;
  y: number;
  ms: number;
  /** `lift` at the end of the move, reached in a straight line too. Absent: the sprite's own all along. */
  lift?: number;
}

/** A lamp that shines one way and goes with its sprite (the front of a train). Seen at night. */
export interface SceneBeam {
  /** The way it shines, radians in the world (0: +x, a quarter turn: +y), and how much that turns during the move. */
  yaw: number;
  turn?: number;
  /** Tiles from the middle of the sprite to the lamp, that way; levels from the sprite's foot. */
  ahead: number;
  up: number;
  /** How far it shines, tiles, and how much wider it gets on each side at each tile. */
  r: number;
  spread: number;
  color: string;
}

/** A building, a person, an animal, a wagon, a boat: one picture of a sheet standing on its footprint. */
export interface SceneSprite {
  kind: "sprite";
  id: string;
  /** Sheet label without direction nor frame (`bld_forge`, `man_smith_hammer`). */
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dir: SceneDir;
  /** Shown frame of an animated label. */
  frame?: number;
  /** Frames per second: the worker turns the frames alone (then `frame` is the first one). */
  fps?: number;
  /**
   * Pictures shown one after another in the place of `label`, `fps` a second ("": nothing). They stand on the front edge
   * of their tile: over what is on it, or behind it when that edge is the far one.
   */
  cycle?: string[];
  /** 0..1, 1 when absent. */
  alpha?: number;
  /** `#rrggbb` mixed over the picture (half strength): selected, refused, burnt. */
  tint?: string;
  over?: ScenePart[];
  /** Its parts move, in pictures a second: `base_<id>` and the frames of `part_<id>` in the place of `bld_<id>`. */
  moves?: number;
  /** Levels above the ground (a boat on its lock, a bird). */
  lift?: number;
  /** Drawn as if it stood this many tiles farther (a deck under its train, a boat under the deck). */
  behind?: number;
  /** A deck people pass under (a raised beam): who walks beside it, nearer its far side, is drawn under it. */
  roof?: true;
  /** Drawn as if it stood on a tile of this x + y in the view as it is turned, wherever it is (a car over the rails it covers). */
  depth?: number;
  move?: SceneMove;
  beam?: SceneBeam;
  /** Becomes half transparent when the player's sprite (`SceneView.player`) is hidden behind it. Default: w x h > 1. */
  fades?: boolean;
  /** The plants in front of it become half transparent, so it stays in sight. */
  clear?: boolean;
  /** `#rrggbb` of a thin line round the picture (the player, on any ground). */
  outline?: string;
  /** Its width, px at zoom 1; zoomed out it keeps the same share of its least px. Without it: a thin line. */
  outlineWidth?: number;
}

/** A picture not placed yet: `ok` false tints it red. `cells`: the tiles it takes, painted under it. */
export interface MarkGhost {
  shape: "ghost";
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dir: SceneDir;
  ok: boolean;
  frame?: number;
  /** Px at zoom 1 above the ground (the storeys of a ghost made of items). */
  up?: number;
}
/** Tiles painted over the ground (footprint, zone, squares): [x, y] each. */
export interface MarkTiles {
  shape: "tiles";
  tiles: [number, number][];
  color: string;
  /** 0..1, 0.35 when absent. */
  alpha?: number;
  /** Also a line around the group of tiles. */
  edge?: boolean;
  /** That line is dashed. */
  dashed?: boolean;
}
/** A circle on the ground, `r` tiles around the point (x, y). */
export interface MarkRadius {
  shape: "radius";
  x: number;
  y: number;
  r: number;
  color: string;
}
/** A line through the middle of the tiles; `arrow` ends it with a head. */
export interface MarkRoute {
  shape: "route";
  tiles: [number, number][];
  color: string;
  arrow?: boolean;
  dashed?: boolean;
}
/** Something floating above a footprint, at a constant size on the screen. `up`: px at zoom 1 above its ground. */
interface MarkAbove {
  x: number;
  y: number;
  w: number;
  h: number;
  up: number;
}
/** A wire hanging from the middle of one point to another, `up` px at zoom 1 above their ground. */
export interface MarkWire {
  shape: "wire";
  from: [number, number];
  to: [number, number];
  up: number;
}
/** A round alert sign: one or two characters or a sheet label. */
export interface MarkSign extends MarkAbove {
  shape: "sign";
  /** A sheet label the sign speaks of: not drawn before that picture is there (no sign over an empty ground). */
  with?: string;
  text?: string;
  label?: string;
  color: string;
  /** Goes slowly up and down. */
  bob?: boolean;
}
/** A progress bar, `value` 0..1. */
export interface MarkBar extends MarkAbove {
  shape: "bar";
  value: number;
  color: string;
}
export interface MarkText extends MarkAbove {
  shape: "text";
  text: string;
  color?: string;
}

/** A flag planted on a tile. */
export interface MarkFlag extends MarkAbove {
  shape: "flag";
  color: string;
}

/** A building that grows or loses parts, played once from when it is received; the tiles that do not change are not drawn. */
export interface MarkGrowth {
  shape: "growth";
  /** Its start tile. Each picture stands on the level of its own tile. */
  x: number;
  y: number;
  from: LayoutTile[];
  to: LayoutTile[];
  seed: number;
  calm?: boolean;
  /** Played whole however slow the pictures come; its end is told (`grown`). */
  whole?: true;
  /** How many times faster than planned; absent: 1. */
  pace?: number;
}
/** The ground marked for the tiles to come, with the pieces brought and the scaffolding (libs/engine/generator/building/growEffect, `GrowWait`). */
export interface MarkSite {
  shape: "site";
  x: number;
  y: number;
  coming: { x: number; y: number; solid?: LayoutTile["solid"] }[];
  standing: { x: number; y: number }[];
  seed: number;
  material?: "wood" | "timber" | "stone" | "brick";
  piles: { material: "wood" | "timber" | "stone" | "brick"; share: number }[];
  progress: number;
  calm?: boolean;
}

/** A way over everything, through points (x, y in tiles, z a level of the land), at a constant thickness on the screen. */
export interface MarkLine {
  shape: "line";
  points: [number, number, number][];
  color: string;
  /** Css px. */
  width: number;
  alpha: number;
  /** Light strokes run along it, the way of the points. */
  flow?: boolean;
}
/** A round badge over everything, at a constant size on the screen: `r` in css px. */
export interface MarkDot {
  shape: "dot";
  x: number;
  y: number;
  z: number;
  r: number;
  color: string;
  text?: string;
  alpha?: number;
}

export type MarkShape = MarkLine | MarkDot | MarkGrowth | MarkSite | MarkGhost | MarkTiles | MarkRadius | MarkRoute | MarkWire | MarkSign | MarkBar | MarkText | MarkFlag;

/** What helps the player and is not in the world: drawn over the ground or over everything, never in the way. */
export type SceneMark = { kind: "mark"; id: string } & MarkShape;

export interface SceneLight {
  /** The lit point, in tiles (the middle of a tile is + 0.5). */
  x: number;
  y: number;
  /** Radius in tiles. */
  r: number;
  /** `#rrggbb`; absent: a warm lamp. */
  color?: string;
  /** Px at zoom 1 above the ground. */
  up?: number;
  /** Its level, wherever the ground is (then `up` is not read). */
  z?: number;
  /** It shines one way only: a way of length 1, how much wider on each side at each tile. */
  beam?: { dx: number; dy: number; spread: number };
}

/** The hour and the weather. One only; the last sent stands. */
export interface SceneMood {
  kind: "mood";
  /** 0 full day, 1 full night. */
  night: number;
  /** The hour of the light, 0..24 (clock.ts, `lightHour`): only for the beautiful effects. */
  hour?: number;
  /** `#rrggbb` of the dusk laid over the picture, with its strength 0..1. */
  dusk?: { color: string; strength: number };
  lights: SceneLight[];
  /** 0..1 each. */
  rain?: number;
  snow?: number;
  fog?: number;
  /** 0 spring, 1 summer, 2 autumn, 3 winter. */
  season?: number;
  /** The map not explored yet lies under dark clouds. Absent: all of it is known. */
  explored?: Explored;
}

/** A square of n x n areas of `size` tiles, its first one at (cx, cy); outside it nothing is known. */
export interface Explored {
  size: number;
  cx: number;
  cy: number;
  n: number;
  /** One letter for each area, column after column of x: "1" is known. */
  areas: string;
}

export type SceneThing = SceneGround | SceneSprite | SceneMark;

/**
 * The pieces lying on the belts, all in one array (thousands of them, sent again when their list changes).
 * `at` holds ITEM_STRIDE numbers per piece: x, y (the middle of the piece, in tiles), index in `labels`,
 * vx, vy (tiles per second). The worker moves them alone between two sends.
 */
export interface SceneItems {
  labels: string[];
  at: Float32Array;
}
export const ITEM_STRIDE = 5;

export interface SceneChange {
  put?: SceneThing[];
  drop?: string[];
  mood?: SceneMood;
  items?: SceneItems;
}

/** Edits of the land seen by this game only (cut trees, painted tiles). The land saved on the server stays as it is. */
export interface LandChange {
  /** Tiles whose own plants and stones are no longer drawn, and those drawn again: [x, y] each. */
  hide?: [number, number][];
  show?: [number, number][];
  /** `color`: [r, g, b] or null for the land's own. */
  paint?: { x: number; y: number; color: [number, number, number] | null }[];
  /**
   * The ground of a town under its pictures (page/townGround.ts), over the land but under the player's paint; `color`
   * null: the land again. `ground`: its grain and its edge.
   */
  town?: { x: number; y: number; color: [number, number, number] | null; ground?: "path" | "building" | "garden"; soft?: true }[];
  /** `level`: null for the land's own. */
  level?: { x: number; y: number; level: number | null }[];
  /** Tiles that became water (a canal dug), and those that are the land's own again: [x, y, water]. */
  wet?: [number, number, boolean][];
  /** Ground painted by the player: [x, y, coat], 0: the ground of the land again (cartoonGround.ts, COAT_KINDS). */
  coat?: [number, number, number][];
  /**
   * Sheet pictures standing on tiles (a village's buildings), by owner: the list replaces the one before, empty: gone.
   * `full`: a built wall, never see-through but where it hides the player.
   * `floor`: a ground one walks on (a court, a path): it never covers who goes over it, only what stands on it may.
   */
  things?: { owner: string; things: { key: string; x: number; y: number; up: number; full?: boolean; floor?: boolean }[] }[];
}
