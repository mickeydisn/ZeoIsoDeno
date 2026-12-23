/// <reference lib="dom" />
/** A village or a town rose: two pictures to choose its speciality from. It waits, without stopping the game. */
import { CHOICES, toChoose } from "@iso-engine/game/settlers.ts";
import type { Choice } from "@iso-engine/game/worldTypes.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../dom.ts";
import { buildIconUrl } from "./buildIcons.ts";

const PICTURE: Record<Choice, string> = { trade: "kiosk", craft: "carpenter" };

export function showChoice(s: GameState, rules: Rules, act: (a: Action) => void): void {
  const place = toChoose(s, rules), old = document.querySelector<HTMLElement>(".jeu-choice");
  if (old && old.dataset.place === place?.id) return;
  old?.remove();
  if (!place) return;
  const town = place.id.startsWith("town:");
  const card = (id: Choice) => {
    const def = rules.builds.find((b) => b.id === PICTURE[id]);
    return h("button", { type: "button", dataset: { choice: id }, onclick: () => act({ type: "choose", id: place.id, choice: id }) },
      def ? h("img", { src: buildIconUrl(def), alt: "" }) : null,
      h("b", {}, CHOICES[id].name),
      h("span", {}, town ? CHOICES[id].town : CHOICES[id].village));
  };
  document.body.append(h("div", { class: "jeu-choice", dataset: { place: place.id } },
    h("h2", {}, `${place.name} grandit ! Choisis :`), h("div", {}, card("trade"), card("craft"))));
}
