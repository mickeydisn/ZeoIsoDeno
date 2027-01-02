/**
 * The album of the « Documentation » (page.ts): the things of book.ts as cards to collect. What each deck has won of them,
 * the families, what is found in the arenas and what opens it there, and the search. Pure.
 */
import { DECKS } from "../decks/decks.ts";
import { type ActionId, type DeckId, type DeckTier } from "../decks/types.ts";
import { POWERS } from "../city/table.ts";
import { SPECIALS } from "../foundry/picks.ts";
import { MAKE_NAMES } from "../foundry/types.ts";
import { SAYS as NIGHT } from "../horde/table.ts";
import { GIFTS } from "../fire/gifts.ts";
import { LEFT_OUT } from "../grand/finds.ts";
import { FINDS as LYING } from "../shared/finds.ts";
import { SLABS } from "../grand/vault.ts";
import { carriedBy, carriedOf, type Carried } from "../items/items.ts";
import { HORDE_KINDS, type Linked, openedBy, opensOf } from "../items/links.ts";
import { BOOK, type BookId, KIND_IDS, type KindId, KINDS, type Line, LINES, NOTES, keyOf } from "./book.ts";

export interface Thing extends Line { key: string; /** What it does, as told first. */ says: string; games: BookId[]; /** What is not the same from one game to another. */ note?: string }

const games = (l: Line): BookId[] => BOOK.filter((g) => l.uses.some((u) => u.game === g));
const noteOf = (l: Line, at: BookId[]) => NOTES[l.name] ?? (l.kind === "foe" && at.includes("dungeon") && at.includes("mission") ? "Le même monstre : au Donjon il attaque, en Mission il monte la garde." : undefined);
export const THINGS: readonly Thing[] = LINES.map((l) => {
  const at = games(l), note = noteOf(l, at);
  return { ...l, key: keyOf(l), says: l.uses[0].says, games: at, ...(note && { note }) };
});
const BY_KEY = new Map(THINGS.map((t) => [t.key, t]));
export const thingOf = (key: string): Thing => BY_KEY.get(key)!;
export const thingNamed = (name: string): Thing | undefined => THINGS.find((t) => t.name === name);
/** In several games: they stand out. */
export const shared = (t: Thing): boolean => t.games.length > 1;

// ---- by deck
const RANK: Record<DeckTier, number> = { shut: 0, bronze: 1, silver: 2, gold: 3 };
export const missing = (tier: Exclude<DeckTier, "shut">): string => `${RANK[tier]} étoile${RANK[tier] > 1 ? "s" : ""} ici`;
export const decksOf = (game: ActionId): DeckId[] => (Object.keys(DECKS) as DeckId[]).filter((id) => DECKS[id].game === game).sort((a, b) => DECKS[a].age - DECKS[b].age);
export interface Building { target: string; name: string; tier: Exclude<DeckTier, "shut">; open: boolean; things: Thing[] }
export const buildingsOf = (id: DeckId, tier: DeckTier): Building[] => DECKS[id].pieces.map((p) => ({ target: p.target, name: p.name, tier: p.tier, open: RANK[p.tier] <= RANK[tier], things: carriedBy(id, p.target).map((i) => thingOf(i.key)) }));
/** How many of its things are won: one building that carries it is enough. */
export function countOf(id: DeckId, tier: DeckTier): { won: number; all: number } {
  const all = new Set<string>(), won = new Set<string>();
  for (const b of buildingsOf(id, tier)) for (const t of b.things) all.add(t.key), b.open && won.add(t.key);
  return { won: won.size, all: all.size };
}
let carried: Map<string, Carried[]> | undefined;
/** The buildings that carry a thing, over all the decks. */
export function carriersOf(key: string): Carried[] {
  if (!carried) {
    carried = new Map();
    for (const c of (Object.keys(DECKS) as DeckId[]).flatMap(carriedOf)) carried.set(c.item.key, [...carried.get(c.item.key) ?? [], c]);
  }
  return carried.get(key) ?? [];
}
/** Those buildings, deck by deck: `tier` is the lowest that gives the thing. */
export function decksWith(key: string): { deck: DeckId; buildings: string[]; tier: Exclude<DeckTier, "shut"> }[] {
  const all = new Map<DeckId, Carried[]>();
  for (const c of carriersOf(key)) all.set(c.deck, [...all.get(c.deck) ?? [], c]);
  return [...all].map(([deck, list]) => ({ deck, buildings: list.map((c) => c.building), tier: list.reduce((a, c) => RANK[c.tier] < RANK[a] ? c.tier : a, list[0].tier) }));
}
export const isWon = (tier: DeckTier, needed: DeckTier): boolean => RANK[tier] >= RANK[needed];

// ---- by family
export const families = (): { kind: KindId; name: string; things: Thing[] }[] => KIND_IDS.map((kind) => ({ kind, name: KINDS[kind].name, things: THINGS.filter((t) => t.kind === kind) })).filter((f) => f.things.length);
export interface Group { id: string; game?: BookId; age?: number; things: Thing[] }
/** By game (what several share first), or by age; a thing is under each of its ages. */
export function grouped(things: readonly Thing[], by: "game" | "age"): Group[] {
  const out: Group[] = by === "game"
    ? [{ id: "shared", things: things.filter(shared) }, ...BOOK.map((game) => ({ id: game as string, game, things: things.filter((t) => !shared(t) && t.games[0] === game) }))]
    : [...[1, 2, 3, 4, 5, 6, 7].map((age) => ({ id: `age${age}`, age, things: things.filter((t) => t.uses.some((u) => u.place.age === age)) })), { id: "ageless", things: things.filter((t) => t.uses.every((u) => !u.place.age)) }];
  return out.filter((g) => g.things.length);
}

// ---- in the arenas
export const ARENAS = ["arena", "city", "horde", "foundry"] as const;
export type ArenaPlace = typeof ARENAS[number];
export interface There {
  thing: Thing;
  /** A power of « Les Mauvais Coups » or « Jusqu’à l’aube »: its id there. */
  id?: string;
  /** What it does there. */
  says: string;
  /** `own`: no thing of the decks opens it (a power always there, a machine). */
  link: "same" | "variant" | "own";
  from: Thing[];
  decks: DeckId[];
  /** In the horde, the sorts of things that give it too: « Une arme ». */
  sorts?: string[];
}
/** What « La Grande Arène » gives to take: the very things of the five games. */
const TAKEN: readonly KindId[] = ["bonus", "ward", "weapon", "tool"];
const named = (...gifts: { name: string; names?: Record<number, string> }[]) => gifts.flatMap((g) => [g.name, ...Object.values(g.names ?? {})]);
const KEPT = named(...Object.entries(GIFTS).filter(([id]) => !(LEFT_OUT.fire as readonly string[]).includes(id)).map(([, g]) => g));
const NEVER = new Set([...named(...LEFT_OUT.fire.map((id) => GIFTS[id])).filter((n) => !KEPT.includes(n)), ...LEFT_OUT.mission.map((id) => LYING[id].name)]);
/** What « La Grande Arène » never has, as it would do nothing there (grand/finds.ts, `LEFT_OUT`). */
export const neverInArena = (t: Pick<Thing, "name">): boolean => NEVER.has(t.name);
const decksIn = (things: Thing[]): DeckId[] => [...new Set(things.flatMap((t) => carriersOf(t.key).map((c) => c.deck)))];
const sharedFirst = (a: There, b: There) => Number(shared(b.thing)) - Number(shared(a.thing));
/** The links of a game played in arenas, by its own ids. */
function linked(game: Linked["game"], all: readonly { id: string; name: string }[]): There[] {
  return all.flatMap(({ id, name }) => {
    const thing = thingNamed(name);
    if (!thing) return [];
    const from = openedBy(game, id).flatMap((n) => thingNamed(n) ?? []), same = from.some((f) => opensOf(f).some((l) => l.game === game && l.id === id && l.same));
    const sorts = game === "horde" ? Object.values(HORDE_KINDS).filter((k) => (k.gives as readonly string[]).includes(id)).map((k) => k.sort) : [];
    return [{ thing, id, says: thing.uses.find((u) => u.game === game)?.says ?? thing.says, link: !from.length ? "own" as const : same ? "same" as const : "variant" as const, from, decks: decksIn(from), ...(sorts.length && { sorts }) }];
  });
}
export function inArena(place: ArenaPlace): There[] {
  if (place === "city") return linked("city", Object.entries(POWERS).map(([id, p]) => ({ id, name: p.name }))).sort(sharedFirst);
  if (place === "horde") return linked("horde", Object.entries(NIGHT).map(([id, b]) => ({ id, name: b.does }))).sort(sharedFirst);
  if (place === "foundry") return SPECIALS.flatMap((s) => thingNamed(MAKE_NAMES[s]) ?? []).map((thing) => ({ thing, says: thing.says, link: "own" as const, from: [], decks: [] }));
  return THINGS.filter((t) => TAKEN.includes(t.kind) && carriersOf(t.key).length && !neverInArena(t)).map((thing) => ({ thing, says: thing.says, link: "same" as const, from: [thing], decks: decksIn([thing]) })).sort(sharedFirst);
}

/** What « La Grande Arène » is about (ARENAS.md 4; grand/goals.ts, vault.ts). */
export const GRAND: readonly { title: string; lines: readonly { game?: ActionId; says: string }[] }[] = [
  { title: "Les buts", lines: [
    { game: "dungeon", says: "Nettoie les repaires et abats le boss." }, { game: "mission", says: "Prends les trésors." },
    { game: "feast", says: "Amène les invités à la place : plus de vie." }, { game: "haul", says: "Livre les commandes : une arme." },
    { game: "fire", says: "Garde les maisons du feu : un bouclier." },
  ] },
  { title: "Le grand coffre (arène sans Donjon)", lines: [
    { game: "mission", says: "Prends la clé à un garde et apporte-la." }, { game: "haul", says: "La première commande finie paie un levier : apporte-le." },
    { game: "feast", says: `Les invités disent le code : marche sur les ${SLABS.length} dalles dans l’ordre.` }, { game: "fire", says: "Le verrou est rouge de chaleur : arrose-le." },
    { says: "Tout est ouvert : porte le trésor à la place. Parfois il s’enfuit, attrape-le deux fois." },
  ] },
  { title: "Les jeux se mêlent", lines: [
    { says: "L’eau éteint les monstres en feu et ralentit les autres." }, { says: "Un monstre tombé près d’une maison peut l’allumer." },
    { says: "Gardes et monstres se voient : mène les uns aux autres, ils se battent." }, { says: "Ta file fait fuir les petits monstres, un gros la coupe." },
    { says: "La fumée te cache des gardes." }, { says: "Un coup fait tomber le colis, sans le perdre." },
    { says: "Les invités à la place jettent des seaux : les feux proches s’éteignent." }, { says: "Un bâtiment brûlé ne donne plus rien." },
  ] },
];

// ---- the search
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'");
const TEXT = new Map(THINGS.map((t) => [t.key, plain([t.name, KINDS[t.kind].name, ...t.uses.flatMap((u) => [u.says, u.as ?? "", u.place.name])].join(" "))]));
/** All the words asked for, somewhere in its name, its family, its words or its places; those named first. */
export function search(asked: string): Thing[] {
  const words = plain(asked).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const named = (t: Thing) => Number(words.every((w) => plain(t.name).includes(w)));
  return THINGS.filter((t) => words.every((w) => TEXT.get(t.key)!.includes(w))).sort((a, b) => named(b) - named(a));
}
