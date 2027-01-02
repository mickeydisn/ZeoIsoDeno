/// <reference lib="dom" />
/** A village or a town rose: two pictures to choose its speciality from. It waits, without stopping the game. */
import { CHOICES, toChoose } from "@iso-engine/game/towns/settlers.ts";
import type { Choice } from "@iso-engine/game/types/world.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { buildIconUrl } from "../pictures/buildIcons.ts";
import { picture } from "../kit/icons.ts";
import { title } from "../kit/pieces.ts";
import { tile, tiles } from "../kit/tile.ts";

const PICTURE: Record<Choice, string> = { trade: "kiosk", craft: "carpenter" };

export function showChoice(s: GameState, rules: Rules, act: (a: Action) => void): void {
  const place = toChoose(s, rules), old = document.querySelector<HTMLElement>(".choice-card");
  if (old && old.dataset.place === place?.id) return;
  old?.remove();
  if (!place) return;
  const town = place.id.startsWith("town:");
  const card = (id: Choice) => {
    const def = rules.builds.find((b) => b.id === PICTURE[id]);
    return tile({ name: CHOICES[id].name, picture: def ? picture(buildIconUrl(def)) : h("span", {}), note: town ? CHOICES[id].town : CHOICES[id].village, shape: "big", data: { choice: id }, press: () => act({ type: "choose", id: place.id, choice: id }) });
  };
  document.body.append(h("div", { class: "choice-card ui ui-box", dataset: { place: place.id } },
    title(`${place.name} grandit ! Choisis :`), tiles([card("trade"), card("craft")])));
}
