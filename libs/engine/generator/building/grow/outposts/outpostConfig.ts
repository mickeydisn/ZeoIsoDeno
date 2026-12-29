/**
 * The outposts, the trading places of the other peoples of the map, as their files say them: outposts/<people>.json, read
 * here once and checked. What stands in one is drawn by voxelBuilding/kits/outposts*.ts, under the same names. Pure.
 */
import coastSalters from "./coast_salters.json" with { type: "json" };
import duneNomads from "./dune_nomads.json" with { type: "json" };
import forestFolk from "./forest_folk.json" with { type: "json" };
import foundryHills from "./foundry_hills.json" with { type: "json" };
import hiddenLab from "./hidden_lab.json" with { type: "json" };
import highMiners from "./high_miners.json" with { type: "json" };
import reedFishers from "./reed_fishers.json" with { type: "json" };
import relayStation from "./relay_station.json" with { type: "json" };
import { checkGrowth, type Growth, growthShape, list, map, num, pair, type Place, shape, str, yes } from "../places/placeConfig.ts";

export type OutpostPeople = "reed_fishers" | "forest_folk" | "high_miners" | "coast_salters" | "dune_nomads" | "foundry_hills" | "relay_station" | "hidden_lab";

export interface OutpostThing {
  thing: string;
  size: [number, number];
  /** One walks over it. */
  walked?: true;
}
interface OutpostFile {
  age: number;
  /** What stands in the middle. */
  work: OutpostThing;
  halls: Record<string, { row: string; head: string; bend: string; fork: string }>;
  pieces: OutpostThing[];
  growth: Growth;
}
export interface OutpostDef {
  age: number;
  /** What stands whole in it, by its name. */
  things: Readonly<Record<string, OutpostThing>>;
  /** What the engine of the quarters is asked for, and in which order. */
  place: Place;
  growth: Growth;
}

const thing = shape({ thing: str, size: pair, "walked?": yes });
const outpostShape = shape({
  age: num,
  work: thing,
  halls: map(shape({ row: str, head: str, bend: str, fork: str })),
  pieces: list(thing),
  growth: growthShape,
});

/** The kind the engine knows a thing by. */
const stamped = ({ thing, size }: OutpostThing) => ({ thing, stamp: thing.toLowerCase(), size });

function read(id: OutpostPeople, file: unknown): OutpostDef {
  outpostShape(file, `${id}.json`);
  const { age, work, halls, pieces, growth } = file as OutpostFile;
  const place: Place = {
    halls: Object.fromEntries(Object.entries(halls).map(([kind, h]) => [kind, [h.row, h.head, h.bend, h.fork] as const])),
    work: stamped(work),
    greats: [],
    pieces: pieces.map(stamped),
    open: { place: [5, 5], court: [5, 4] },
  };
  checkGrowth(id, growth, place);
  return { age, things: Object.fromEntries([work, ...pieces].map((t) => [t.thing, t])), place, growth };
}

// by age
export const OUTPOSTS: Readonly<Record<OutpostPeople, OutpostDef>> = {
  reed_fishers: read("reed_fishers", reedFishers),
  forest_folk: read("forest_folk", forestFolk),
  high_miners: read("high_miners", highMiners),
  coast_salters: read("coast_salters", coastSalters),
  dune_nomads: read("dune_nomads", duneNomads),
  foundry_hills: read("foundry_hills", foundryHills),
  relay_station: read("relay_station", relayStation),
  hidden_lab: read("hidden_lab", hiddenLab),
};
