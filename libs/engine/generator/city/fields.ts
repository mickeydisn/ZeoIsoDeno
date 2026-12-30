/** The fields of each section of a city config: what conf.ts checks and writes, and the City Config Editor shows. */

export type CitySectionKey =
  | "mainRoad"
  | "crossingRoad"
  | "connectRoad"
  | "mainBuilding";
export type CityFieldKind = "int" | "num" | "bool" | "color" | "list";

export interface CityField {
  key: string;
  label: string;
  kind: CityFieldKind;
  min?: number;
  max?: number;
  step?: number;
  hint: string;
  /** Read by nothing in city.ts: kept for the file format only. */
  unused?: boolean;
}

export interface CitySection {
  key: CitySectionKey;
  label: string;
  hint: string;
  fields: CityField[];
}

const f = (
  key: string,
  label: string,
  kind: CityFieldKind,
  hint: string,
  range: { min?: number; max?: number; step?: number } = {},
  unused = false,
): CityField => ({
  key,
  label,
  kind,
  hint,
  ...range,
  ...(unused ? { unused } : {}),
});

const LENGTH = f(
  "length",
  "Length",
  "int",
  "Distance in tiles from a node to the points tried around it.",
  { min: 1, max: 200 },
);
const MIN_DIST = f(
  "minDist",
  "Min distance",
  "num",
  "A point closer than this to any node of the graph is dropped.",
  { min: 0, max: 200 },
);
const CROSS_DIST = f(
  "crossDist",
  "Cross distance",
  "num",
  "Joins a node 40+ links away when it is this close (closes a loop). 0 = off.",
  { min: 0, max: 200 },
);
const ALPHA_STEP = f(
  "alphaStep",
  "Directions",
  "int",
  "Points tried around a node, spread over 360°.",
  { min: 1, max: 64 },
);
const EXTEND = f(
  "extend",
  "Extend",
  "bool",
  "On: prefer points far from the far graph (spread out). Off: stay close (fill in).",
);
const FARE_KEEP = f(
  "fareKeep",
  "Keep",
  "int",
  "Points kept after sorting by distance to the near graph.",
  { min: 1, max: 64 },
);
const FARE_DEPTH = f(
  "fareDepthLimit",
  "Near depth",
  "int",
  "Links from the node that still count as the near graph.",
  { min: 0, max: 40 },
);
const POWER_COST = f(
  "powerCost",
  "Power",
  "num",
  "Power added to the new node, then spread along the graph.",
  { min: -10000, max: 10000 },
);
const POWER_ITER = f(
  "powerIter",
  "Power links",
  "int",
  "How many links the power spreads.",
  { min: 0, max: 100 },
);
const COLOR = f(
  "color",
  "Colour",
  "color",
  "Road colour, 3×3 tiles along the path.",
);
const COLOR2 = f(
  "color2",
  "Centre colour",
  "color",
  "Centre line colour (1 tile), and the 5×5 end platform of a road.",
);

export const CITY_SECTIONS: readonly CitySection[] = [
  {
    key: "mainRoad",
    label: "Main road",
    hint:
      "Grows the network from its open ends (nodes with fewer than 2 links).",
    fields: [
      LENGTH,
      MIN_DIST,
      CROSS_DIST,
      ALPHA_STEP,
      EXTEND,
      FARE_KEEP,
      FARE_DEPTH,
      POWER_COST,
      POWER_ITER,
      COLOR,
      COLOR2,
    ],
  },
  {
    key: "crossingRoad",
    label: "Crossing road",
    hint: "Branches off a node with enough power. Tried first at each step.",
    fields: [
      f(
        "powerCondition",
        "Min power",
        "int",
        "A node needs this much power to branch.",
        { min: -10000, max: 10000 },
      ),
      LENGTH,
      MIN_DIST,
      CROSS_DIST,
      ALPHA_STEP,
      EXTEND,
      FARE_KEEP,
      FARE_DEPTH,
      POWER_COST,
      POWER_ITER,
      COLOR,
      COLOR2,
    ],
  },
  {
    key: "connectRoad",
    label: "Connecting road",
    hint:
      "After each road, links its end to a graph node 5+ links away, when one is close enough.",
    fields: [
      f(
        "length",
        "Reach",
        "int",
        "Max distance in tiles to the node it links to.",
        { min: 0, max: 200 },
      ),
      f("minDist", "Min distance", "num", "Not read by the generator.", {
        min: 0,
        max: 200,
      }, true),
      POWER_COST,
      POWER_ITER,
      COLOR,
      COLOR2,
    ],
  },
  {
    key: "mainBuilding",
    label: "Buildings",
    hint:
      "Placed after the roads, next to nodes with 1 to 3 links; a small path joins each one.",
    fields: [
      f("count", "Count", "int", "Buildings placed after the roads.", {
        min: 0,
        max: 500,
      }),
      f(
        "buildList",
        "Types",
        "list",
        "Used in turn. Ids of the game building configs (iso-config/building-config, game: true).",
      ),
      LENGTH,
      MIN_DIST,
      CROSS_DIST,
      ALPHA_STEP,
      EXTEND,
      FARE_KEEP,
      FARE_DEPTH,
      f("powerCondition", "Min power", "int", "Not read by the generator.", {
        min: -10000,
        max: 10000,
      }, true),
      f("powerCost", "Power", "num", "Not read for buildings.", {
        min: -10000,
        max: 10000,
      }, true),
      f("powerIter", "Power links", "int", "Not read for buildings.", {
        min: 0,
        max: 100,
      }, true),
      f(
        "color",
        "Path colour",
        "color",
        "Colour of the path to the building, 3×3 tiles.",
      ),
      f(
        "color2",
        "Path centre",
        "color",
        "Centre line of the path to the building.",
      ),
    ],
  },
];

export const CITY_COUNT_FIELD: CityField = f(
  "count",
  "Road steps",
  "int",
  "Each step adds a crossing road or a main road, then maybe a connecting road.",
  { min: 0, max: 500 },
);
