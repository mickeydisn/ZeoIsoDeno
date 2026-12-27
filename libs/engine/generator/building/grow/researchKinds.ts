/**
 * What a research building may grow, age by age (research.ts lays it out, researchGraph.ts writes its graph). As in the
 * storages, the kinds have an age, not the building: the one of age N knows the kinds of every age before. The kinds are
 * the models of voxelBuilding/kits/research<age>.ts, of the same size. Pure.
 */
import type { Body } from "./bodies.ts";

export type ResearchAge = 1 | 2 | 3 | 4;

/** One thing a site laid out by research.ts may grow. */
export interface SiteKind {
  age: number;
  /** Tiles along its front, and from its front to its back. */
  w: number;
  d: number;
  /** Levels it stands, about: what is tall goes behind, seen by the camera. */
  tall: number;
  /** hall: laid tile by tile, three wide and of any length (bodies.ts); w and d are those of its pictures. lean: may stand against a hall. side: one side of the walk round the court. thing: one tile, about the ways. */
  how?: "hall" | "lean" | "side" | "thing" | "field";
  /** Of a field: one unit is so many pieces of w by d, the fewest and the most. Its tiles are drawn by their neighbours. */
  patch?: readonly [number, number];
  /** Of a field: the kind it is grown for, whose cells it goes on against as against itself. */
  beside?: string;
  /** A kind that comes with each unit of this one, in the same order; with a field, against one of its pieces. */
  with?: string;
  /** The row of a hall with the least on it, which fills what is left over of a length. Absent: the first. */
  plain?: 1 | 2;
  /** The kind of hall it goes on with: that a way through (`between`) or a head (`head`) is part of. */
  roof?: string;
  /** Told with `roof`: it stands between two others. */
  between?: true;
  /** Where along its back its own passage goes into a hall, tiles from its middle: the only way it leans (`manners.lean`). */
  joint?: number;
  /** A trade that ends a wing of a hall (`how` hall, its `roof`): so many rows from its front to the hall, its `d`. */
  head?: number;
  /** A tower in the inner corner of a house: walls on its W and N sides at turn 0, its door on S. */
  nook?: true;
  /** What it gives, for the colours of the graph. */
  gives: string;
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
    /** How much a kind with a `joint` likes its back against a hall. */
    lean?: number;
    /** From this age on, streets two tiles wide and walks round the houses (streets.ts), instead of the shortest way to each door. */
    network?: number;
    /** Only the ways that lead to a door, wider here and there; none round the court, none out of the gate without a road. */
    trails?: true;
    /** A way is laid to every door however far. */
    everyDoor?: boolean;
    /** What it costs a building to stand one tile from another, or right in line with one: no rows, gaps that differ. */
    apart?: number;
    /** What it costs a trade to turn the open corner of its machine (the last tile of its block) away from the camera. */
    open?: number;
    /** It stands on both sides of its gate, an avenue kept free to it: for a short reach and many units. */
    around?: true;
    /** The buildings and the fields may stand side by side, and in an L. */
    sticks?: true;
  };
  /** The targets of the rules that are no tile name: the kind each one asks for. */
  alias?: Readonly<Record<string, string>>;
}

export interface ResearchKind extends SiteKind {
  age: ResearchAge;
  gives: "place" | "archive" | "garden" | "study" | "link" | "thing";
}

export const RESEARCH_KINDS: Readonly<Record<string, ResearchKind>> = {
  elder: { age: 1, w: 3, d: 3, tall: 2, gives: "place" },
  stars: { age: 1, w: 3, d: 3, tall: 1, gives: "study" },
  rack: { age: 1, w: 2, d: 2, tall: 1, gives: "garden" },
  niche: { age: 1, w: 2, d: 2, tall: 1, gives: "archive" },
  hides: { age: 1, w: 2, d: 2, tall: 1, gives: "study" },
  thing1: { age: 1, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  long: { age: 2, w: 3, d: 3, tall: 2, how: "hall", gives: "place" },
  tower: { age: 2, w: 2, d: 2, tall: 4, how: "lean", gives: "study" },
  tablets: { age: 2, w: 2, d: 2, tall: 1, gives: "archive" },
  inks: { age: 2, w: 2, d: 2, tall: 1, gives: "place" },
  hives: { age: 2, w: 2, d: 2, tall: 1, gives: "garden" },
  gallery2: { age: 2, w: 1, d: 1, tall: 1, how: "side", gives: "link" },
  thing2: { age: 2, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  script: { age: 3, w: 3, d: 3, tall: 3, how: "hall", plain: 2, gives: "place" },
  library: { age: 3, w: 3, d: 4, tall: 4, how: "hall", roof: "script", head: 4, gives: "archive" },
  alchemy: { age: 3, w: 3, d: 3, tall: 4, how: "lean", gives: "place" },
  loft: { age: 3, w: 2, d: 2, tall: 3, how: "lean", gives: "archive" },
  desks: { age: 3, w: 2, d: 2, tall: 1, gives: "study" },
  herbs: { age: 3, w: 2, d: 2, tall: 1, gives: "garden" },
  gallery3: { age: 3, w: 1, d: 1, tall: 1, how: "side", gives: "link" },
  thing3: { age: 3, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  wing: { age: 4, w: 3, d: 3, tall: 2, how: "hall", plain: 2, gives: "place" },
  dome: { age: 4, w: 5, d: 5, tall: 5, gives: "archive" },
  scope: { age: 4, w: 3, d: 3, tall: 4, gives: "study" },
  theatre: { age: 4, w: 4, d: 4, tall: 1, gives: "study" },
  glass: { age: 4, w: 3, d: 4, tall: 2, gives: "garden" },
  gallery4: { age: 4, w: 1, d: 1, tall: 1, how: "side", gives: "link" },
  thing4: { age: 4, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
};

/** The side of a court. */
export const COURT_SIZE = 5;
/** The court of a research building of before, five tiles by five. */
export const COURT: Readonly<Record<ResearchAge, string>> = { 1: "circle", 2: "garden", 3: "garth", 4: "court" };
/** The great court of each age as one more piece: five tiles by five, apart and low. Its tiles are those of the court. */
export const plazas = (courts: Readonly<Record<number, string>>): Record<string, SiteKind> =>
  Object.fromEntries(Object.entries(courts).map(([age, court]) => [court, { age: +age, w: COURT_SIZE, d: COURT_SIZE, tall: 1, gives: "seats" }]));
/** A family from its kinds. */
export const familyWith = (own: Readonly<Record<string, SiteKind>>, courts: Readonly<Record<number, string>>, manners: Family["manners"]): Family => ({
  kinds: { ...own, ...plazas(courts) },
  courts,
  manners,
  bodies: Object.fromEntries(Object.entries(own).filter(([, k]) => k.how === "hall").map(([kind, k]): [string, Body] => [kind, { roof: k.roof ?? kind, plain: k.plain ?? 0, ...(k.between ? { passage: true } : {}), ...(k.head ? { head: k.head } : {}) }])),
});
export const RESEARCH: Family = familyWith(RESEARCH_KINDS, COURT, { trees: 0.4, network: 4 });
/** What a new building starts with instead: a small core of its age, the walk round it. */
export const coreOf = (age: number): string => `core${age}`;
/** Its tiles along the front and from front to back, by age. */
export const CORE_SIZES: Readonly<Record<number, { w: number; d: number }>> = { 1: { w: 1, d: 1 }, 2: { w: 1, d: 1 }, 3: { w: 1, d: 1 }, 4: { w: 2, d: 1 }, 5: { w: 2, d: 2 }, 6: { w: 2, d: 2 } };
/** The shapes a hall module may have among its neighbours: where it goes on at turn 0 (N, E, S, W). */
export const HALL_PARTS: Readonly<Record<string, number[]>> = { Lone: [], End: [2], Line: [0, 2], Turn: [1, 2], Fork: [0, 1, 2] };
/** The side of the door of each shape. */
export const HALL_DOORS: Readonly<Record<string, number>> = { Lone: 0, End: 0, Line: 3, Turn: 0, Fork: 3, Head: 0 };
/** The looks of a thing and of a plant. */
export const LOOKS = ["A", "B", "C"];

export const researchUpTo = (age: number): string[] => Object.keys(RESEARCH_KINDS).filter((k) => RESEARCH_KINDS[k].age <= age);
