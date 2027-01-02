/**
 * What the page asks the worker to draw over the land, sent as changes: `put` replaces the whole thing of an id.
 * Places in tiles (fractions allowed): +x up-right, +y up-left; (x, y) is the footprint corner nearest the player.
 * `w` and `h` are the footprint as it lies (already turned). Ids are unique over all kinds.
 */

import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";

export type SceneDir = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";

/** The four sides of a tile as bits (`SceneGround.joins`): NE is x + 1, NW is y + 1, SW is x - 1, SE is y - 1. */
export const JOIN = { NE: 1, NW: 2, SW: 4, SE: 8 } as const;

/** A piece lying on one tile, under every sprite. Kept in the picture of the ground, so cheap when it does not change. */
export interface SceneGround {
  kind: "ground";
  id: string;
  x: number;
  y: number;
  look: "road" | "belt" | "rail" | "cover";
  /** The sides where the piece goes on into its neighbour (`JOIN` bits). 0: a piece alone. */
  joins?: number;
  dir?: SceneDir;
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
  dir?: SceneDir;
  /** Seen at night only (`lit_*`): it comes with the dark. */
  glow?: boolean;
  /** `#rrggbb` mixed over it (half strength). */
  tint?: string;
}

/** A straight move the worker plays alone: from where the sprite is now to (x, y), in `ms`. */
export interface SceneMove extends SceneLeg {
  /** The bends after it, one right after the other: a whole way is played without waiting for the page. */
  then?: SceneLeg[];
  /** When it began, ms since 1970 (`performance.timeOrigin + performance.now()`). Absent: when it is received. */
  at?: number;
}
export interface SceneLeg {
  x: number;
  y: number;
  ms: number;
  /** `lift` at the end of the move, reached in a straight line too. Absent: the sprite's own all along. */
  lift?: number;
  /** Where the sprite looks meanwhile (of `then`). Absent: as before. */
  dir?: SceneDir;
}

/** A lamp that goes with its sprite, seen at night: it shines one way (the front of a train) or all round (a lantern). */
export interface SceneBeam {
  /** The way it shines, radians in the world (0: +x, a quarter turn: +y), and how much that turns during the move. */
  yaw: number;
  turn?: number;
  /** Tiles from the middle of the sprite to the lamp, that way; levels from the sprite's foot. */
  ahead: number;
  up: number;
  /** How far it shines, tiles, and how much wider it gets on each side at each tile. */
  r: number;
  /** Absent: it shines all round (a lantern in hand). */
  spread?: number;
  color: string;
}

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
  frame?: number;
  /** Frames per second: the worker turns the frames alone (then `frame` is the first one). */
  fps?: number;
  /** Pictures shown in turn for `label`, `fps` a second, on the front edge of their tile (behind it when that edge is far). */
  cycle?: string[];
  alpha?: number;
  /** `#rrggbb` mixed over the picture (half strength): selected, refused, burnt. */
  tint?: string;
  over?: ScenePart[];
  /** Its parts move, in pictures a second: `base_<id>` and the frames of `part_<id>` in the place of `bld_<id>`. */
  moves?: number;
  lift?: number;
  /** Drawn as if it stood this many tiles farther (a deck under its train, a boat under the deck). */
  behind?: number;
  /** A deck people pass under (a raised beam): who walks beside it, nearer its far side, is drawn under it. */
  roof?: true;
  /** Drawn as if it stood on a tile of this x + y in the view as it is turned, wherever it is (a car over the rails it covers). */
  depth?: number;
  move?: SceneMove;
  beam?: SceneBeam;
  /** `#rrggbb` of a small point of light on the ground under its feet (the trade of a citizen). */
  dot?: string;
  clear?: boolean;
  /** `#rrggbb` of a thin line round the picture (the player, on any ground). */
  outline?: string;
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
  edge?: boolean;
  dashed?: boolean;
  /** Only a strong line round them, nothing over the tiles. */
  rim?: boolean;
  /** A light veil that must show the same on every ground: stronger in pixel art, whose palette would swallow it here and there. */
  veil?: boolean;
  /** 0..1, all of it: for what comes and goes softly. */
  fade?: number;
}
/** A circle on the ground, `r` tiles around the point (x, y). */
export interface MarkRadius {
  shape: "radius";
  x: number;
  y: number;
  r: number;
  color: string;
}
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
export interface MarkWire {
  shape: "wire";
  from: [number, number];
  to: [number, number];
  up: number;
  /** Px above the ground at `to`, when not as at `from`. */
  upTo?: number;
  /** Px the middle of the cable hangs under its chord, twice over (default 12). */
  sag?: number;
  /** Sorted this many tiles nearer than its ground. */
  over?: number;
  color?: string;
  /** A spark running on the cable: a short bright stroke. */
  spark?: boolean;
}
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

export interface MarkFlag extends MarkAbove {
  shape: "flag";
  color: string;
}

/** A building that grows or loses parts, played once from when it is received; the tiles that do not change are not drawn. */
export interface MarkGrowth {
  shape: "growth";
  x: number;
  y: number;
  from: LayoutTile[];
  to: LayoutTile[];
  seed: number;
  calm?: boolean;
  /** Played whole however slow the pictures come; its end is told (`grown`). */
  whole?: true;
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
  width: number;
  alpha: number;
  /** Light strokes run along it, the way of the points. */
  flow?: boolean;
  /** Without its dark edge, and thinner when seen from far. */
  bare?: true;
}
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
  r: number;
  color?: string;
  up?: number;
  /** Its level, wherever the ground is (then `up` is not read). */
  z?: number;
  /** It stands at an open fire or a hearth: this number of it, the same for all its lights. It breathes and throws sparks. */
  fire?: number;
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

/** All belt pieces, ITEM_STRIDE numbers each: x, y, label index, vx, vy (tiles/s); the worker moves them. */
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
  /** The ground of a town, over the land but under the player's paint; `color` null: the land again. */
  town?: { x: number; y: number; color: [number, number, number] | null; ground?: "path" | "building" | "garden"; soft?: true }[];
  level?: { x: number; y: number; level: number | null }[];
  /** Ground painted by the player: [x, y, coat], 0: the ground of the land again (cartoonGround.ts, COAT_KINDS). */
  coat?: [number, number, number][];
  /** By owner, replaces the list before. `full`: a wall, see-through only over the player. `floor`: walked on. */
  things?: { owner: string; things: { key: string; x: number; y: number; up: number; full?: boolean; floor?: boolean }[] }[];
}
