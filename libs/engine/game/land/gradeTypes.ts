/** The limits, the shapes and the texts of the earthworks (grade.ts). A leaf. */

import type { Bank } from "../water/deck.ts";
import type { PathKind, Point } from "../types.ts";

export const RAMP_TILES = 2;

/** A line cuts or fills this many levels at most. */
export const MAX_CUT = 6;

/** A hollow this deep under the line is crossed by a bridge instead of being filled. */
export const BRIDGE_DEPTH = 3;

/** A path takes a step this high where it cannot be graded; higher is a cliff. */
export const PATH_STEP = 2;

/** A high bridge stands this many levels over the water: the boats pass under. */
export const HIGH_DECK = 3;

/** The earth bank up to a viaduct is this high at most. */
export const CLIMB = 8;

/** A high line is lengthened by this many tiles at most on each bank, to climb. */
export const ROOM = 16;

export const HARD = 100;

/** What a path out of step with the one beside costs, per level: over 1, so a step moves for one level of earth a tile. */
export const ALIGN = 1.5;

/** The path beside is followed when it climbs within this many tiles: far enough not to stop halfway, a dip and a step. */
export const ALIGN_ALONG = 32;

/** The sides follow this many tiles out, all along the path beside and this far before and after a step. */
export const ALIGN_OUT = 3;

/** The way UP of a ramp: NE is +x, NW is +y, SW is -x, SE is -y. */
export type Way = "NE" | "NW" | "SW" | "SE";

export interface Ramp extends Point {
  half: "low" | "high";
  up: Way;
}

export interface Change extends Point {
  from: number;
  to: number;
}

export type Refused = "grade_steep" | "grade_curve" | "grade_fixed" | "grade_line" | "grade_gap" | "grade_edge" | "grade_town" | "bridge_room" | "bridge_steep" | "viaduct_room" | "viaduct_steep" | "bridge_bank" | "grade_clean" | "grade_deposit";

/** The words of the player for a refusal (a text of the rules with the same code wins). */
export const GRADE_TEXTS: Record<Refused, string> = {
  bridge_bank: "La rive ne peut pas rejoindre le niveau du pont ici.",
  grade_steep: "Le relief est trop raide ici : faites le tour.",
  grade_clean: "Pas de tracé propre ici : vise un autre point ou fais le tour.",
  grade_deposit: "Pas de chemin sur un gisement.",
  grade_curve: "La pente des rails va tout droit : allongez la ligne avant la montée.",
  grade_fixed: "On ne peut pas creuser ici.",
  grade_line: "L'autre ligne n'est pas à la même hauteur : rejoignez-la ailleurs.",
  grade_gap: "Trop de dénivelé : {gap} niveaux, {allowed} au plus.",
  grade_edge: "Le bord serait trop haut à côté d'un bâtiment ou d'un chemin.",
  grade_town: "Le terrain est trop accidenté pour un village ici.",
  bridge_room: "Il faut plus de place sur la rive pour monter au pont haut.",
  bridge_steep: "Les rives ne vont pas pour un pont haut ici : essaie un peu plus loin.",
  viaduct_room: "Les rails doivent monter au viaduc : tire-les plus loin, tout droit.",
  viaduct_steep: "Les rails ne peuvent pas monter au viaduc par ici : arrive bien en face, sur un sol plus plat.",
};

/** What the rules answer about high bridges (paths.ts, towns.ts). */
export const BRIDGE_TEXTS = {
  bridge_high_needs: "Pour un pont haut, cherche d'abord « {need} ».",
  bridge_high_water: "Un pont haut passe au-dessus de l'eau : trace-le d'une rive à l'autre.",
  bridge_low: "Un pont bas barre la route des bateaux. Remplace-le par un pont haut.",
};

export interface Grade {
  /** The level of each cell of the line (the lower one on a ramp). */
  levels: number[];
  ramps: Ramp[];
  /** The tiles to move: the line and its shoulders. `to > from`: to fill, else to dig. */
  change: Change[];
  /** The cells of the line that need a bridge: water, or a deep hollow. */
  bridges: Point[];
  refused?: Refused;
  /** A high bridge: the level of the deck of each tile of `bridges`. */
  decks?: { x: number; y: number; level: number }[];
  /** A high bridge: the tiles of the line already laid whose level and ramp are given anew. */
  freed?: Point[];
  /** The line comes up to the deck of a viaduct. */
  viaduct?: true;
  /** The banks of low bridges are set with it. */
  banks?: true;
  /** A high bridge refused for want of room: the whole line it needs, the tiles to add to it, those that something occupies. */
  room?: { line: Point[]; missing: Point[]; stuck: Point[] };
}

export interface GradeOptions {
  /** The line crosses the water on a high bridge: it climbs on its banks, and a line already there is raised. */
  high?: boolean;
  /** Road works (roads/works.ts): the middle of the road, to grade it row by row with a short verge (roads/profile.ts). */
  road?: Point[];
  /** The player's road: clean climbs only, or refused (roads/profile.ts). */
  clean?: boolean;
}

/** What the grading asks of the land. */
export interface GradeLand {
  /** The level of the tile now, whole. */
  level(x: number, y: number): number;
  water(x: number, y: number): boolean;
  /** The levels the tile can show, when a building beside holds it (growing.ts `growRange`). */
  range?(x: number, y: number): [number, number] | undefined;
  /** A building stands there (or the ground cannot be moved). */
  built(x: number, y: number): boolean;
  /** Ground that never moves but that a line may run over, at its level: a town's houses and streets. */
  kept?(x: number, y: number): boolean;
  /** The line already laid there, or null. */
  line(x: number, y: number): { rail: boolean; ramp?: { half: "low" | "high"; up: Way } } | null;
  /** The level of the bridge deck laid there, high or low (deck.ts). */
  deck?(x: number, y: number): number | undefined;
  /** The banks of the low bridges that the line lays or touches. */
  banks?(line: Point[]): Bank[];
  /** An end of a low bridge that stands: no earthwork moves it. */
  bank?(x: number, y: number): boolean;
  /** A low bridge that no way comes to yet: its level asks nothing of the line that does. */
  afloat?(x: number, y: number): boolean;
  /** What a finished viaduct is there (viaduct.ts). */
  viaduct?(x: number, y: number): "deck" | "channel" | "plot" | undefined;
}

export const isRail = (kind: PathKind): boolean => kind === "rail";
