/// <reference lib="dom" />
/** The window "Livre": parts, relics, neighbours, monuments, ages and district stars. Unknown = a silhouette. */
import { h } from "../../dom.ts";
import { biomeLevel, biomesLinked } from "@iso-engine/game/land/biomeTiers.ts";
import { type BookEntry, bookOf, districtStars } from "@iso-engine/game/goals/book.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { WindowDef } from "../dock/windows.ts";
import { fold, title } from "../kit/pieces.ts";
import { tile, tiles } from "../kit/tile.ts";

const KINDS: [BookEntry["kind"], string, string][] = [["part", "Pièces de la capsule", "■"], ["relic", "Reliques", "▲"], ["village", "Voisins", "●"], ["monument", "Monuments", "⬟"]];

export interface BookPage {
  title: string;
  cards: { sign: string; name: string; text: string; known: boolean }[];
}

export function bookPages(s: GameState, rules: Rules): BookPage[] {
  const all = bookOf(s, rules);
  const pages: BookPage[] = KINDS.map(([kind, title, sign]) => ({
    title,
    cards: all.filter((e) => e.kind === kind).map((e) => ({ sign, known: e.known, name: e.known ? e.name : "???", text: e.known ? e.text : "Pas encore trouvé." })),
  }));
  pages.push({
    title: "Les âges",
    cards: rules.ages.map((a) => {
      const n = a.id;
      return { sign: String(n), known: n <= s.age, name: n <= s.age ? a.name : "???", text: n <= s.age ? "Âge atteint." : "Pas encore atteint." };
    }),
  });
  pages.push({
    title: "Étoiles des quartiers",
    cards: districtStars(s, rules).map((d) => ({ sign: "★".repeat(d.stars) || "☆", known: d.stars > 0, name: `Quartier ${d.area}`, text: `${d.stars} étoile${d.stars > 1 ? "s" : ""}.` })),
  });
  if (rules.biomes?.length) pages.push({ title: "Niveaux de fabrication", cards: levelCards(s, rules) });
  return pages.filter((p) => p.cards.length);
}

/** One card per craft level: a level N asks for materials of N lands; it is reached with N lands linked. */
function levelCards(s: GameState, rules: Rules): BookPage["cards"] {
  const linked = biomesLinked(s, rules);
  const levels = rules.recipes.map((r) => biomeLevel(rules, r.out.id));
  return [...new Set(levels)].sort((a, b) => a - b).map((n) => {
    const count = levels.filter((l) => l === n).length;
    const lands = n === 1 ? "Les terres du village suffisent." : `Demande ${n} terres reliées (tu en as ${linked}).`;
    return { sign: String(n), known: n <= linked, name: `Niveau ${n}`, text: `${count} recette${count > 1 ? "s" : ""}. ${lands}` };
  });
}

/** The sections opened under the first one stay open while the window is drawn again. */
const opened = new Set<string>();

/** One card: a sign and a name; its story under the mouse. Unknown: only a dark shape. */
const card = (c: BookPage["cards"][number]) =>
  tile({ name: c.known ? c.name : "?", picture: h("span", { class: "book-sign" }, c.sign), title: c.text, shape: "line", cls: c.known ? undefined : "book-unknown" });

export const bookWindow: WindowDef = {
  id: "book",
  label: "Trouvailles",
  action: "livre",
  // from the second age: the first minutes stay simple
  visible: ({ state }) => state.age >= 2 || Object.keys(state.found ?? {}).length > 0,
  stamp: ({ state, rules }) => [state.age, state.found, state.neighbours, state.placed.length, districtStars(state, rules), biomesLinked(state, rules)],
  // the parts of the capsule are what the player looks for: they are shown; the other sections open on a click
  body: ({ state, rules }, again) =>
    bookPages(state, rules).flatMap((page, i) => {
      const name = `${page.title} ${page.cards.filter((c) => c.known).length} / ${page.cards.length}`;
      const grid = () => tiles(page.cards.map(card), true);
      if (i === 0) return [title(name), grid()];
      const open = opened.has(page.title);
      const flip = () => (open ? opened.delete(page.title) : opened.add(page.title), again());
      return [fold(open, name, flip, h("span", { class: "ui-grow" }, name)), ...(open ? [grid()] : [])];
    }),
};
