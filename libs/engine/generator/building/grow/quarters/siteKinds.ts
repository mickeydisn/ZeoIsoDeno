/**
 * The shapes of what a growing quarter is told by (quarters/<name>.json, read by quarters.ts): its kinds, its courts, its
 * manners, its kits; and the few constants its layout (research.ts) and its graph (siteGraph.ts) share. Pure.
 */
import type { Face } from "../../types.ts";
import type { Body, Joint } from "../research/standing/bodies.ts";

/** How a tower stands on a house: the level its top begins at, over the ridge, the same drawing for each house (0: it is drawn whole), and which top. `flat`: the house is a podium with its flat roof at this height, and the tower stands there in place of what the house has on it. */
export interface TowerHost {
  at: number;
  top?: number;
  flat?: number;
}
/** One thing a site laid out by research.ts may grow. */
export interface SiteKind {
  age: number;
  /** Tiles along its front, and from its front to its back. */
  w: number;
  d: number;
  /** Levels it stands, about: what is tall goes behind, seen by the camera. */
  tall: number;
  /** slim: a house two tiles wide laid tile by tile (slim.ts), `roof` says who may share it. hall: laid tile by tile, three wide and of any length (bodies.ts); w and d are those of its pictures. side: one side of the walk round the court. thing: one tile, about the ways. */
  how?: "slim" | "hall" | "side" | "thing" | "field";
  /** Of a field: one unit is so many pieces of w by d, the fewest and the most. Its tiles are drawn by their neighbours. */
  patch?: readonly [number, number];
  /** Of a field: the kind it is grown for, whose cells it goes on against as against itself. */
  beside?: string;
  /** Of a slim house: the shape this trade likes to give it, rather than that of the house. */
  habit?: "I" | "L" | "U";
  /** A kind that comes with each unit of this one, in the same order; with a field, against one of its pieces. */
  with?: string;
  /** The row of a hall with the least on it, which fills what is left over of a length. Absent: the first. */
  plain?: 1 | 2;
  /** The kind of hall it goes on with: that a way through (`between`) or a head (`head`) is part of. Of a slim house: its roof group. */
  roof?: string;
  /** Told with `roof`: it stands between two others. */
  between?: true;
  /** A trade that ends a wing of a hall (`how` hall, its `roof`): so many rows from its front to the hall, its `d`. */
  head?: number;
  /** A tower that is the bend or the crossing of a house (`how` hall), for the kinds it is drawn with; `roof` is the first, which a house begun for it is of. */
  tower?: Readonly<Record<string, TowerHost>>;
  /** How many tops it has, by the roof of its house (1). */
  tops?: number;
  /** An end of a wing that rather leaves from the side of a house: together they make a T. */
  side?: true;
  /** The only joint this tower is drawn for. */
  only?: Joint;
  /** It stands on another kind, its tile 0 over that tile of it: a piece of a monument, one of each on one. */
  onto?: { kind: string; at: readonly [number, number] };
  /** What it gives, for the colours of the graph. */
  gives: string;
  /** For the tests and who reads the file, the layout asks for none: the single building of the rules whose work it does, those it is drawn from, the age it is learnt at when its quarter goes on for two, its beds. */
  work?: string;
  from?: string;
  opens?: number;
  beds?: number;
}
/** The buildings laid out alike: their kinds, the court each age starts with, and how they stand. */
export interface Family {
  kinds: Readonly<Record<string, SiteKind>>;
  courts: Readonly<Record<number, string>>;
  /** How its halls are laid (bodies.ts), as their kinds say. */
  bodies: Readonly<Record<string, Body>>;
  manners: {
    /** Share of the places for a tree that have one. */
    trees: number;
    /** The small ones of age 1 stand apart, their door to the court. */
    loose?: true;
    /** The ways wander, and none goes round the back. */
    winding?: true;
    /** From this age on, streets two tiles wide and walks round the houses (streets.ts), instead of the shortest way to each door. */
    network?: number;
    /** Only the ways that lead to a door, wider here and there; none round the court, none out of the gate without a road. */
    trails?: true;
    /** A way is laid to every door however far. */
    everyDoor?: boolean;
    /** A new building is tried on one tile in two, and on the others only where none of those will do: half the work. */
    sparse?: true;
    /** What it costs a building to stand one tile from another, or right in line with one: no rows, gaps that differ. */
    apart?: number;
    /** What it costs a trade to turn the open corner of its machine (the last tile of its block) away from the camera. */
    open?: number;
    /** It stands on both sides of its gate, an avenue kept free to it: for a short reach and many units. */
    around?: true;
  };
  /** The targets of the rules that are no tile name: the kind each one asks for, or its several drawings, the plainest first. */
  alias?: Readonly<Record<string, string | readonly string[]>>;
}
/** The drawings of a target of the rules. */
export const drawingsOf = (family: Family | undefined, target: string): readonly string[] => [family?.alias?.[target] ?? target].flat();

/** The side of a court. */
export const COURT_SIZE = 5;
/** The great court of each age as one more piece: five tiles by five, apart and low. Its tiles are those of the court. */
export const plazas = (courts: Readonly<Record<number, string>>): Record<string, SiteKind> =>
  Object.fromEntries(Object.entries(courts).map(([age, court]) => [court, { age: +age, w: COURT_SIZE, d: COURT_SIZE, tall: 1, gives: "seats" }]));
/** A family from its kinds. */
export const familyWith = (own: Readonly<Record<string, SiteKind>>, courts: Readonly<Record<number, string>>, manners: Family["manners"]): Family => ({
  kinds: { ...own, ...plazas(courts) },
  courts,
  manners,
  bodies: Object.fromEntries(Object.entries(own).filter(([, k]) => k.how === "hall").map(([kind, k]): [string, Body] => [kind, { roof: k.roof ?? kind, plain: k.plain ?? 0, ...(k.between ? { passage: true } : {}), ...(k.head ? { head: k.head } : {}), ...(k.tower ? { tower: Object.keys(k.tower) } : {}), ...(k.side ? { side: true } : {}), ...(k.only ? { joint: k.only } : {}) }])),
});
/** What a new building starts with instead: a small core of its age, the walk round it. */
export const coreOf = (age: number): string => `core${age}`;
/** Its tiles along the front and from front to back, by age. */
export const CORE_SIZES: Readonly<Record<number, { w: number; d: number }>> = { 1: { w: 1, d: 1 }, 2: { w: 1, d: 1 }, 3: { w: 1, d: 1 }, 4: { w: 2, d: 1 }, 5: { w: 2, d: 2 }, 6: { w: 2, d: 2 }, 7: { w: 2, d: 2 } };
/** The shapes a hall module may have among its neighbours: where it goes on at turn 0 (N, E, S, W). */
export const HALL_PARTS: Readonly<Record<string, number[]>> = { Lone: [], End: [2], Line: [0, 2], Turn: [1, 2], Fork: [0, 1, 2] };
/** The side of the door of each shape. */
export const HALL_DOORS: Readonly<Record<string, number>> = { Lone: 0, End: 0, Line: 3, Turn: 0, Fork: 3, Head: 0 };
/** The looks of a thing and of a plant. */
export const LOOKS = ["A", "B", "C"];

/** How a family is written: its kits are `<kit><age>_<kind>`, its files `<id><age>`. */
export interface SiteNames {
  family: Family;
  kit: string;
  id: string;
  /** `does`: the kind its growth aims at by itself. `graph`: the file of its graph, when that is not its own name. */
  ages: Readonly<Record<number, { name: string; text: string; does: string; graph?: string }>>;
  /** The colour of what a kind gives, in the graph. */
  hues: Readonly<Record<string, string>>;
  /** Tiles in one kit, when its sheets would be too high with all an album holds; or that number for the kits of each age. */
  album?: number | Readonly<Record<number, number>>;
  /** Kinds whose own kit has another name than theirs. */
  art?: Readonly<Record<string, string>>;
  /** The tiles of the court that are walked. */
  paved?: readonly number[];
  /** The age whose paving and plants are laid whatever the age of what stands there. */
  ground?: number;
  /** A kind drawn with the pieces of older kits: for each of its tiles the kit, the piece and its turn. */
  old?: Readonly<Record<string, readonly { kit: string; piece: string; turn: number }[]>>;
  /** Pictures laid over a tile (`<Kind><part><i>`), as `[kit, place in it]`; in 3D it draws them itself, told by `also`. */
  over?: Readonly<Record<string, readonly [string, number]>>;
  /**
   * Kinds (the ground and the plants too, "sign": the start) drawn with a kit that is not their own: `at`, the place in it
   * of each of their tiles (absent: the same). `flat`: a kit that has no model cell by cell. `more`: the
   * kit of its tiles from the 25th on, a kit holding 24. `album`: its tiles go on in the sheets `_b`, `_c`... of the kit,
   * that many in each.
   */
  borrow?: Readonly<Record<string, { kit: string; at?: readonly number[]; flat?: true; faces?: readonly Face[]; more?: string; album?: number }>>;
}
