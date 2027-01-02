/**
 * The linked games (« La Grande Carte » and its sectors: « Le Rempart », « La Fonderie », « Les Foyers »): all they share.
 * The numbers of the cards (deduced from the ISO rules: generated.ts), the sum of the map (no time, no stock, no simulation) and what is kept. The words and numbers
 * are those of agent-tools/dungeon/concept.md. Pure but for `load` and `keep`.
 */
import { readLocal, writeLocal } from "../../../../../libs/web/dom.ts";
import { arenaFor, fits, GAME_OF } from "../decks/base.ts";
import { DECKS } from "../decks/decks.ts";
import type { ArenaSave, DeckId } from "../decks/types.ts";
import { GENERATED } from "./generated.ts";

export type Role = "rempart" | "fonderie" | "foyers";
/** A card is the deck of one place (decks/decks.ts): 4 of age 1, 36 over the seven ages. */
export type Card = string;
/** A good of the common stock, named as it is said. */
export type Good = string;
export type Flux = Partial<Record<Good, number>>;
export type Stars = 0 | 1 | 2 | 3;

export const ROLES: readonly Role[] = ["rempart", "fonderie", "foyers"];
export const ROLE_NAMES: Record<Role, string> = { rempart: "Rempart", fonderie: "Fonderie", foyers: "Foyers" };

/**
 * The goods of an age, by what they do in the frame all ages share: `a` to `d` are gathered by a Rempart (`d` is food),
 * `e` is what the fields of the Foyers grow, `w1` and `w2` arm the Remparts, `v` is the vial of science, `m` the meal.
 */
export const KEYS = ["a", "b", "c", "d", "e", "w1", "w2", "v", "m"] as const;
export type Key = (typeof KEYS)[number];
/** What one face takes (negative) and gives (positive), and the science it makes. */
export interface Face { flux: Flux; science: number }
/** Two cards that help each other when they share a sector. */
export interface Pair { role: Role; cards: [Card, Card]; gives: Flux; science: number; says: string }
/** All the numbers of the games, deduced from the rules of the ISO game (linked/generated.ts, `deno task linked:rules`). */
export interface Data {
  /** By age: its name, its goods (`[said, item of the rules]`), its cards (`[deck, short name]`), its two steps of science. */
  ages: { name: string; goods: Record<Key, [Good, string]>; cards: [Card, string][]; sixth: number; next: number }[];
  faces: Record<Role, Record<Card, Face>>;
  pairs: Pair[];
  /** Pieces the Heart gives of each of the three first goods of an age reached. */
  heart: number;
}

// The tables below are filled from the data, in place: the generator fills them again to try other numbers.
export let DATA: Data;
export let AGES = 0;
export const AGE_NAMES: string[] = [];
export const GOOD_NAMES: Record<Good, string> = {};
/** Its item in the rules of the game: to draw it. */
export const GOOD_ITEMS: Record<Good, string> = {};
/** The cards of age 1. */
export const CARDS: Card[] = [];
export const ALL_CARDS: Card[] = [];
export const AGE_OF: Record<Card, number> = {};
export const CARD_NAMES: Record<Card, { name: string; short: string }> = {};
export const FACES: Record<Role, Record<Card, Face>> = { rempart: {}, fonderie: {}, foyers: {} };
export const PAIRS: Pair[] = [];
/** By age: the science of its Foyers that opens one more sector, and that which opens the next age (the last: ends the map). */
export const SIXTH_BY_AGE: number[] = [], NEXT_BY_AGE: number[] = [];
export let SIXTH_AT = 0, AGE_2_AT = 0;
/** What the Heart gives from the start. */
export const HEART: Flux = {};

/** The good of an age that holds this place of the frame. */
export const goodOf = (age: number, key: Key): Good => DATA.ages[age - 1].goods[key][0];
export const cardsOf = (age: number): Card[] => DATA.ages[age - 1].cards.map(([id]) => id);
/** What the Heart gives: a little of the three first goods of each age reached. */
export function heartOf(age: number): Flux {
  const out: Flux = {};
  for (let a = 1; a <= age; a++) for (const key of ["a", "b", "c"] as const) out[goodOf(a, key)] = DATA.heart;
  return out;
}

export function useData(data: Data): void {
  DATA = data, AGES = data.ages.length;
  const cards = data.ages.flatMap((a) => a.cards);
  AGE_NAMES.splice(0, Infinity, ...data.ages.map((a) => a.name));
  for (const [good, item] of data.ages.flatMap((a) => Object.values(a.goods))) GOOD_NAMES[good] = good, GOOD_ITEMS[good] = item;
  CARDS.splice(0, Infinity, ...cardsOf(1)), ALL_CARDS.splice(0, Infinity, ...cards.map(([id]) => id));
  data.ages.forEach((a, i) => a.cards.forEach(([id]) => AGE_OF[id] = i + 1));
  for (const [id, short] of cards) CARD_NAMES[id] = { name: DECKS[id as DeckId].name, short };
  for (const role of ROLES) Object.assign(FACES[role], structuredClone(data.faces[role]));
  PAIRS.splice(0, Infinity, ...structuredClone(data.pairs));
  SIXTH_BY_AGE.splice(0, Infinity, ...data.ages.map((a) => a.sixth)), NEXT_BY_AGE.splice(0, Infinity, ...data.ages.map((a) => a.next));
  SIXTH_AT = SIXTH_BY_AGE[0], AGE_2_AT = NEXT_BY_AGE[0];
  Object.assign(HEART, heartOf(1));
}
useData(GENERATED);

/** The game a card was won in: it says which cards help each other. */
export type Family = "dungeon" | "mission" | "fire" | "haul" | "feast";
export const familyOf = (card: Card): Family => DECKS[card as DeckId].game as Family;

/** Sectors of an age, and the one more its first step opens. */
export const FIRST_SECTORS = 5;

/** A sector of the map: its hexagon (the Heart is 0,0), its role, one or two faces, the seed of its arena, how well it was played. */
export interface Sector { id: string; at: [number, number]; role: Role; cards: Card[]; seed: number; stars: Stars; /** The arena of the player that stands there, by its id; none: one grown from the cards. */ own?: string }
export interface Linked {
  v: 1;
  sectors: Sector[];
  /** The best science of age 1 ever reached: what it unlocked stays. */
  science: number;
  /** The same for each later age (age 2 first). */
  later?: number[];
  /** The cards not won yet are lent, to try the map; never said: they are if none is won. */
  lend?: boolean;
}

const KEY = "demo-dungeon:linked";
export function load(): Linked {
  const s = readLocal(KEY) as Partial<Linked>;
  return s.v === 1 && Array.isArray(s.sectors) ? { v: 1, sectors: s.sectors, science: s.science ?? 0, ...(Array.isArray(s.later) && { later: s.later }), ...(typeof s.lend === "boolean" && { lend: s.lend }) } : { v: 1, sectors: [], science: 0 };
}
export const keep = (s: Linked): void => writeLocal(KEY, s as unknown as Record<string, unknown>);
/** The best science of an age. */
export const bestOf = (s: Linked, age: number): number => age === 1 ? s.science : s.later?.[age - 2] ?? 0;
/** The age reached: each opens when the science of the one before was reached. */
export function ageOf(s: Linked): number {
  let age = 1;
  while (age < AGES && bestOf(s, age) >= NEXT_BY_AGE[age - 1]) age++;
  return age;
}
/** Sectors one may hold: those of each age reached stay. */
export const slots = (s: Linked): number =>
  Array.from({ length: ageOf(s) }, (_, i) => FIRST_SECTORS + (bestOf(s, i + 1) >= SIXTH_BY_AGE[i] ? 1 : 0)).reduce((a, b) => a + b, 0);

/** Has a sector of this role the deck it cannot do without (decks/base.ts: a dungeon, a fire or a feast, deliveries or a mission)? */
export const complete = (role: Role, cards: readonly Card[]): boolean => fits(GAME_OF[role], cards as DeckId[]);
/** A sector counts once it has that deck; a Rempart once its waves were held, the others as soon as they are set. */
export const counts = (s: Sector): boolean => complete(s.role, s.cards) && (s.role !== "rempart" || s.stars > 0);

/** What a sector takes and gives at full: its faces, its accord, then its stars (2: takes 1 less; 3: also gives 1 more). */
export function fluxOf(s: Sector): Face {
  const flux: Flux = {};
  let science = 0;
  const add = (f: Flux) => { for (const [k, n] of Object.entries(f) as [Good, number][]) flux[k] = (flux[k] ?? 0) + n; };
  for (const c of s.cards) add(FACES[s.role][c].flux), science += FACES[s.role][c].science;
  for (const p of PAIRS) if (p.role === s.role && p.cards.every((c) => s.cards.includes(c))) add(p.gives), science += p.science;
  const goods = Object.entries(flux) as [Good, number][];
  if (s.stars >= 2) { const t = goods.find(([, n]) => n < 0); if (t) flux[t[0]] = t[1] + 1; }
  if (s.stars >= 3) { const g = goods.find(([, n]) => n > 0); if (g) flux[g[0]] = g[1] + 1; else if (s.role === "foyers") science++; }
  return { flux, science };
}

export interface Balance { /** What is left of each good; under 0: how much is missing. */ goods: Flux; /** That of the age reached. */ science: number; /** That of each age (age 1 first). */ byAge: number[]; /** The sectors that run at half. */ half: Set<string>; /** What was missing when they went to half (under 0). */ short: Flux }
/** The sum of the map: who takes a thing that is missing runs at half (takes half, gives half), never less. */
export function balance(s: Linked): Balance {
  const half = new Set<string>(), on = s.sectors.filter(counts), short: Flux = {}, age = ageOf(s);
  const sum = () => {
    const goods: Flux = heartOf(age), byAge = Array<number>(AGES).fill(0);
    for (const sector of on) {
      const f = fluxOf(sector), k = half.has(sector.id) ? 0.5 : 1;
      for (const [g, n] of Object.entries(f.flux) as [Good, number][]) goods[g] = (goods[g] ?? 0) + n * k;
      // (the studies of an age only move that age on)
      byAge[Math.max(1, ...sector.cards.map((c) => AGE_OF[c] ?? 1)) - 1] += f.science * k;
    }
    return { goods, byAge, science: byAge[age - 1] };
  };
  for (let again = true; again;) {
    again = false;
    const { goods } = sum();
    for (const [g, n] of Object.entries(goods) as [Good, number][]) if (n < (short[g] ?? 0)) short[g] = n;
    for (const sector of on) {
      if (half.has(sector.id)) continue;
      if ((Object.entries(fluxOf(sector).flux) as [Good, number][]).some(([g, n]) => n < 0 && (goods[g] ?? 0) < 0)) half.add(sector.id), again = true;
    }
  }
  return { ...sum(), half, short };
}

/** The map with this sector set (in place of the one of its id), or without the one of this id. */
export function withSector(s: Linked, sector: Sector): Linked {
  const at = s.sectors.findIndex((x) => x.id === sector.id);
  return { ...s, sectors: at < 0 ? [...s.sectors, sector] : s.sectors.map((x, i) => i === at ? sector : x) };
}
export const without = (s: Linked, id: string): Linked => ({ ...s, sectors: s.sectors.filter((x) => x.id !== id) });
/** What is kept: the science reached stays reached. */
export function hold(s: Linked): Linked {
  const { byAge } = balance(s), best = byAge.map((n, i) => Math.max(bestOf(s, i + 1), n));
  const out = { ...s, science: best[0], ...(best.slice(1).some((n) => n > 0) && { later: best.slice(1) }) };
  keep(out);
  return out;
}
/** Who could make a thing: a card in a role, or two that go together. */
export const makers = (good: Good): { role: Role; card: Card; many: number }[] =>
  ROLES.flatMap((role) => ALL_CARDS.map((card) => ({ role, card, many: FACES[role][card].flux[good] ?? 0 }))).filter((m) => m.many > 0);

/** A game of a sector was won with so many stars: the best is kept. */
export function record(id: string, stars: Stars): Linked {
  const s = load(), sector = s.sectors.find((x) => x.id === id);
  if (sector && stars > sector.stars) sector.stars = stars;
  return hold(s);
}
/** The arena of a sector, grown from its cards: the same each time. */
export const arenaOf = (s: Sector): ArenaSave => arenaFor(GAME_OF[s.role], s.seed, s.cards as DeckId[]);
/** A sector to try a game from the menu, without the map (it is not kept). */
export const trySector = (role: Role): Sector => ({ id: `try-${role}`, at: [1, 0], role, cards: role === "fonderie" ? ["haul1", "fire1"] : ["barrows", "fire1"], seed: 1 + Math.floor(Math.random() * 1e6), stars: 0 });
