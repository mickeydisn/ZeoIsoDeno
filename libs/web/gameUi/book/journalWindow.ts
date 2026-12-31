/// <reference lib="dom" />
/**
 * The window "Journal": the quests, what was found (pages of the book, parts, relics) and the steps passed (ages,
 * monuments and their bonuses, neighbours, stars). What is not found yet is a small dim square with a hint.
 */
import { h } from "../../dom.ts";
import { biomesLinked } from "@iso-engine/game/land/biomeTiers.ts";
import { districtStars } from "@iso-engine/game/goals/book.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { WindowDef } from "../dock/windows.ts";
import { fold, say, tabBar, title } from "../kit/pieces.ts";
import { tile, tiles } from "../kit/tile.ts";
import { questsOf } from "../windows/quests.ts";
import { type BookPage, bookPages } from "./bookPages.ts";
import { foundNow } from "./livre.ts";
import { TROUVAILLES } from "./livreDonnees.ts";
import { questList } from "./questList.ts";

export type JournalTab = "quetes" | "trouvailles" | "etapes";
const TABS: { id: JournalTab; label: string }[] = [{ id: "quetes", label: "Quêtes" }, { id: "trouvailles", label: "Trouvailles" }, { id: "etapes", label: "Étapes" }];
/** The figures are read again at most this often (ms): the stamp is asked at each frame. */
const EVERY = 250;

let tab: JournalTab = "quetes";
export const journalTab = (): JournalTab => tab;
export const showTab = (t: JournalTab): void => void (tab = t);

/** The long sections opened; they stay so while the window is drawn again. */
const opened = new Set<string>();

type Card = BookPage["cards"][number];

const unknown = (hint: string): HTMLElement => h("span", { class: "ui-sq journal-unknown", title: hint }, "?");

/** The known ones as tiles (their story under the mouse), the others as squares. */
function grid(cards: (Card & { hint?: string })[]): HTMLElement[] {
  const known = cards.filter((c) => c.known), rest = cards.filter((c) => !c.known);
  return [
    ...(known.length ? [tiles(known.map((c) => tile({ name: c.name, picture: h("span", { class: "book-sign" }, c.sign), title: c.text, shape: "line" })), true)] : []),
    ...(rest.length ? [h("div", { class: "ui-row wrap journal-rest" }, ...rest.map((c) => unknown(c.hint ?? c.text)))] : []),
  ];
}

const heading = (name: string, cards: Card[]): string => `${name} ${cards.filter((c) => c.known).length} / ${cards.length}`;

function section(name: string, cards: Card[], again: () => void, folds = false): HTMLElement[] {
  if (!cards.length) return [];
  const label = heading(name, cards);
  if (!folds) return [title(label), ...grid(cards)];
  const open = opened.has(name);
  const flip = () => (open ? opened.delete(name) : opened.add(name), again());
  return [fold(open, label, flip, h("span", { class: "ui-grow" }, label)), ...(open ? grid(cards) : [])];
}

function finds(s: GameState, rules: Rules, again: () => void): HTMLElement[] {
  const found = new Set(foundNow()), pages = bookPages(s, rules), page = (name: string) => pages.find((p) => p.title === name)?.cards ?? [];
  const book = TROUVAILLES.map((t, i) => ({ sign: String(i + 1), name: t.nom, text: `${t.lieu}. ${t.phrase}`, hint: `À chercher : ${t.lieu}.`, known: found.has(t.id) }));
  // nothing in the world gives a page yet: an album that cannot fill up is not shown
  return [...(found.size ? section("Pages du livre", book, again) : []), ...section("Pièces de la capsule", page("Pièces de la capsule"), again), ...section("Reliques", page("Reliques"), again)];
}

/** The bonuses kept from the finished monuments. */
const kept = (s: GameState, rules: Rules) =>
  Object.entries(s.choices ?? {}).flatMap(([build, id]) => rules.builds.find((b) => b.id === build)?.choice?.find((o) => o.id === id) ?? []);

function steps(s: GameState, rules: Rules, again: () => void): HTMLElement[] {
  const pages = bookPages(s, rules), page = (name: string) => pages.find((p) => p.title === name)?.cards ?? [];
  const won = kept(s, rules);
  return [
    ...section("Les âges", page("Les âges"), again),
    ...section("Monuments", page("Monuments"), again),
    ...(won.length ? [title(`Bonus gardés (${won.length})`), ...won.map((o) => say(o.name, o.text))] : []),
    ...section("Voisins", page("Voisins"), again, true),
    ...section("Étoiles des quartiers", page("Étoiles des quartiers"), again, true),
    ...section("Niveaux de fabrication", page("Niveaux de fabrication"), again, true),
  ];
}

let seen: { at: number; tab: JournalTab; of: GameState; value: unknown } | null = null;

export const journalWindow: WindowDef = {
  id: "journal",
  label: "Journal",
  visible: () => true,
  stamp: ({ state, rules }) => {
    const now = performance.now();
    if (seen && seen.tab === tab && seen.of === state && now - seen.at < EVERY) return seen.value;
    const value = tab === "quetes"
      ? [tab, questsOf(state, rules).map((q) => [q.id, q.state, q.have])]
      : [tab, state.age, state.found, state.neighbours, state.choices, state.placed.length, districtStars(state, rules), biomesLinked(state, rules), foundNow()];
    seen = { at: now, tab, of: state, value };
    return value;
  },
  body: ({ state, rules }, again) => [
    tabBar(TABS, tab, (id) => (showTab(id), again())),
    ...(tab === "quetes" ? questList(state, rules, again) : tab === "trouvailles" ? finds(state, rules, again) : steps(state, rules, again)),
  ],
};
