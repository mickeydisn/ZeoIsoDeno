/**
 * The seven dungeons as their files say them: dungeons/<id>.json, all that is of one dungeon, and dungeons/_layout.json,
 * the layout settings they share. Read here once, checked, and made into what the layout, the city and the pages take.
 * The great work of the middle is `work`, those at the ends of the arms are `greats`; the city's composed ruins are of
 * the kinds of `halls`, with the things of `pieces` plugged into them. Pure.
 */
import sharedLayout from "./_layout.json" with { type: "json" };
import barrows from "./barrows.json" with { type: "json" };
import camp from "./camp.json" with { type: "json" };
import cathedral from "./cathedral.json" with { type: "json" };
import foundry from "./foundry.json" with { type: "json" };
import junction from "./junction.json" with { type: "json" };
import launchsite from "./launchsite.json" with { type: "json" };
import necropolis from "./necropolis.json" with { type: "json" };
import { type Landmark, rect } from "./dungeonTools.ts";

export type DungeonId = "barrows" | "camp" | "necropolis" | "cathedral" | "foundry" | "junction" | "launchsite";
/** How much of a dungeon is grown; "large" is the whole of it. */
export type DungeonSize = "small" | "medium" | "large";
/** How uneven its ground is; "gentle" is the ground of the game. */
export type DungeonRelief = "flat" | "gentle" | "rough" | "steep";
export interface DungeonDef {
  age: number;
  name: string;
  text: string;
  /** About how wide and deep it comes out. */
  w: number;
  h: number;
  /** The great work of the middle court, then those at the ends of the arms. */
  middle: Landmark;
  ends: Landmark[];
  /** How much longer the arms are than the plain star (the city); and the masses of rock. */
  reach: number;
  masses: number;
  /** How much wider the courts are (the city). */
  grow: number;
  /** The composed ruins of the courts (the city): their kinds, what plugs into them, how many. */
  ruins: { types: string[]; addons: string[]; n: number };
}
/** What stands whole: what is drawn there, and its kind for the engine of the quarters. */
interface Stands {
  thing: string;
  stamp: string;
}
export interface Place {
  /** The cut buildings: their rows, what ends a wing, takes a bend, takes a T (as CUT_RUINS). */
  halls: Record<string, readonly [row: string, head: string, bend: string, fork: string]>;
  work: Stands & { size: [number, number] };
  greats: (Stands & { size: [number, number] })[];
  /** What stands alone, taken in turn about the centres. */
  pieces: Stands[];
}
/** A whole number from `min` to `max`, both kept. */
export interface Range {
  min: number;
  max: number;
}

type Check = (value: unknown, at: string) => void;
const check = (ok: boolean, at: string, what: string) => {
  if (!ok) throw new Error(`dungeon config ${at}: ${what}`);
};
const num: Check = (v, at) => check(Number.isFinite(v), at, "a number is wanted");
const str: Check = (v, at) => check(typeof v === "string" && v !== "", at, "a text is wanted");
const list = (of: Check, length?: number): Check => (v, at) => {
  check(Array.isArray(v) && (length === undefined || v.length === length), at, `a list${length === undefined ? "" : ` of ${length}`} is wanted`);
  (v as unknown[]).forEach((x, i) => of(x, `${at}[${i}]`));
};
const map = (of: Check): Check => (v, at) => {
  check(!!v && typeof v === "object" && !Array.isArray(v), at, "an object is wanted");
  for (const [k, x] of Object.entries(v as object)) of(x, `${at}.${k}`);
};
/** An object of exactly these fields; a field marked `?` may be left out. */
const shape = (fields: Record<string, Check>): Check => (v, at) => {
  map(() => {})(v, at);
  const o = v as Record<string, unknown>, known = Object.keys(fields).map((k) => k.replace("?", ""));
  for (const k of Object.keys(o)) check(known.includes(k), `${at}.${k}`, "unknown field");
  for (const [field, of] of Object.entries(fields)) {
    const k = field.replace("?", "");
    if (o[k] === undefined) check(field.endsWith("?"), `${at}.${k}`, "missing");
    else of(o[k], `${at}.${k}`);
  }
};

const pair = list(num, 2), stands = { thing: str, stamp: str }, great = { ...stands, size: pair };
// how a dungeon grows (dungeonGrowing.ts): its steps in order, each what is grown toward a flag (an angle and a distance
// from the middle court, `spread`: how far each may be off, by the seed; none for the start), and the step each size stops at
const growthShape = shape({
  sizes: shape({ small: num, medium: num, large: num }),
  steps: list(shape({ "flag?": shape({ angle: num, distance: num, spread: pair }), units: list(str) })),
});
export interface Growth {
  sizes: Record<DungeonSize, number>;
  steps: { flag?: { angle: number; distance: number; spread: number[] }; units: string[] }[];
}
/** One thing to grow, as a word of `units` says it. */
export interface GrowWord {
  /** The kind of the engine; absent for a piece of way. */
  target?: string;
  way?: "wide" | "plaza";
}
/** What each word of a dungeon asks of the engine of the quarters; "great": those at the ends, taken in turn. */
export function growWords({ halls, work, pieces }: Place): Record<string, GrowWord> {
  const parts = Object.entries(halls).flatMap(([kind, [row, head, bend, fork]]) => [[kind, row], [`${kind}.head`, head], [`${kind}.bend`, bend], [`${kind}.fork`, fork]]);
  const stamps = [["court", "dcour"], ["place", "dplace"], ["work", work.stamp], ...pieces.map((p) => [p.thing, p.stamp]), ...parts];
  return { way: { way: "wide" }, square: { way: "plaza" }, great: {}, ...Object.fromEntries(stamps.map(([word, target]) => [word, { target }])) };
}
const dungeonShape = shape({
  age: num,
  name: str,
  text: str,
  size: pair,
  masses: num,
  work: shape({ ...great, "solidBlocks?": list(pair) }),
  greats: list(shape(great)),
  halls: map(shape({ row: str, head: str, bend: str, fork: str })),
  pieces: list(shape(stands)),
  city: shape({ reach: num, grow: num, ruins: num }),
  "growth?": growthShape,
});
const range = shape({ min: num, max: num });
const size = shape({ centres: num, far: num, greats: num, masses: num });
// the middle height, how much it climbs to the back, its waves along x and along y (height, turn a tile), and how
// many levels a terrace is high: slopes of one step a tile join them;
// `soft`: how many times the ground is smoothed, what must be flat then at its mean height (0: at its lowest)
const relief = shape({ rise: num, tilt: num, waves: list(pair), terrace: num, soft: num });
const layoutShape = shape({
  retries: num,
  // six centres: the layout names them by their place in the list
  centres: shape({ angles: list(num, 6), angleSpread: num, distance: range }),
  farCentre: shape({ distance: range }),
  courtRadius: shape({ middle: num, centre: range, side: range }),
  // how many of the centres, whether the far one too, the most great works at the ends, the share of the masses of rock
  sizes: shape({ small: size, medium: size, large: size }),
  reliefs: shape({ flat: relief, gentle: relief, rough: relief, steep: relief }),
});

interface DungeonFile {
  age: number;
  name: string;
  text: string;
  size: number[];
  masses: number;
  work: Stands & { size: number[]; solidBlocks?: number[][] };
  greats: (Stands & { size: number[] })[];
  halls: Record<string, { row: string; head: string; bend: string; fork: string }>;
  pieces: Stands[];
  city: { reach: number; grow: number; ruins: number };
  growth?: Growth;
}
const read = (id: DungeonId, file: unknown): DungeonFile => {
  dungeonShape(file, `${id}.json`);
  return file as DungeonFile;
};
// by age: the order of DUNGEONS
const FILES: Record<DungeonId, DungeonFile> = {
  barrows: read("barrows", barrows),
  camp: read("camp", camp),
  necropolis: read("necropolis", necropolis),
  cathedral: read("cathedral", cathedral),
  foundry: read("foundry", foundry),
  junction: read("junction", junction),
  launchsite: read("launchsite", launchsite),
};

function defOf({ age, name, text, size: [w, h], masses, work, greats, halls, pieces, city }: DungeonFile): DungeonDef {
  const landmark = (s: { thing: string; size: number[] }): Landmark => ({ kind: s.thing, w: s.size[0], h: s.size[1] });
  const solid = work.solidBlocks?.flatMap(([x, y]) => rect(x, y, 2, 2));
  return {
    age, name, text, w, h, masses, reach: city.reach, grow: city.grow,
    middle: { ...landmark(work), ...solid ? { solid } : {} },
    ends: greats.map(landmark),
    ruins: { types: Object.keys(halls), addons: pieces.map((p) => p.thing), n: city.ruins },
  };
}
function placeOf({ halls, work, greats, pieces }: DungeonFile): Place {
  const size = (s: number[]): [number, number] => [s[0], s[1]];
  return {
    halls: Object.fromEntries(Object.entries(halls).map(([kind, { row, head, bend, fork }]) => [kind, [row, head, bend, fork] as const])),
    work: { thing: work.thing, stamp: work.stamp, size: size(work.size) },
    greats: greats.map((g) => ({ thing: g.thing, stamp: g.stamp, size: size(g.size) })),
    pieces,
  };
}
const each = <T>(of: (file: DungeonFile) => T) => Object.fromEntries(Object.entries(FILES).map(([id, file]) => [id, of(file)])) as Record<DungeonId, T>;

export const DUNGEONS: Record<DungeonId, DungeonDef> = each(defOf);
/** What the engine of the quarters is asked for (dungeonTown.ts). */
export const PLACES: Record<DungeonId, Place> = each(placeOf);
layoutShape(sharedLayout, "_layout.json");
export const LAYOUT = sharedLayout;
/** How each dungeon grows step by step; null: it does not. */
export const GROWTHS: Record<DungeonId, Growth | null> = each((file) => file.growth ?? null);
for (const [id, growth] of Object.entries(GROWTHS)) {
  if (!growth) continue;
  const words = growWords(PLACES[id as DungeonId]), at = `${id}.json.growth`;
  growth.steps.forEach((step, i) => {
    check(!step.flag === !i, `${at}.steps[${i}].flag`, i ? "missing" : "the start has none");
    for (const word of step.units) check(Object.hasOwn(words, word), `${at}.steps[${i}].units`, `unknown word ${word}`);
  });
  const { small, medium, large } = growth.sizes;
  check(small <= medium && medium <= large && large === growth.steps.length - 1, `${at}.sizes`, "in order, large the last step");
}
