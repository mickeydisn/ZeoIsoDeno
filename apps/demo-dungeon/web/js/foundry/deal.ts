/**
 * What each order of « La Fonderie » asks: one chain, each step with its own trouble, later ones taking the products of
 * earlier ones. Which things: from the seed and the recipes alone; plant.ts then gives them buildings. Pure.
 */
import type { Book, Recipe } from "../haul/book.ts";
import { type Paint, type Supply, type Want, type Wrap } from "./types.ts";

export const WRAPS: readonly Wrap[] = ["crate", "barrel", "sack"];
/** Always the same wrap for the same thing. */
export const wrapOf = (item: string): Wrap => WRAPS[[...item].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 3];
export const otherWrap = (w: Wrap, n = 1): Wrap => WRAPS[(WRAPS.indexOf(w) + n) % 3];

export function chance(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffled<T>(list: readonly T[], R: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** What each step of the chain teaches; the last one is the shipping. */
export const TEACHES: readonly string[] = [
  "",
  "Ça arrive sale par la Porte d’entrée : amène l’eau à la Laveuse.",
  "Assembleuse : pose-la sur la voie de l’un, et amène l’autre contre son côté.",
  "Reprends le produit de la commande 1 : déballe, évacue le vide, remballe.",
  "La peinture se pose sur un paquet emballé : amène le pot au côté de l’atelier.",
  "Reprends le produit de la commande 2 et tamponne-le : amène l’encre.",
  "Reprends le produit de la commande 3 : deux couleurs, puis le ruban.",
  "Deux ateliers à la suite : remballe le produit entre les deux.",
  "Dernière commande : réunis tes produits et sors-les par la Sortie.",
];
/** The steps of the chain; the last order of an arena is always the shipping, however many there are. */
export const LAST = 8;
export const stepOfOrder = (n: number, count: number): number => n >= count ? LAST : n;

export interface Asked {
  recipe: Recipe;
  /** What enters the shop. */
  inputs: Want[];
  /** For each input: the earlier order whose product it is; 0: raw, from the entry gate. */
  from: number[];
  out: string;
  /** What enters a second shop, and what leaves it. */
  then?: { want: Want; out: string };
  /** What the great store, or the exit gate, asks. */
  goal: Want;
  wanted: number;
  star: number;
  teaches: string;
  /** Of a sector of the map: the pep of its third star. */
  top?: number;
}
const FALLBACK: Recipe = { id: "saw", name: "Scierie", in: [{ id: "wood", n: 1 }], out: [{ id: "plank", n: 1 }], seconds: 3 };

/** The recipes in the order they are taken: those the arena can make first, then the others. */
export function poolOf(book: Pick<Book, "recipes">, made: readonly string[], R: () => number): Recipe[] {
  const all = Object.keys(book.recipes).sort().map((k) => book.recipes[k]).filter((r) => r.in.length && r.out.length);
  const own = made.flatMap((w) => { const r = book.recipes[w] ?? book.recipes[`=${w}`]; return r?.in.length && r.out.length ? [r] : []; });
  const seen = new Set<string>(), pool: Recipe[] = [];
  for (const r of [...shuffled(own, R), ...shuffled(all, R)]) if (!seen.has(r.out[0].id)) seen.add(r.out[0].id), pool.push(r);
  return pool.length ? pool : [FALLBACK];
}

/** Order `n`, at this step of the chain; `made`: the products of the orders before it. */
export function deal(pool: Recipe[], step: number, n: number, made: readonly string[], R: () => number): Asked {
  const recipe = pool[(n - 1) % pool.length];
  const out = made.includes(recipe.out[0].id) ? `${recipe.out[0].id}_${n}` : recipe.out[0].id;
  const raws = shuffled([...new Set(pool.flatMap((p) => p.in.map((i) => i.id)))].sort(), R);
  const taken = new Set([out, ...made]);
  const ids = [...new Set([...recipe.in.map((i) => i.id), ...raws, "wood", "stone", "clay", "fiber"])].filter((i) => !taken.has(i));
  // (the products of earlier orders that come in again)
  const again = step === 3 ? [1] : step === 5 ? [2] : step === 6 ? [3] : step === LAST ? [n - 1, n - 2] : [];
  const reused = again.filter((k) => k >= 1 && k <= made.length);
  const raw = Math.max(0, (step === 1 || step === 7 ? 1 : 2) - reused.length);
  const from = [...reused, ...Array(raw).fill(0) as number[]];
  const inputs: Want[] = from.map((k, i) => { const item = k ? made[k - 1] : ids[i - reused.length]; return { item, wrap: wrapOf(item) }; });
  const single = ([1, 2, 4] as Paint[])[Math.floor(R() * 3)], mixed = ([3, 5, 6] as Paint[])[Math.floor(R() * 3)];
  const rewrap = (w: Want) => w.wrap = otherWrap(wrapOf(w.item));
  const goal: Want = { item: out, wrap: wrapOf(out) };
  let then: Asked["then"];
  if (step === 1) inputs[0].clean = true;
  else if (step === 2) {
    // (two raw things come in tied, by one way in)
    inputs[0].with = inputs.splice(1, 1)[0].item, from.splice(1, 1);
    goal.pep = 20;
  } else if (step === 3) rewrap(inputs[0]), goal.ride = { sick: { max: 3 } };
  else if (step === 4) inputs[0].paint = single, goal.ride = { thrill: { min: 1.5 } };
  else if (step === 5) inputs[0].stamp = true, inputs[1].clean = true, goal.ride = { strength: { max: 6 } }, goal.pep = 20;
  else if (step === 6) inputs[0].paint = mixed, inputs[1].ribbon = true, goal.ride = { thrill: { min: 2 }, sick: { max: 4 } };
  else if (step === 7) {
    inputs[0].paint = single;
    const last = `${out}_fini`;
    then = { want: { item: out, wrap: otherWrap(wrapOf(out)) }, out: last };
    goal.item = last, goal.wrap = wrapOf(last), goal.ride = { thrill: { min: 1.5, max: 6 } };
  } else {
    rewrap(goal), goal.ribbon = true, goal.pep = 30;
    goal.ride = { thrill: { min: 2 }, strength: { max: 8 }, sick: { max: 5 } };
  }
  return {
    recipe, inputs, from, out, then, goal,
    // (the first thing that arrives proves the chain: the next order comes at once, nobody waits)
    wanted: 1,
    star: Math.min(60, Math.max((goal.pep ?? 0) + 10, 15 + 5 * step)),
    teaches: TEACHES[step],
  };
}
/** What one must bring to stations to turn the parcel that leaves `item`'s way out into what the door asks. */
export function needsOf(want: Want): { supplies: Supply[]; unwrap: boolean } {
  const supplies: Supply[] = [], unwrap = !!want.wrap && want.wrap !== wrapOf(want.item);
  if (want.clean) supplies.push("water");
  if (unwrap) supplies.push(want.wrap!);
  const paint = want.paint ?? 0;
  if (paint & 1) supplies.push("red");
  if (paint & 2) supplies.push("blue");
  if (paint & 4) supplies.push("yellow");
  if (want.stamp) supplies.push("ink");
  if (want.ribbon) supplies.push("ribbon");
  return { supplies, unwrap };
}
