/** The game chosen: its state, what goes wrong now, and its journal, filtered by kind. */
import { h } from "../../../libs/web/dom.ts";
import type { EntryKind, GameView } from "../analysis/types.ts";
import type { SaveRow } from "../server/saves.ts";
import { card, quiet, table, title } from "./ui.ts";

const KINDS: [EntryKind | "tout", string][] = [["tout", "Tout"], ["probleme", "Problèmes"], ["construction", "Constructions"], ["age", "Âges"], ["habitant", "Habitants"], ["production", "Production"]];
const SEVERITY = { erreur: "Erreur", alerte: "Alerte", info: "Normal" };
let filter: EntryKind | "tout" = "tout";

export function partiePage(saves: SaveRow[], file: string, game: GameView | null, pick: (file: string) => void, worlds: Node[]): Node[] {
  const list = h("div", { class: "cards" }, ...saves.map((s) => {
    const b = h("button", { type: "button", class: `card${s.file === file ? " on" : ""}` }, h("b", null, s.name), h("small", null, `âge ${s.age}, jour ${s.day}, ${s.people} habitants, ${s.buildings} bâtiments, ${s.kilobytes} ko`));
    b.addEventListener("click", () => pick(s.file));
    return b;
  }));
  const out: Node[] = [h("h1", null, "Parties enregistrées"), saves.length ? list : quiet("Aucune partie dans iso-saves/iso2."), ...worlds];
  if (!game) return out;
  const p = game.people, pct = (n: number) => `${Math.round(n * 100)} %`;
  out.push(title(`${game.name} : l'état`), h("div", { class: "cards" },
    card(`Âge ${game.age}`, `jour ${game.day}`, `${game.minutes} min de jeu`),
    card(p.total, "habitants", `${p.working} au travail, ${p.jobless} sans métier`),
    card(p.hungry, "affamés", `${p.homeless} sans lit`),
    card(pct(game.needs.food), "nourriture", `sommeil ${pct(game.needs.sleep)}, chaleur ${pct(game.needs.warmth)}`),
    card(game.buildings, "bâtiments", `${game.researches} recherches, ${game.goalsDone} quêtes`),
  ));
  out.push(title("Ce qui ne va pas maintenant"), game.problems.length
    ? table(["Gravité", "Problème", "Combien"], game.problems.map((x) => [h("span", { class: x.severity }, SEVERITY[x.severity]), x.text, x.count]))
    : quiet("Rien à signaler."));
  out.push(title("Réserves"), h("p", null, game.stocks.slice(0, 40).map((x) => `${x.name} ${x.n}`).join(" · ") || "vides"));

  const journal = h("div");
  const draw = () => {
    const lines = game.journal.filter((e) => filter === "tout" || e.kind === filter);
    const chips = h("div", { class: "chips row" }, ...KINDS.map(([id, name]) => {
      const b = h("button", { type: "button", class: `filter${filter === id ? " on" : ""}` }, name);
      b.addEventListener("click", () => (filter = id, draw()));
      return b;
    }));
    journal.replaceChildren(chips, table(["Jour", "Événement"], lines.slice(0, 250).map((e) => [e.day, h("span", { class: e.severity === "info" ? "" : e.severity }, e.text)])), lines.length > 250 ? quiet(`${lines.length - 250} lignes de plus non montrées.`) : "");
  };
  draw();
  out.push(title("Journal de la partie"), quiet("La sauvegarde ne garde pas tout l'historique : les constructions apparues, les âges, les dernières actions des habitants et la dernière minute de production. Les problèmes sont en tête. Pour le journal du maire : onglet Maire."), journal);
  return out;
}
