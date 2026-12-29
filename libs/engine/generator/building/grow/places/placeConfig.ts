/**
 * What the places that grow step by step are told by, the dungeons (dungeons/<id>.json) as the outposts
 * (outposts/<people>.json): their buildings, what stands alone, and their steps. The checks of those files too: exactly
 * the fields that are known. Pure.
 */
export type GrowSize = "small" | "medium" | "large";
/** What stands whole: what is drawn there, and its kind for the engine of the quarters. */
export interface Stands {
  thing: string;
  stamp: string;
}
export interface Place {
  /** The cut buildings: their rows, what ends a wing, takes a bend, takes a T (as CUT_RUINS). */
  halls: Record<string, readonly [row: string, head: string, bend: string, fork: string]>;
  work: Stands & { size: [number, number] };
  greats: (Stands & { size: [number, number] })[];
  /** What stands alone, taken in turn about the centres; three tiles by three when not said. */
  pieces: (Stands & { size?: [number, number] })[];
  /** Its open places, in tiles: nine by nine and seven by six when not said. */
  open?: { place: [number, number]; court: [number, number] };
}

export type Check = (value: unknown, at: string) => void;
export const check = (ok: boolean, at: string, what: string) => {
  if (!ok) throw new Error(`place config ${at}: ${what}`);
};
export const num: Check = (v, at) => check(Number.isFinite(v), at, "a number is wanted");
export const str: Check = (v, at) => check(typeof v === "string" && v !== "", at, "a text is wanted");
export const yes: Check = (v, at) => check(v === true, at, "true is wanted, or nothing");
export const list = (of: Check, length?: number): Check => (v, at) => {
  check(Array.isArray(v) && (length === undefined || v.length === length), at, `a list${length === undefined ? "" : ` of ${length}`} is wanted`);
  (v as unknown[]).forEach((x, i) => of(x, `${at}[${i}]`));
};
export const map = (of: Check): Check => (v, at) => {
  check(!!v && typeof v === "object" && !Array.isArray(v), at, "an object is wanted");
  for (const [k, x] of Object.entries(v as object)) of(x, `${at}.${k}`);
};
/** An object of exactly these fields; a field marked `?` may be left out. */
export const shape = (fields: Record<string, Check>): Check => (v, at) => {
  map(() => {})(v, at);
  const o = v as Record<string, unknown>, known = Object.keys(fields).map((k) => k.replace("?", ""));
  for (const k of Object.keys(o)) check(known.includes(k), `${at}.${k}`, "unknown field");
  for (const [field, of] of Object.entries(fields)) {
    const k = field.replace("?", "");
    if (o[k] === undefined) check(field.endsWith("?"), `${at}.${k}`, "missing");
    else of(o[k], `${at}.${k}`);
  }
};


export const pair = list(num, 2);
// how a place grows (placeGrowing.ts): its steps in order, each what is grown toward a flag (an angle and a distance
// from the middle court, `spread`: how far each may be off, by the seed; none for the start), and the step each size stops at
export const growthShape = shape({
  sizes: shape({ small: num, medium: num, large: num }),
  steps: list(shape({ "flag?": shape({ angle: num, distance: num, spread: pair }), units: list(str) })),
});
export interface Growth {
  sizes: Record<GrowSize, number>;
  steps: { flag?: { angle: number; distance: number; spread: number[] }; units: string[] }[];
}
/** One thing to grow, as a word of `units` says it. */
export interface GrowWord {
  /** The kind of the engine; absent for a piece of way. */
  target?: string;
  way?: "wide" | "plaza";
}
/** What each word of a place asks of the engine of the quarters; "great": those at the ends, taken in turn. */
export function growWords({ halls, work, pieces }: Place): Record<string, GrowWord> {
  const parts = Object.entries(halls).flatMap(([kind, [row, head, bend, fork]]) => [[kind, row], [`${kind}.head`, head], [`${kind}.bend`, bend], [`${kind}.fork`, fork]]);
  const stamps = [["court", "dcour"], ["place", "dplace"], ["work", work.stamp], ...pieces.map((p) => [p.thing, p.stamp]), ...parts];
  return { way: { way: "wide" }, square: { way: "plaza" }, great: {}, ...Object.fromEntries(stamps.map(([word, target]) => [word, { target }])) };
}
/** The steps say only words of the place, and its sizes are among them. */
export function checkGrowth(id: string, { sizes: { small, medium, large }, steps }: Growth, place: Place): void {
  const words = growWords(place), at = `${id}.json.growth`;
  steps.forEach((step, i) => {
    check(!step.flag === !i, `${at}.steps[${i}].flag`, i ? "missing" : "the start has none");
    for (const word of step.units) check(Object.hasOwn(words, word), `${at}.steps[${i}].units`, `unknown word ${word}`);
  });
  check(small <= medium && medium <= large && large === steps.length - 1, `${at}.sizes`, "in order, large the last step");
}
