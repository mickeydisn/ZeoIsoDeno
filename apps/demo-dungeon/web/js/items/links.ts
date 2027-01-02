/**
 * What the games played in an arena owe to its buildings. « La Grande Arène » has the very things of the five games. In the
 * others a bonus is the same thing (`same`: same name, same picture, same words) or a variant of it, for their own way of playing.
 * It is there only if a building of the arena carries one of the things named here. Pure data.
 */
import type { KindId } from "../docs/book.ts";
import { type Carried, type Item, itemsIn } from "./items.ts";
import type { ArenaSave } from "../decks/types.ts";
import { POWERS as HEIST, type PowerId as HeistPower } from "../city/table.ts";
import type { PowerId as NightPower } from "../horde/plan.ts";
import { SAYS as NIGHT } from "../horde/table.ts";

/**
 * `of`: the names of the things that open it; `same`: the first of them is that very thing, the others are variants.
 * `base`: a trick of the trade with no honest source: always there, whatever the arena.
 */
export interface Link { of: readonly string[]; same?: true; base?: true }

const BASE: Link = { of: [], base: true };
export const CITY_LINKS: Record<HeistPower, Link> = {
  silent: { of: ["Pas feutrés"], same: true }, coat: { of: ["Manteau gris", "Masque d’or"], same: true }, life: { of: ["Seconde chance", "Cœur", "Bénédiction"], same: true },
  porter: { of: ["Dos solide"], same: true }, feet: { of: ["Bottes légères"], same: true }, decoy: { of: ["Leurre"], same: true }, smoke: { of: ["Pot fumigène", "Piment"], same: true },
  sling: { of: ["Caillou", "Boomerang"] }, dash: { of: ["Grappin", "Cuir léger"] }, ghost: { of: ["Brouilleur", "Miroir"] },
  bag: BASE, quick: BASE, green: BASE, eye: BASE, fence: BASE,
};
/** The powers a thief always has: enough for three to pick from, whatever was built. */
export const CITY_BASE = (Object.keys(CITY_LINKS) as HeistPower[]).filter((id) => CITY_LINKS[id].base);
export const HORDE_LINKS: Record<NightPower, Link> = {
  clock: { of: ["Gel", "Sablier"], same: true }, store: { of: ["Points doubles", "Filet"] }, life: { of: ["Cœur", "Bénédiction", "Seconde chance"] },
  tower: { of: ["Lance", "Bâton", "Couteaux", "Hallebarde"] }, forge: { of: ["Bombes", "Tisonnier rouge", "Pétard", "Piment"] },
  chapel: { of: ["Foudre", "Matraque électrique", "Cloche du beffroi"] }, fountain: { of: ["Pluie", "Tonneau d’eau", "Mousse", "Chaîne de seaux"] },
};
/**
 * In the horde a thing also gives by its sort, named above or not: each building so gives a power, and a turret is always
 * among them. `sort`: said as in « Une arme : Tourelle à flèches ».
 */
export const HORDE_KINDS: Record<KindId, { sort: string; gives: readonly NightPower[] }> = {
  rule: { sort: "Une mécanique", gives: ["tower", "fountain"] }, weapon: { sort: "Une arme", gives: ["tower"] }, tool: { sort: "Un outil", gives: ["forge"] },
  foe: { sort: "Un ennemi", gives: ["tower"] }, boss: { sort: "Un boss", gives: ["chapel", "tower"] }, seal: { sort: "Un sceau", gives: ["forge", "chapel"] },
  danger: { sort: "Un danger", gives: ["forge"] }, ward: { sort: "Une protection", gives: ["life", "tower"] }, bonus: { sort: "Un bonus", gives: ["tower"] }, loot: { sort: "Un butin", gives: ["store", "tower"] },
};

/** A bonus of a game played in an arena, as it is shown: `game`, its id there, its name. */
export interface Linked { game: "city" | "horde"; id: string; name: string; same: boolean }
const ALL: readonly (Linked & { of: readonly string[] })[] = [
  ...(Object.entries(CITY_LINKS) as [HeistPower, Link][]).map(([id, l]) => ({ game: "city" as const, id, name: HEIST[id].name, same: !!l.same, of: l.of })),
  ...(Object.entries(HORDE_LINKS) as [NightPower, Link][]).map(([id, l]) => ({ game: "horde" as const, id, name: NIGHT[id].does, same: !!l.same, of: l.of })),
];
/** What a thing opens in the games played in an arena: what is said of its name, and in the horde (with its sort) what its sort gives. */
export function opensOf(item: Pick<Item, "name"> & { kind?: KindId }): Linked[] {
  const named = ALL.filter((l) => l.of.includes(item.name)).map(({ of, ...l }) => ({ ...l, same: l.same && of[0] === item.name }));
  const more = item.kind ? HORDE_KINDS[item.kind].gives.filter((id) => !named.some((l) => l.game === "horde" && l.id === id)) : [];
  return [...named, ...more.map((id) => ({ game: "horde" as const, id, name: NIGHT[id].does, same: false }))];
}
/** What opens a bonus by name: the names of the things (none for a bonus of the base, nor for what only the sort gives). */
export const openedBy = (game: Linked["game"], id: string): readonly string[] => ALL.find((l) => l.game === game && l.id === id)?.of ?? [];
/** The bonuses an arena opens in a game, each with the building that does it (one that carries it by name first). Those of the base are not in it. */
export function openIn(game: Linked["game"], arena: Pick<ArenaSave, "decks" | "pieces" | "blocks">): Map<string, Carried> {
  const there = itemsIn(arena), out = new Map<string, Carried>();
  for (const l of ALL) {
    const by = l.game === game ? there.find((c) => l.of.includes(c.item.name)) : undefined;
    if (by) out.set(l.id, by);
  }
  if (game === "horde") for (const c of there) for (const id of HORDE_KINDS[c.item.kind].gives) if (!out.has(id)) out.set(id, c);
  return out;
}
