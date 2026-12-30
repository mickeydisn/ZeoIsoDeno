/** The test worlds in the list of games, apart from the player's own, and the choice of their moment. */
import { h } from "../../../libs/web/dom.ts";
import { byRound, gameLink, mapLink, roundName, worldFacts } from "../../../libs/web/testWorlds.ts";
import type { LandWorlds } from "../../../libs/server/play/testWorlds.ts";
import type { SaveRow } from "../server/saves.ts";

const PREFIX = "monde:";
export const landOf = (lands: LandWorlds[], file: string) => lands.find((l) => l.moments.some((m) => PREFIX + m.id === file));
/** The latest moment of a land. */
export const latestOf = (l: LandWorlds) => PREFIX + l.moments[0].id;
const fileOf = (l: LandWorlds, file: string) => l.moments.some((m) => PREFIX + m.id === file) ? file : latestOf(l);

export function fillPick(pick: HTMLSelectElement, moment: HTMLSelectElement, saves: SaveRow[], lands: LandWorlds[], file: string): void {
  pick.replaceChildren(
    h("option", { value: "" }, "aucune"),
    ...saves.length ? [h("optgroup", { label: "Mes parties" }, ...saves.map((s) => h("option", { value: s.file }, s.name)))] : [],
    ...byRound(lands).map((round) => h("optgroup", { label: `Monde de test : ${roundName(round[0])}` }, ...round.map((l) => h("option", { value: fileOf(l, file) }, `${l.land} (test)`)))),
  );
  pick.value = file;
  const land = landOf(lands, file);
  moment.parentElement!.hidden = !land;
  moment.replaceChildren(...land?.moments.map((m) => h("option", { value: PREFIX + m.id }, m.label)) ?? []);
  if (land) moment.value = file;
}

export function worldCards(lands: LandWorlds[], file: string, pick: (file: string) => void): Node[] {
  if (!lands.length) return [];
  return [h("h2", null, "Mondes de test"), h("p", { class: "quiet" }, "Les parties jouées par le maire pendant les tournées de test (lues seulement)."), ...byRound(lands).flatMap((round) => [
    h("h3", { class: "group-title" }, roundName(round[0])),
    h("div", { class: "cards" }, ...round.map((l) => {
      const at = fileOf(l, file), b = h("button", { type: "button", class: `card${at === file ? " on" : ""}` }, h("b", null, l.land), h("small", null, worldFacts(l)));
      b.addEventListener("click", () => pick(at));
      return b;
    })),
  ]), ...landOf(lands, file) ? [h("p", null, h("a", { href: mapLink(file.slice(PREFIX.length)) }, "Voir ce monde sur la carte"), " · ", h("a", { href: gameLink(file.slice(PREFIX.length)) }, "Ouvrir une copie dans le jeu"))] : []];
}
