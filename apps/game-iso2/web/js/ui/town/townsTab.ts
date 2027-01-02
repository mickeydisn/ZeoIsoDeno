/// <reference lib="dom" />
/** The tab "Voisins": the camp and your towns first, then the villages; one line each (map/placeLines.ts). */
import { destinations } from "@iso-engine/game/towns/settlers.ts";
import { hasOutpost, leaving, sendActions, sendPeopleStamp } from "../../../../../../libs/web/gameUi/build/sendPeople.ts";
import { plural, stack, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { aboutPlace, placeLine, townLine, villageLines } from "../../../../../../libs/web/gameUi/map/placeLines.ts";
import { Keeper, type Town } from "./common.ts";
import { townsView } from "./model.ts";
import type { TownTabDef } from "./tabs.ts";

export function townsTab(town: Town): TownTabDef {
  const keeper = new Keeper(), root = stack();
  /** The closed routes are unfolded. */
  let closed = false;

  function draw(): void {
    const host = town.host(), { state, rules } = host, v = townsView(state, rules), again = () => town.again();
    // the places that are sent people from here (a village with an outpost: from its window)
    const there = new Map(state.planet ? [] : destinations(state, rules).filter((d) => !hasOutpost(rules, d.id)).map((d) => [d.id, d]));
    const more = (id: string) => there.has(id) ? sendActions(host, there.get(id)!, again) : [];
    keeper.part(root, [v, closed, sendPeopleStamp(host), state.tradeRoads], () => [
      ...(there.size ? leaving(host) : []),
      title("Tes villes"),
      placeLine(host, { id: "camp", name: "Le camp", about: v.camp.people ? `${v.camp.name} · ${plural(v.camp.people, "habitant")}` : v.camp.name, see: () => host.look(v.camp.x, v.camp.y) }),
      ...v.towns.flatMap((t) => townLine(host, t.id, more(`town:${t.id}`), t.lacks) ?? []),
      title("Les villages"),
      ...(state.planet ? [] : villageLines(host, { open: closed, flip: () => (closed = !closed, town.again()), more })),
    ]);
  }

  return { id: "villes", label: "Voisins", visible: (host) => townsView(host.state, host.rules).shown, body: () => (draw(), [root]) };
}
