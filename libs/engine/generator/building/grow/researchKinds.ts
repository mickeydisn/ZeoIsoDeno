/**
 * What a research building may grow, age by age (research.ts lays it out, researchGraph.ts writes its graph). As in the
 * storages, the kinds have an age, not the building: the one of age N knows the kinds of every age before. The kinds are
 * the models of voxelBuilding/kits/research<age>.ts, of the same size. Pure.
 */
export type ResearchAge = 1 | 2 | 3 | 4;

/** One thing a site laid out by research.ts may grow. */
export interface SiteKind {
  age: number;
  /** Tiles along its front, and from its front to its back. */
  w: number;
  d: number;
  /** Levels it stands, about: what is tall goes behind, seen by the camera. */
  tall: number;
  /** hall: modules join end to end, turn and fork. lean: may stand against a hall. side: one side of the walk round the court. thing: one tile, about the ways. */
  how?: "hall" | "lean" | "side" | "thing";
  /** Halls of kinds that say the same word join each other, whatever their heights. Absent: only their own kind. */
  join?: string;
  /** Where along its back its own passage goes into a hall, tiles from its middle: the only way it leans (`manners.lean`). */
  joint?: number;
  /** A passage through a row: it stands between two others. */
  between?: true;
  /** What it gives, for the colours of the graph. */
  gives: string;
}
/** The buildings laid out alike: their kinds, the court each age starts with, and how they stand. */
export interface Family {
  kinds: Readonly<Record<string, SiteKind>>;
  courts: Readonly<Record<number, string>>;
  manners: {
    /** Halls in one row before another one is begun, at least. */
    row: number;
    /** Share of the places for a tree that have one. */
    trees: number;
    /** No two alike side by side in a row. */
    varied?: true;
    /** The small ones of age 1 stand apart, their door to the court. */
    loose?: true;
    /** The ways wander, and none goes round the back. */
    winding?: true;
    /** Rows of halls turn rather than go straight on, and some fork. */
    bends?: true;
    /** How much a kind with a `joint` likes its back against a hall. */
    lean?: number;
    /** Only the ways that lead to a door, wider here and there; none round the court, none out of the gate without a road. */
    trails?: true;
    /** A way is laid to every door however far, to both ends of a passage and to the covered links. */
    everyDoor?: boolean;
    /** A trade that leans on a hall may be wider than it, along the halls next to it in the row. */
    along?: boolean;
    /** A row of halls goes on beside a trade that leans on it. */
    beside?: true;
  };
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
  script: { age: 3, w: 3, d: 3, tall: 3, how: "hall", gives: "place" },
  library: { age: 3, w: 3, d: 4, tall: 4, gives: "archive" },
  alchemy: { age: 3, w: 3, d: 3, tall: 4, how: "lean", gives: "place" },
  loft: { age: 3, w: 2, d: 2, tall: 3, how: "lean", gives: "archive" },
  desks: { age: 3, w: 2, d: 2, tall: 1, gives: "study" },
  herbs: { age: 3, w: 2, d: 2, tall: 1, gives: "garden" },
  gallery3: { age: 3, w: 1, d: 1, tall: 1, how: "side", gives: "link" },
  thing3: { age: 3, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" },
  wing: { age: 4, w: 3, d: 3, tall: 2, how: "hall", gives: "place" },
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
export const RESEARCH: Family = { kinds: { ...RESEARCH_KINDS, ...plazas(COURT) }, courts: COURT, manners: { row: 3, trees: 0.4 } };
/** What a new building starts with instead: a small core of its age, the walk round it. */
export const coreOf = (age: number): string => `core${age}`;
/** Its tiles along the front and from front to back, by age. */
export const CORE_SIZES: Readonly<Record<number, { w: number; d: number }>> = { 1: { w: 1, d: 1 }, 2: { w: 1, d: 1 }, 3: { w: 1, d: 1 }, 4: { w: 2, d: 1 }, 5: { w: 2, d: 2 }, 6: { w: 2, d: 2 } };
/** The shapes a hall module may have among its neighbours: where it goes on at turn 0 (N, E, S, W). */
export const HALL_PARTS: Readonly<Record<string, number[]>> = { Lone: [], End: [2], Line: [0, 2], Turn: [1, 2], Fork: [0, 1, 2] };
/** The side of the door of each shape. */
export const HALL_DOORS: Readonly<Record<string, number>> = { Lone: 0, End: 0, Line: 3, Turn: 0, Fork: 3 };
/** The looks of a thing and of a plant. */
export const LOOKS = ["A", "B", "C"];

export const researchUpTo = (age: number): string[] => Object.keys(RESEARCH_KINDS).filter((k) => RESEARCH_KINDS[k].age <= age);
