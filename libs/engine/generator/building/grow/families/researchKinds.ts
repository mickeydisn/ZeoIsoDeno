/**
 * What a research building may grow, age by age (research.ts lays it out, researchGraph.ts writes its graph). As in the
 * storages, the kinds have an age, not the building: the one of age N knows the kinds of every age before. The kinds are
 * the models of voxelBuilding/kits/research<age>.ts, of the same size. Pure.
 */
import type { Body, Joint } from "../research/bodies.ts";

export type ResearchAge = 1 | 2 | 3 | 4;

/** One thing a site laid out by research.ts may grow. */
/** How a tower stands on a house: the level its top begins at, over the ridge, the same drawing for each house (0: it is drawn whole), and which top. `flat`: the house is a podium with its flat roof at this height, and the tower stands there in place of what the house has on it. */
export interface TowerHost {
  at: number;
  top?: number;
  flat?: number;
}
export interface SiteKind {
  age: number;
  /** Tiles along its front, and from its front to its back. */
  w: number;
  d: number;
  /** Levels it stands, about: what is tall goes behind, seen by the camera. */
  tall: number;
  /** slim: a house two tiles wide laid tile by tile (slim.ts), `roof` says who may share it. hall: laid tile by tile, three wide and of any length (bodies.ts); w and d are those of its pictures. lean: may stand against a hall (no kind does now: research.ts lays none). side: one side of the walk round the court. thing: one tile, about the ways. */
  how?: "slim" | "hall" | "lean" | "side" | "thing" | "field";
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
  /** Where along its back its own passage goes into a hall, tiles from its middle: the only way it leans (`manners.lean`). */
  joint?: number;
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
  };
  /** The targets of the rules that are no tile name: the kind each one asks for, or its several drawings, the plainest first. */
  alias?: Readonly<Record<string, string | readonly string[]>>;
}
/** The drawings of a target of the rules. */
export const drawingsOf = (family: Family | undefined, target: string): readonly string[] => [family?.alias?.[target] ?? target].flat();

export interface ResearchKind extends SiteKind {
  age: ResearchAge;
  gives: "place" | "archive" | "garden" | "study" | "link" | "thing";
}

/** The halls the towers of age 3 are drawn with. */
const HALLS = { script: { at: 3 }, long: { at: 3 }, wing: { at: 3 }, study5: { at: 4 } } satisfies Readonly<Record<string, TowerHost>>;
export const RESEARCH_KINDS: Readonly<Record<string, ResearchKind>> = {
  elder: { age: 1, w: 3, d: 3, tall: 2, gives: "place" },
  stars: { age: 1, w: 3, d: 3, tall: 1, gives: "study" },
  rack: { age: 1, w: 2, d: 2, tall: 1, gives: "garden" },
  niche: { age: 1, w: 2, d: 2, tall: 1, gives: "archive" },
  hides: { age: 1, w: 2, d: 2, tall: 1, gives: "study" },
  totem: { age: 1, w: 5, d: 5, tall: 3, gives: "study" },
  thing1: { age: 1, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  // a monument: one in a quarter, a free tile all round (voxelBuilding/kits/placed.ts)
  hall: { age: 2, w: 6, d: 6, tall: 3, gives: "study" },
  long: { age: 2, w: 3, d: 3, tall: 2, how: "hall", gives: "place" },
  tower: { age: 2, w: 3, d: 3, tall: 4, how: "hall", roof: "long", tower: { long: { at: 0 } }, gives: "study" },
  tablets: { age: 2, w: 2, d: 2, tall: 1, gives: "archive" },
  inks: { age: 2, w: 2, d: 2, tall: 1, gives: "place" },
  hives: { age: 2, w: 2, d: 2, tall: 1, gives: "garden" },
  gallery2: { age: 2, w: 1, d: 1, tall: 1, how: "side", gives: "link" },
  thing2: { age: 2, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  // a monument: one in a quarter, a free tile all round (voxelBuilding/kits/placed.ts)
  belfry: { age: 3, w: 5, d: 5, tall: 6, gives: "study" },
  script: { age: 3, w: 3, d: 3, tall: 3, how: "hall", plain: 2, gives: "place" },
  library: { age: 3, w: 3, d: 4, tall: 4, how: "hall", roof: "script", head: 4, gives: "archive" },
  alchemy: { age: 3, w: 3, d: 3, tall: 4, how: "hall", roof: "script", tower: HALLS, only: "Turn", gives: "place" },
  loft: { age: 3, w: 3, d: 3, tall: 4, how: "hall", roof: "script", tower: HALLS, only: "Fork", gives: "archive" },
  desks: { age: 3, w: 2, d: 2, tall: 1, gives: "study" },
  herbs: { age: 3, w: 2, d: 2, tall: 1, gives: "garden" },
  gallery3: { age: 3, w: 1, d: 1, tall: 1, how: "side", gives: "link" },
  thing3: { age: 3, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  // a monument: one in a quarter, a free tile all round (voxelBuilding/kits/placed.ts)
  observatory: { age: 4, w: 5, d: 5, tall: 4, gives: "study" },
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
  bodies: Object.fromEntries(Object.entries(own).filter(([, k]) => k.how === "hall").map(([kind, k]): [string, Body] => [kind, { roof: k.roof ?? kind, plain: k.plain ?? 0, ...(k.between ? { passage: true } : {}), ...(k.head ? { head: k.head } : {}), ...(k.tower ? { tower: Object.keys(k.tower) } : {}), ...(k.side ? { side: true } : {}), ...(k.only ? { joint: k.only } : {}) }])),
});
export const RESEARCH: Family = familyWith(RESEARCH_KINDS, COURT, { trees: 0.4, network: 4 });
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

export const researchUpTo = (age: number): string[] => Object.keys(RESEARCH_KINDS).filter((k) => RESEARCH_KINDS[k].age <= age);
