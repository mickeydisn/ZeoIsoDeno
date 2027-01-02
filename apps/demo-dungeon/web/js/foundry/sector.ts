/**
 * « La Fonderie » as a sector of « La Grande Carte » (linked/core.ts): one order a card, what its face takes comes in by
 * the entry gate (the common stock), what it gives leaves by the exit gate; and the stars told back to the map. Pure.
 */
import type { Book } from "../haul/book.ts";
import { AGE_OF, type Card, CARD_NAMES, cardsOf, type Face, FACES, type Good, GOOD_ITEMS, GOOD_NAMES, PAIRS, type Stars } from "../linked/core.ts";
import { type Asked, otherWrap, wrapOf } from "./deal.ts";
import type { Plant, Want } from "./types.ts";

type Items = Book["items"];
type Faces = Partial<Record<string, Face>>;
/** Pep over that of the second star, on every order: the third star. */
const TOP = 12;

/** The parcel that stands for a good: its item in the rules. */
export const itemOfGood = (good: Good): string => GOOD_ITEMS[good] ?? `map:${good}`;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Every good of the map has its parcel, under the name the map gives it; one the book has not is drawn like a near one. */
export function sectorItems(items: Items): void {
  for (const [good, name] of Object.entries(GOOD_NAMES)) {
    const id = itemOfGood(good);
    items[id] = { ...(items[id] ?? items[id === "root" ? "fruit" : "crate"] ?? { color: "#b9a98a" }), name: cap(name) };
  }
}

/** The trouble of a card: by its place among those of its age (the dungeon, the fire, the parcels, the feast, the missions). */
interface Trouble { says(good: string): string; ask(inputs: Want[], goal: Want): string | void }
const wash = (k: number): Trouble => ({
  says: (good) => `${cap(good)} : ça arrive sale, amène l’eau à la Laveuse.`,
  ask: (inputs) => {
    const w = inputs[k] ?? inputs[0];
    w.clean = true;
    return w.item;
  },
});
const TROUBLES: readonly Trouble[] = [
  wash(1),
  { says: () => "La Sortie veut du Frisson : pose des figures.", ask: (_, goal) => void (goal.ride = { thrill: { min: 1.5 } }) },
  { says: () => "La Sortie veut un autre emballage : déballe, remballe.", ask: (_, goal) => void (goal.wrap = otherWrap(wrapOf(goal.item)), goal.ride = { sick: { max: 4 } }) },
  wash(0),
  { says: () => "La Sortie veut un ruban : amène-le.", ask: (_, goal) => void (goal.ribbon = true) },
  { says: () => "La Sortie veut le tampon : amène l’encre.", ask: (_, goal) => void (goal.stamp = true) },
];
const troubleOf = (card: Card): Trouble => TROUBLES[Math.max(0, AGE_OF[card] ? cardsOf(AGE_OF[card]).indexOf(card) : 0) % TROUBLES.length];

/** What a card takes and gives, less what a pair of the map spares (it comes off the second card of the pair first). */
function goodsOf(card: Card, cards: readonly Card[], faces: Faces): { takes: Good[]; gives: Good[] } {
  const flux = Object.entries(faces[card]?.flux ?? {}) as [Good, number][];
  const spared = (g: Good, n: number) => PAIRS.some((p) => {
    if (p.role !== "fonderie" || (p.gives[g] ?? 0) < -n || !p.cards.every((c) => cards.includes(c))) return false;
    return card === [p.cards[1], p.cards[0]].find((c) => (faces[c]?.flux[g] ?? 0) < 0);
  });
  return { takes: flux.filter(([g, n]) => n < 0 && !spared(g, n)).map(([g]) => g), gives: flux.filter(([, n]) => n > 0).map(([g]) => g) };
}
/** The cards that make an order: those whose face takes and gives something. */
const playable = (cards: readonly Card[], faces: Faces) => cards.filter((c) => { const g = goodsOf(c, cards, faces); return g.takes.length && g.gives.length; });

/** The orders of a sector, in the order of its cards. */
export function sectorAsked(cards: readonly Card[], faces: Faces = FACES.fonderie): Asked[] {
  return playable(cards, faces).map((card, i) => {
    const { takes, gives } = goodsOf(card, cards, faces), t = troubleOf(card), out = itemOfGood(gives[0]), star = 20 + 5 * i;
    const inputs: Want[] = takes.map((g) => { const item = itemOfGood(g); return { item, wrap: wrapOf(item) }; });
    // (a shop has three ways in at most: more goods come tied two by two)
    const tied = inputs.splice(3);
    tied.forEach((w, k) => inputs[k % 3].with = w.item);
    const goal: Want = { item: out, wrap: wrapOf(out) };
    const dirty = t.ask(inputs, goal), named = takes.find((g) => itemOfGood(g) === dirty) ?? takes[0];
    return {
      recipe: { id: card, name: `Atelier ${CARD_NAMES[card]?.short ?? card}`, in: inputs.map((w) => ({ id: w.item, n: 1 })), out: [{ id: out, n: 1 }], seconds: 3 },
      inputs, from: inputs.map(() => 0), out, goal, wanted: 1, star, top: star + TOP, teaches: t.says(GOOD_NAMES[named] ?? named),
    };
  });
}
/** « bois, pierre, fibres → couteaux » */
export const sectorSaid = (cards: readonly Card[], faces: Faces = FACES.fonderie): string => {
  const said = (g: Good[]) => g.map((x) => GOOD_NAMES[x] ?? x).join(", ");
  return playable(cards, faces).map((c) => { const { takes, gives } = goodsOf(c, cards, faces); return `${said(takes)} → ${said(gives)}`; }).join(" · ");
};

/** 1: every card served; 2: each with its pep star; 3: each with more pep still. `cards`: how many the sector has. */
export function sectorStars(p: Plant, cards: number): Stars {
  if (p.orders.length < cards || !p.orders.every((o) => o.state === "done")) return 0;
  if (!p.orders.every((o) => o.wild)) return 1;
  return p.orders.every((o) => o.pep >= (o.top ?? Infinity)) ? 3 : 2;
}
